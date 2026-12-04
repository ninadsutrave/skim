const { PRESETS, DEFAULT_SETTINGS, DEFAULTS_KEY, repoKey } = globalThis.SKIM;

const $ = (id) => document.getElementById(id);
const clone = (s) => JSON.parse(JSON.stringify(s));

let repo = null; // "owner/repo" of the active tab, if it's a GitHub repo page
let scope = 'all'; // 'repo' | 'all'
let defaults = clone(DEFAULT_SETTINGS);
let override = null; // this repo's own settings, or null when it follows "All repos"

// Settings the form is showing right now.
const current = () => (scope === 'repo' ? override || defaults : defaults);

function normalize(s) {
  return {
    presets: { ...DEFAULT_SETTINGS.presets, ...(s?.presets || {}) },
    patterns: Array.isArray(s?.patterns) ? s.patterns : [],
  };
}

function readForm() {
  const presets = {};
  for (const id of Object.keys(PRESETS)) presets[id] = $(`preset-${id}`).checked;
  const patterns = $('patterns')
    .value.split('\n')
    .map((l) => l.trim())
    .filter(Boolean);
  return { presets, patterns };
}

function renderStatus() {
  const status = $('status');
  status.textContent = '';
  if (scope === 'all') {
    status.textContent = 'Used by every repo that has no settings of its own.';
    return;
  }
  if (override) {
    status.append('This repo has its own settings. ');
    const reset = document.createElement('button');
    reset.type = 'button';
    reset.textContent = 'Use All repos settings';
    reset.addEventListener('click', async () => {
      clearTimeout(saveTimer); // drop a pending save, or it would bring the settings back
      override = null;
      await chrome.storage.sync.remove(repoKey(repo));
      render();
    });
    status.append(reset);
  } else {
    status.textContent = 'Following All repos. Changes here apply to this repo only.';
  }
}

function render() {
  $('tab-repo').hidden = !repo;
  $('tab-repo').textContent = repo || '';
  $('tab-repo').title = repo || '';
  for (const tab of document.querySelectorAll('.scope button')) {
    tab.setAttribute('aria-selected', String(tab.dataset.scope === scope));
  }
  const s = current();
  for (const id of Object.keys(PRESETS)) $(`preset-${id}`).checked = !!s.presets[id];
  // Don't clobber the textarea while the user is typing in it.
  if (document.activeElement !== $('patterns')) $('patterns').value = s.patterns.join('\n');
  renderStatus();
}

let saveTimer = null;
function save() {
  const s = readForm();
  if (scope === 'repo') override = s;
  else defaults = s;
  renderStatus();
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    const key = scope === 'repo' ? repoKey(repo) : DEFAULTS_KEY;
    chrome.storage.sync.set({ [key]: s });
  }, 250);
}

function buildPresets() {
  const box = $('presets');
  for (const [id, p] of Object.entries(PRESETS)) {
    const label = document.createElement('label');
    label.className = 'preset';
    const input = document.createElement('input');
    input.type = 'checkbox';
    input.id = `preset-${id}`;
    input.setAttribute('aria-describedby', `hint-${id}`);
    input.addEventListener('change', save);
    const name = document.createElement('span');
    name.id = `label-${id}`;
    name.textContent = p.label;
    input.setAttribute('aria-labelledby', name.id);
    const hint = document.createElement('span');
    hint.className = 'hint';
    hint.id = `hint-${id}`;
    hint.textContent = p.hint;
    label.append(input, name, hint);
    box.append(label);
  }
}

async function init() {
  buildPresets();
  $('patterns').addEventListener('input', save);
  $('patterns').addEventListener('blur', render);
  for (const tab of document.querySelectorAll('.scope button')) {
    tab.addEventListener('click', () => {
      scope = tab.dataset.scope;
      render();
    });
  }

  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  const m = tab?.url?.match(/^https:\/\/github\.com\/([^/?#]+)\/([^/?#]+)/);
  const reserved = ['orgs', 'settings', 'notifications', 'marketplace', 'explore', 'topics', 'sponsors', 'login'];
  if (m && !reserved.includes(m[1])) repo = `${m[1]}/${m[2]}`;
  // popup.html?repo=owner/repo opens the settings for a repo in a normal tab.
  const asked = new URLSearchParams(location.search).get('repo');
  if (asked && /^[\w.-]+\/[\w.-]+$/.test(asked)) repo = asked;

  const keys = [DEFAULTS_KEY, ...(repo ? [repoKey(repo)] : [])];
  const v = await chrome.storage.sync.get(keys);
  defaults = normalize(v[DEFAULTS_KEY] || DEFAULT_SETTINGS);
  override = repo && v[repoKey(repo)] ? normalize(v[repoKey(repo)]) : null;
  scope = repo ? 'repo' : 'all';
  render();
}

init();
