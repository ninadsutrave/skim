const store = {
  'settings:repo:django/django': { presets: { tests: true, docs: false, locks: true, generated: true }, patterns: ['docs/', '!docs/releases/'] },
};
window.chrome = {
  tabs: { query: async () => [{ url: 'https://github.com/django/django/pull/22026/changes' }] },
  storage: { sync: {
    get: async (keys) => Object.fromEntries([].concat(keys).filter((k) => k in store).map((k) => [k, store[k]])),
    set: async (o) => Object.assign(store, o),
    remove: async (k) => { delete store[k]; },
  } },
};
