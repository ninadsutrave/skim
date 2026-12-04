importScripts('lib.js');

// The content script can't fetch <pr>.diff itself: github.com redirects it to
// patch-diff.githubusercontent.com, which the page's CORS rules block.
// The service worker has host permissions, so it can follow the redirect
// with the user's GitHub session (works for private repos too).
//
// Parsed stats are cached per PR for the browser session, so a reload can
// show adjusted counts at once while a fresh copy is fetched.
const cacheKey = ({ owner, repo, number }) => `pr:${owner}/${repo}#${number}`;

chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  if (msg?.type === 'skim:cached') {
    const key = cacheKey(msg);
    chrome.storage.session.get(key).then((v) => sendResponse({ ok: !!v[key], files: v[key] }));
    return true;
  }
  if (msg?.type !== 'skim:diffstats') return;
  const { owner, repo, number } = msg;
  fetch(`https://github.com/${owner}/${repo}/pull/${number}.diff`, { credentials: 'include' })
    .then((r) => {
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      return r.text();
    })
    .then((text) => {
      const files = SKIM.parseDiff(text);
      chrome.storage.session.set({ [cacheKey(msg)]: files }).catch(() => {});
      sendResponse({ ok: true, files });
    })
    .catch((e) => sendResponse({ ok: false, error: String(e) }));
  return true; // async response
});
