/* Interactive demo: a mock pull request filtered with Skim's real rules (lib.js). */
(() => {
  const { compileRules, PRESETS } = window.SKIM;

  // ---------- Theme toggle ----------
  const themeBtn = document.querySelector('.theme');
  const syncThemeLabel = () => {
    const dark = document.documentElement.dataset.theme === 'dark';
    themeBtn.setAttribute('aria-label', dark ? 'Switch to light mode' : 'Switch to dark mode');
  };
  themeBtn.addEventListener('click', () => {
    const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
    document.documentElement.dataset.theme = next;
    localStorage.setItem('skim-theme', next);
    syncThemeLabel();
  });
  syncThemeLabel();

  // ---------- GitHub star count (optional; the buttons work without it) ----------
  fetch('https://api.github.com/repos/ninadsutrave/skim')
    .then((r) => (r.ok ? r.json() : null))
    .then((repo) => {
      if (!repo || !repo.stargazers_count) return;
      document.querySelectorAll('.stars').forEach((el) => {
        el.textContent = repo.stargazers_count.toLocaleString('en-US');
        el.hidden = false;
      });
    })
    .catch(() => {});

  // ---------- The mock pull request ----------
  // [path, additions, deletions, lines]; lines: [kind, text], kind ' ' | '+' | '-' | '@'
  const FILES = [
    ['services/payments/webhook.go', 48, 12, [
      ['@', '@@ -41,9 +41,22 @@ func (h *Handler) Receive(w http.ResponseWriter, r *http.Request) {'],
      [' ', '	event, err := h.parse(r)'],
      [' ', '	if err != nil {'],
      ['-', '		http.Error(w, "bad event", http.StatusBadRequest)'],
      ['-', '		return'],
      ['+', '		h.log.Warn("webhook: rejected event", "err", err)'],
      ['+', '		http.Error(w, "bad event", http.StatusBadRequest)'],
      ['+', '		return'],
      [' ', '	}'],
      ['+', '	if err := h.retry.Do(r.Context(), func() error { return h.apply(event) }); err != nil {'],
      ['+', '		http.Error(w, "try again", http.StatusServiceUnavailable)'],
      ['+', '	}'],
    ]],
    ['services/payments/webhook_test.go', 120, 4, [
      ['@', '@@ -88,6 +88,30 @@ func TestReceive(t *testing.T) {'],
      ['+', 'func TestReceiveRetriesTransientErrors(t *testing.T) {'],
      ['+', '	h := newTestHandler(t, failTimes(2))'],
      ['+', '	rec := post(t, h, "testdata/webhook_event.json")'],
      ['+', '	assert.Equal(t, http.StatusOK, rec.Code)'],
    ]],
    ['services/payments/retry.go', 36, 0, [
      ['@', '@@ -0,0 +1,36 @@'],
      ['+', 'package payments'],
      ['+', ''],
      ['+', '// Retry runs fn up to Max times with exponential backoff.'],
      ['+', 'type Retry struct {'],
      ['+', '	Max  int'],
      ['+', '	Base time.Duration'],
      ['+', '}'],
    ]],
    ['services/payments/retry_test.go', 88, 0, [
      ['@', '@@ -0,0 +1,88 @@'],
      ['+', 'func TestRetryStopsAfterMax(t *testing.T) {'],
      ['+', '	calls := 0'],
    ]],
    ['services/payments/testdata/webhook_event.json', 40, 0, [
      ['@', '@@ -0,0 +1,40 @@'],
      ['+', '{ "id": "evt_1Pq", "type": "payment_intent.succeeded",'],
    ]],
    ['web/src/checkout/PaymentForm.tsx', 22, 9, [
      ['@', '@@ -57,12 +57,25 @@ export function PaymentForm({ order }: Props) {'],
      ['-', '  const [error, setError] = useState<string>();'],
      ['+', '  const [status, setStatus] = useState<Status>({ kind: "idle" });'],
      [' ', ''],
      ['+', '  if (status.kind === "retrying") {'],
      ['+', '    return <Notice tone="info">Still confirming your payment…</Notice>;'],
      ['+', '  }'],
    ]],
    ['web/src/checkout/PaymentForm.test.tsx', 64, 3, [
      ['@', '@@ -12,4 +12,30 @@ describe("PaymentForm", () => {'],
      ['+', '  it("shows a notice while the webhook retries", async () => {'],
    ]],
    ['web/src/checkout/__snapshots__/PaymentForm.test.tsx.snap', 31, 12, [
      ['@', '@@ -1,12 +1,31 @@'],
      ['+', 'exports[`PaymentForm shows a notice while the webhook retries 1`] = `'],
    ]],
    ['proto/payments/v1/payments.pb.go', 140, 20, [
      ['@', '@@ -1,6 +1,6 @@'],
      ['-', '// 	protoc-gen-go v1.34.1'],
      ['+', '// 	protoc-gen-go v1.36.0'],
    ]],
    ['go.sum', 12, 3, [
      ['@', '@@ -201,6 +201,15 @@'],
      ['+', 'github.com/cenkalti/backoff/v4 v4.3.0 h1:MyRJ/UdXutAwSAT+s3wNd7MfTIcy71VQueUuFK343L8='],
    ]],
    ['web/package-lock.json', 210, 88, [
      ['@', '@@ -1402,7 +1402,7 @@'],
      ['-', '      "version": "8.4.38",'],
      ['+', '      "version": "8.4.47",'],
    ]],
    ['docs/payments/webhooks.md', 27, 5, [
      ['@', '@@ -18,5 +18,27 @@'],
      ['+', '## Retries'],
      ['+', ''],
      ['+', 'Transient failures are retried up to 5 times with exponential backoff.'],
    ]],
    ['CHANGELOG.md', 6, 0, [
      ['@', '@@ -1,3 +1,9 @@'],
      ['+', '## Unreleased'],
      ['+', '- Payment webhooks retry transient failures.'],
    ]],
    ['README.md', 4, 1, [
      ['@', '@@ -40,3 +40,6 @@'],
      ['+', 'See docs/payments/webhooks.md for retry behaviour.'],
    ]],
  ].map(([path, add, del, lines]) => ({ path, add, del, lines }));


  // ---------- Settings panel ----------
  const settings = { presets: { tests: true, docs: false, locks: false, generated: false }, patterns: [] };
  let shown = false; // the "Show" button on the PR

  const presetsEl = document.getElementById('presets');
  for (const [key, p] of Object.entries(PRESETS)) {
    const label = document.createElement('label');
    label.className = 'preset';
    label.innerHTML = `<input type="checkbox"><span></span><span class="hint"></span>`;
    const box = label.querySelector('input');
    box.checked = !!settings.presets[key];
    label.children[1].textContent = p.label;
    label.children[2].textContent = p.hint;
    box.addEventListener('change', () => { settings.presets[key] = box.checked; shown = false; render(); });
    presetsEl.append(label);
  }

  const patternsEl = document.getElementById('patterns');
  patternsEl.addEventListener('input', () => {
    settings.patterns = patternsEl.value.split('\n');
    shown = false;
    render();
  });
  document.querySelectorAll('[data-try]').forEach((b) => b.addEventListener('click', () => {
    const line = b.dataset.try;
    const lines = patternsEl.value.split('\n').filter(Boolean);
    if (!lines.includes(line)) lines.push(line);
    patternsEl.value = lines.join('\n');
    patternsEl.dispatchEvent(new Event('input'));
  }));

  document.getElementById('pill').addEventListener('click', () => { shown = !shown; render(); });

  // ---------- Rendering ----------
  const esc = (s) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const squares = (add, del) => {
    const total = add + del;
    const a = total ? Math.floor((add / total) * 5) : 0;
    const d = total ? Math.floor((del / total) * 5) : 0;
    return Array.from({ length: 5 }, (_, i) => `<b class="${i < a ? 'a' : i < a + d ? 'd' : ''}"></b>`).join('');
  };
  const fmt = (n) => n.toLocaleString('en-US');

  // Diff cards, built once.
  const diffsEl = document.getElementById('diffs');
  for (const f of FILES) {
    const card = document.createElement('article');
    card.className = 'diff';
    let oldN = 0;
    let newN = 0;
    const shownLines = f.lines.slice(0, 5);
    const rows = shownLines.map(([k, t]) => {
      if (k === '@') {
        const m = /-(\d+)(?:,\d+)? \+(\d+)/.exec(t);
        oldN = +m[1];
        newN = +m[2];
        return `<tr class="hunk"><td class="n"></td><td class="n"></td><td>${esc(t)}</td></tr>`;
      }
      const cls = k === '+' ? 'a' : k === '-' ? 'd' : '';
      const o = k === '+' ? '' : oldN++;
      const n = k === '-' ? '' : newN++;
      return `<tr class="${cls}"><td class="n">${o}</td><td class="n">${n}</td><td>${k === ' ' ? ' ' : k} ${esc(t)}</td></tr>`;
    }).join('');
    const rest = f.add + f.del - shownLines.filter(([k]) => k === '+' || k === '-').length;
    card.innerHTML = `<header><span class="path">${esc(f.path)}</span><span class="nums"><span class="add">+${f.add}</span><span class="del">−${f.del}</span><span class="sq">${squares(f.add, f.del)}</span></span></header>
      <table>${rows}</table>${rest > 0 ? `<div class="collapsed">${rest} more changed lines</div>` : ''}`;
    f.card = card;
    diffsEl.append(card);
  }

  // File tree, built once: folders, then files, sorted like GitHub.
  const treeEl = document.getElementById('tree');
  const folderIcon = '<svg viewBox="0 0 16 16"><path d="M1.75 1A1.75 1.75 0 0 0 0 2.75v10.5C0 14.216.784 15 1.75 15h12.5A1.75 1.75 0 0 0 16 13.25v-8.5A1.75 1.75 0 0 0 14.25 3H7.5a.25.25 0 0 1-.2-.1l-.9-1.2C6.07 1.26 5.55 1 5 1H1.75Z"/></svg>';
  const fileIcon = '<svg viewBox="0 0 16 16"><path d="M2 1.75C2 .784 2.784 0 3.75 0h6.586c.464 0 .909.184 1.237.513l2.914 2.914c.329.328.513.773.513 1.237v9.586A1.75 1.75 0 0 1 13.25 16h-9.5A1.75 1.75 0 0 1 2 14.25Zm1.75-.25a.25.25 0 0 0-.25.25v12.5c0 .138.112.25.25.25h9.5a.25.25 0 0 0 .25-.25V6h-2.75A1.75 1.75 0 0 1 9 4.25V1.5Zm6.75.062V4.25c0 .138.112.25.25.25h2.688l-.011-.013-2.914-2.914-.013-.011Z"/></svg>';
  const root = { dirs: new Map(), files: [] };
  for (const f of FILES) {
    const parts = f.path.split('/');
    let node = root;
    for (const p of parts.slice(0, -1)) {
      if (!node.dirs.has(p)) node.dirs.set(p, { dirs: new Map(), files: [] });
      node = node.dirs.get(p);
    }
    node.files.push(f);
  }
  const treeRows = []; // { li, files: [...] } for folders, { li, file } for files
  const walk = (node, depth, prefix) => {
    for (const [name, child] of [...node.dirs].sort(([a], [b]) => a.localeCompare(b))) {
      // Collapse single-child folder chains, as GitHub does: lib/Target/AMDGPU
      let label = name;
      let c = child;
      while (c.files.length === 0 && c.dirs.size === 1) {
        const [[n, cc]] = c.dirs;
        label += '/' + n;
        c = cc;
      }
      const li = document.createElement('li');
      li.className = 'dir';
      li.style.paddingLeft = `${8 + depth * 14}px`;
      li.innerHTML = `${folderIcon}<span>${esc(label)}</span>`;
      treeEl.append(li);
      const row = { li, files: [] };
      treeRows.push(row);
      const before = treeRows.length;
      walk(c, depth + 1, prefix + label + '/');
      for (const r of treeRows.slice(before)) if (r.file) row.files.push(r.file);
      for (const r of treeRows.slice(before)) if (r.files) row.files.push(...r.files);
    }
    for (const f of node.files.sort((a, b) => a.path.localeCompare(b.path))) {
      const li = document.createElement('li');
      li.className = 'file';
      li.style.paddingLeft = `${8 + depth * 14}px`;
      li.innerHTML = `${fileIcon}<span>${esc(f.path.split('/').pop())}</span>`;
      treeEl.append(li);
      treeRows.push({ li, file: f });
    }
  };
  walk(root, 0, '');

  // Animated numbers
  // The final value is always set by a timer, so a throttled tab never shows a stale number.
  const counters = {};
  const animate = (el, to, format) => {
    const c = counters[el.id] || (counters[el.id] = { value: to, run: 0 });
    const from = c.value;
    const run = ++c.run;
    c.value = to;
    if (from === to || matchMedia('(prefers-reduced-motion: reduce)').matches) { el.textContent = format(to); return; }
    const start = performance.now();
    const step = (now) => {
      if (run !== c.run) return;
      const t = Math.min(1, (now - start) / 350);
      el.textContent = format(Math.round(from + (to - from) * (1 - Math.pow(1 - t, 3))));
      if (t < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
    setTimeout(() => { if (run === c.run) el.textContent = format(to); }, 400);
  };

  const addEl = document.getElementById('addCount');
  const delEl = document.getElementById('delCount');
  const countEl = document.getElementById('fileCount');
  const sqEl = document.getElementById('squares');
  const pill = document.getElementById('pill');

  function render() {
    const hide = compileRules(settings);
    for (const f of FILES) f.hidden = hide(f.path);
    const hidden = FILES.filter((f) => f.hidden);
    const active = !shown && hidden.length > 0;

    for (const f of FILES) {
      const gone = active && f.hidden;
      if (gone === f.gone) continue;
      f.gone = gone;
      const run = (f.run = (f.run || 0) + 1);
      if (gone) {
        f.card.classList.add('fading');
        setTimeout(() => { if (f.run === run) f.card.classList.add('gone'); }, 220);
      } else {
        f.card.classList.remove('gone');
        setTimeout(() => { if (f.run === run) f.card.classList.remove('fading'); }, 20);
      }
    }
    for (const r of treeRows) {
      const gone = r.file ? active && r.file.hidden : active && r.files.every((f) => f.hidden);
      r.li.classList.toggle('gone', gone);
    }

    const visible = active ? FILES.filter((f) => !f.hidden) : FILES;
    const add = visible.reduce((t, f) => t + f.add, 0);
    const del = visible.reduce((t, f) => t + f.del, 0);
    animate(addEl, add, (v) => `+${fmt(v)}`);
    animate(delEl, del, (v) => `−${fmt(v)}`);
    animate(countEl, visible.length, String);
    sqEl.innerHTML = squares(add, del);

    pill.hidden = hidden.length === 0;
    const n = hidden.length;
    const files = n === 1 ? 'file' : 'files';
    pill.textContent = active ? `${n} ${files} hidden · Show` : `Hide ${n} ${files}`;
    pill.classList.toggle('on', active);
  }

  render();
})();
