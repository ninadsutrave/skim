(() => {
  const { compileRules, DEFAULT_SETTINGS, DEFAULTS_KEY, repoKey } = globalThis.SKIM;
  const PR_RE = /^\/([^/]+)\/([^/]+)\/pull\/(\d+)(?:\/|$)/;
  const ATTR = 'data-skim-hidden';
  const BLOCKS = 5;

  let enabled = true; // false after "Show" on this PR; remembered per PR for this tab only
  let prKey = null;
  let stats = null; // [{ path, additions, deletions }] or null when unavailable
  const hashCache = new Map(); // path -> sha256 hex
  const textEdits = []; // { node, original, replaced }
  const classEdits = []; // { el, original }
  let toggle = null;
  let lastAnchor = null; // where the PR's "+N −M" summary lives, for placing the toggle
  let repoName = null; // "owner/repo" whose settings are loaded
  let shouldHide = null; // path => bool, from that repo's settings

  // ---------- settings ----------

  // Repo settings win over the "all repos" defaults; the popup writes both to chrome.storage.sync.
  function loadSettings(repo) {
    const own = repoKey(repo);
    chrome.storage.sync.get([DEFAULTS_KEY, own], (v) => {
      if (repoName !== repo) return;
      shouldHide = compileRules(v[own] || v[DEFAULTS_KEY] || DEFAULT_SETTINGS);
      restoreAll(); // totals change with the rules
      schedule();
    });
  }

  // ---------- helpers ----------

  async function sha256(path) {
    if (hashCache.has(path)) return hashCache.get(path);
    const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(path));
    const hex = [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
    hashCache.set(path, hex);
    return hex;
  }

  const fmt = (n) => n.toLocaleString('en-US');
  const num = (s) => parseInt(s.replace(/[^\d]/g, ''), 10);

  function request(type, pr) {
    return new Promise((resolve) => {
      try {
        chrome.runtime.sendMessage({ type, ...pr }, (res) => {
          if (chrome.runtime.lastError || !res?.ok) {
            if (type === 'skim:diffstats') console.warn('[skim] diff stats unavailable:', chrome.runtime.lastError?.message || res?.error);
            resolve(null);
          } else resolve(res.files);
        });
      } catch (e) {
        resolve(null);
      }
    });
  }

  // Show cached counts at once (if any), then replace them with fresh ones.
  // Hiding doesn't wait for either: paths come from the page as it renders.
  function startStats(key, pr) {
    let fresh = false;
    request('skim:cached', pr).then((files) => {
      if (files && !fresh && prKey === key) {
        stats = files;
        schedule();
      }
    });
    request('skim:diffstats', pr).then((files) => {
      fresh = true;
      if (files && prKey === key) {
        if (stats) restoreAll(); // cached totals may differ from fresh ones
        stats = files;
        schedule();
      }
    });
  }

  // Paths visible in the page itself, so files can be hidden before the .diff arrives.
  function domPaths() {
    const paths = new Set();
    document.querySelectorAll('[data-tagsearch-path]').forEach((el) => paths.add(el.getAttribute('data-tagsearch-path')));
    document.querySelectorAll('file-tree [data-filterable-item-text]').forEach((el) => paths.add(el.textContent.trim()));
    // React UI (/changes): file tree rows use the file path as their id.
    document.querySelectorAll('[role="treeitem"][id*="/"], [role="treeitem"][id*="."]').forEach((el) => {
      if (!el.querySelector('[role="treeitem"]')) paths.add(el.id);
    });
    return paths;
  }

  // ---------- hiding files ----------

  // One pass over the page per call: index once, then look each path up.
  // (Querying the page per hidden file took 20s+ on a 964-file PR.)
  async function markHidden(paths) {
    const missing = [...paths].filter((p) => !hashCache.has(p));
    if (missing.length) await Promise.all(missing.map(sha256));

    const marked = new Set();
    const mark = (el) => el && marked.add(el);

    // Index: classic diff containers by path, and every "#diff-<hash>" link (file tree rows).
    const byPath = new Map();
    for (const el of document.querySelectorAll('[data-tagsearch-path]')) {
      const p = el.getAttribute('data-tagsearch-path');
      if (!byPath.has(p)) byPath.set(p, []);
      byPath.get(p).push(el);
    }
    const linksByHash = new Map();
    for (const a of document.querySelectorAll('a[href*="#diff-"]')) {
      const h = a.getAttribute('href').split('#diff-')[1];
      if (!linksByHash.has(h)) linksByHash.set(h, []);
      linksByHash.get(h).push(a);
    }

    for (const path of paths) {
      const h = hashCache.get(path);
      // Diff container: both the classic (/files) and the React (/changes) UI anchor
      // files at #diff-<sha256(path)>. In the React UI, hide the list-entry wrapper too.
      const target = document.getElementById(`diff-${h}`);
      mark(target?.closest('[class*="diffEntry"]') || target);
      (byPath.get(path) || []).forEach(mark);
      // File tree entry.
      mark(document.getElementById(`file-tree-item-diff-${h}`));
      (linksByHash.get(h) || []).forEach((a) => mark(a.closest('[role="treeitem"]')));
    }

    // Directories in the file tree whose files are all hidden: walk up from each file once.
    const total = new Map();
    const hidden = new Map();
    const parentItem = (el) => el.parentElement?.closest('[role="treeitem"]');
    for (const item of document.querySelectorAll('[role="treeitem"]')) {
      if (item.querySelector('[role="treeitem"]')) continue; // folders are counted via their files
      const isHidden = marked.has(item);
      for (let dir = parentItem(item); dir; dir = parentItem(dir)) {
        total.set(dir, (total.get(dir) || 0) + 1);
        if (isHidden) hidden.set(dir, (hidden.get(dir) || 0) + 1);
      }
    }
    for (const [dir, n] of total) if (hidden.get(dir) === n) marked.add(dir);

    // Apply; clear marks on elements that are no longer hidden (React reuses nodes or rules changed).
    document.querySelectorAll(`[${ATTR}]`).forEach((el) => {
      if (!marked.has(el)) el.removeAttribute(ATTR);
    });
    marked.forEach((el) => {
      if (!el.hasAttribute(ATTR)) el.setAttribute(ATTR, '');
    });
  }

  // ---------- counts ----------

  function setText(node, value) {
    let edit = textEdits.find((e) => e.node === node);
    if (!edit) {
      edit = { node, original: node.nodeValue, replaced: null };
      textEdits.push(edit);
    }
    edit.replaced = value;
    if (node.nodeValue !== value) node.nodeValue = value;
  }

  function setClass(el, value) {
    let edit = classEdits.find((e) => e.el === el);
    if (!edit) {
      edit = { el, original: el.className };
      classEdits.push(edit);
    }
    if (el.className !== value) el.className = value;
  }

  function restoreAll() {
    for (const e of textEdits) if (e.node.isConnected && e.node.nodeValue === e.replaced) e.node.nodeValue = e.original;
    for (const e of classEdits) if (e.el.isConnected) e.el.className = e.original;
    textEdits.length = 0;
    classEdits.length = 0;
  }

  // Text of an element as GitHub rendered it, ignoring our own rewrites.
  // (React renders `+{n}` as two text nodes, "+" and "150", so work per element.)
  function originalText(el) {
    return [...el.childNodes]
      .map((n) => {
        if (n.nodeType !== Node.TEXT_NODE) return n.textContent;
        const e = textEdits.find((t) => t.node === n);
        return e && n.nodeValue === e.replaced ? e.original : n.nodeValue;
      })
      .join('');
  }

  // Elements with only text inside whose original text matches `re`.
  function textElements(root, re) {
    return [...root.querySelectorAll('span, div, strong, a')].filter(
      (el) =>
        !el.children.length &&
        re.test(originalText(el)) &&
        !el.closest('table, .blob-code, pre, code, [contenteditable], .skim-toggle')
    );
  }

  function setNumber(el, value) {
    const node = [...el.childNodes].find((n) => n.nodeType === Node.TEXT_NODE && /\d/.test(n.nodeValue));
    const e = node && textEdits.find((t) => t.node === node);
    const base = e && node.nodeValue === e.replaced ? e.original : node?.nodeValue;
    if (node) setText(node, base.replace(/[\d,]+/, fmt(value)));
  }

  // Find the "+N −M ▪▪▪▪▪" summary that shows the PR totals and rewrite it.
  function adjustDiffstat(orig, adj) {
    // Fast path: our rewrite is still on screen, so skip the page-wide search.
    if (
      lastAnchor?.isConnected &&
      textEdits.some((e) => e.node.isConnected && e.node.nodeValue === e.replaced && lastAnchor.contains(e.node))
    ) {
      adjustBlocks(lastAnchor, adj);
      return lastAnchor;
    }
    // Start from the five squares and read the "+N" / "−M" next to them.
    // GitHub leaves out a side that is zero ("+38" alone when nothing was deleted).
    let anchor = null;
    const groups = new Set(
      [...document.querySelectorAll('[class*="diffstat-block"], [class*="diffSquare"]')].map((el) => el.parentElement)
    );
    for (const group of groups) {
      let box = group;
      for (let i = 0; i < 3 && box; i++, box = box.parentElement) {
        const plus = textElements(box, /^\s*\+\s*[\d,]+\s*$/)[0];
        const minus = textElements(box, /^\s*[−-]\s*[\d,]+\s*$/)[0];
        if (!plus && !minus) continue;
        const additions = plus ? num(originalText(plus)) : 0;
        const deletions = minus ? num(originalText(minus)) : 0;
        if (additions === orig.additions && deletions === orig.deletions) {
          // A side GitHub left out was zero, and removing files can't make it bigger.
          if (plus) setNumber(plus, adj.additions);
          if (minus) setNumber(minus, adj.deletions);
          adjustBlocks(box, adj);
          anchor = anchor || box;
        }
        break;
      }
    }
    return anchor;
  }

  // Squares are "diffstat-block-added|deleted|neutral" in the classic UI and
  // "diffSquare__x addition__y|deletion__z|neutral__w" (CSS modules) in the React UI.
  const KIND_RE = /added|addition|deleted|deletion|neutral/i;
  const kindOf = (cls) => (/add/i.test(cls) ? 'add' : /delet/i.test(cls) ? 'del' : 'neu');

  function classFor(base, kind) {
    // React UI: borrow the exact class list from another square of that kind on the page.
    const family = base.split(/\s+/).find((t) => t && !KIND_RE.test(t));
    if (family) {
      for (const el of document.getElementsByClassName(family)) {
        const original = classEdits.find((e) => e.el === el)?.original ?? el.className;
        if (KIND_RE.test(original) && kindOf(original) === kind) return original;
      }
    }
    // Classic UI: class names are plain words.
    const word = { add: 'added', del: 'deleted', neu: 'neutral' }[kind];
    return base.replace(/added|deleted|neutral/gi, word);
  }

  function adjustBlocks(box, adj) {
    const blocks = [...box.querySelectorAll('*')].filter((el) => {
      const cls = classEdits.find((e) => e.el === el)?.original ?? el.className;
      return typeof cls === 'string' && KIND_RE.test(cls) && !el.children.length && !el.textContent.trim();
    });
    if (blocks.length !== BLOCKS) return;
    const total = adj.additions + adj.deletions;
    const added = total ? Math.floor((adj.additions / total) * BLOCKS) : 0;
    const deleted = total ? Math.floor((adj.deletions / total) * BLOCKS) : 0;
    blocks.forEach((el, i) => {
      const kind = i < added ? 'add' : i < added + deleted ? 'del' : 'neu';
      const base = classEdits.find((e) => e.el === el)?.original ?? el.className;
      setClass(el, classFor(base, kind));
    });
  }

  // "Files changed 20" tab counter.
  function adjustFileCounter(origCount, adjCount, number) {
    const tabs = document.querySelectorAll(`a[href*="/pull/${number}/files"], a[href*="/pull/${number}/changes"]`);
    tabs.forEach((tab) => {
      textElements(tab, /^\s*\(?[\d,]+\)?\s*$/).forEach((el) => {
        if (num(originalText(el)) === origCount) setNumber(el, adjCount);
      });
    });
  }

  // ---------- toggle ----------

  function renderToggle(count, anchor) {
    if (!count) {
      toggle?.remove();
      return;
    }
    if (!toggle) {
      toggle = document.createElement('button');
      toggle.type = 'button';
      toggle.className = 'skim-toggle';
      toggle.addEventListener('click', () => {
        enabled = !enabled;
        try {
          if (enabled) sessionStorage.removeItem(`skim:shown:${prKey}`);
          else sessionStorage.setItem(`skim:shown:${prKey}`, '1');
        } catch (e) {}
        if (!enabled) restoreAll();
        schedule();
      });
    }
    const files = `${count} file${count > 1 ? 's' : ''}`;
    const label = enabled ? `${files} hidden · Show` : `Hide ${files}`;
    if (toggle.textContent !== label) toggle.textContent = label;

    const host = anchor?.closest('#diffstat') || anchor;
    if (host) {
      toggle.classList.remove('skim-toggle--floating');
      if (host.nextSibling !== toggle) host.after(toggle);
    } else {
      toggle.classList.add('skim-toggle--floating');
      if (toggle.parentElement !== document.body) document.body.append(toggle);
    }
  }

  // ---------- main loop ----------

  let running = false;
  let again = false;

  async function apply() {
    if (running) {
      again = true;
      return;
    }
    running = true;
    try {
      const m = location.pathname.match(PR_RE);
      document.documentElement.classList.toggle('skim-on', !!m && enabled);
      if (!m) {
        toggle?.remove();
        return;
      }
      const [, owner, repo, number] = m;
      const key = `${owner}/${repo}#${number}`;
      if (key !== prKey) {
        prKey = key;
        stats = null;
        restoreAll();
        try {
          enabled = sessionStorage.getItem(`skim:shown:${key}`) !== '1';
        } catch (e) {
          enabled = true;
        }
        startStats(key, { owner, repo, number });
      }
      const repoId = `${owner}/${repo}`;
      if (repoId !== repoName) {
        repoName = repoId;
        shouldHide = null;
        loadSettings(repoId);
      }
      if (!document.body || !shouldHide) return; // still loading; the requests are on their way

      const hidden = new Set(domPaths());
      if (stats) stats.forEach((f) => hidden.add(f.path));
      for (const p of [...hidden]) if (!shouldHide(p)) hidden.delete(p);

      await markHidden(hidden);

      let anchor = document.getElementById('diffstat') || (lastAnchor?.isConnected ? lastAnchor : null);
      const kept = stats ? stats.filter((f) => !shouldHide(f.path)) : null;
      if (stats && enabled && kept.length < stats.length) {
        const sum = (files) =>
          files.reduce((a, f) => ({ additions: a.additions + f.additions, deletions: a.deletions + f.deletions }), {
            additions: 0,
            deletions: 0,
          });
        anchor = adjustDiffstat(sum(stats), sum(kept)) || anchor;
        lastAnchor = anchor;
        adjustFileCounter(stats.length, kept.length, number);
      }
      renderToggle(hidden.size, anchor);
    } finally {
      running = false;
      if (again) {
        again = false;
        schedule();
      }
    }
  }

  // Throttle, not debounce: GitHub keeps mutating the page while it loads,
  // and a debounce would hold every pass back until it goes quiet.
  let timer = null;
  function schedule() {
    if (timer) return;
    timer = setTimeout(() => {
      timer = null;
      apply();
    }, 50);
  }

  apply();
  // Runs from document_start, before <body> exists.
  new MutationObserver(schedule).observe(document.documentElement, { childList: true, subtree: true });
  document.addEventListener('turbo:load', schedule);
  // Popup edits apply live.
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === 'sync' && repoName && Object.keys(changes).some((k) => k.startsWith('settings:'))) loadSettings(repoName);
  });
  window.addEventListener('popstate', schedule);
})();
