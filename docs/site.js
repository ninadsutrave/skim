/* Shared by every page: theme toggle and the GitHub star count. */
(() => {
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
})();
