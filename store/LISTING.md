# Chrome Web Store listing: Skim for GitHub PRs

## Store listing tab

**Name** (from manifest): Skim for GitHub PRs

**Summary** (from manifest, 122/132 chars):
Hide tests, docs, lock files or any pattern from GitHub pull request reviews, per repo. The +/- counts leave them out too.

**Category:** Developer Tools
**Language:** English

**Description:**

Skim hides the files you don't need to read in a GitHub pull request, so you can review the code that matters first.

On a pull request's "Files changed" page, Skim:
• hides matching files from the diff and the file tree
• recalculates the +/- line counts and the "Files changed" count without them
• adds an "N files hidden · Show" button, so you can bring them back on that pull request at any time

Choose what to hide from the toolbar popup, for one repository or for all of them:
• Tests: test folders and test files, following the naming conventions of the most common languages (on by default)
• Docs: Markdown files and docs folders
• Lock files from common package managers
• Generated and vendored code
• Your own patterns, written the same way as a .gitignore file, including exceptions to keep a file visible

Works on both the new and the classic GitHub review pages, on public and private repositories. Settings sync with your Chrome profile.

Privacy: Skim runs entirely in your browser. It reads the pull request page and its diff from GitHub to count lines, and stores your settings in Chrome sync storage. It does not collect, send or sell any data.

**Store icon (128×128):** store/icon-128.png
**Screenshots (1280×800, in this order):**
1. store/screenshot-1-review.png
2. store/screenshot-2-counts.png
3. store/screenshot-3-rules.png
4. store/screenshot-4-languages.png
**Small promo tile (440×280):** store/promo-small-440x280.png
**Marquee promo tile (1400×560):** store/promo-marquee-1400x560.png
**Homepage URL:** https://ninadsutrave.github.io/skim/
**Support URL:** https://github.com/ninadsutrave/skim/issues

## Privacy tab

**Single purpose:**
Filter which files are shown when reviewing a GitHub pull request, and adjust the pull request's line and file counts to match.

**Permission justifications:**
- `storage`: saves the user's hide settings (presets and patterns, per repo) in Chrome sync storage, and caches line counts for the current browser session.
- Host `https://github.com/*`: the content script runs on pull request pages to hide files and update counts, and the service worker downloads the pull request's .diff from github.com to count lines per file.
- Host `https://patch-diff.githubusercontent.com/*`: github.com redirects the .diff download to this host.

**Remote code:** No, I am not using remote code.

**Data usage:** collects none of the listed data types. Certify all three statements (no selling, no unrelated use, no creditworthiness use).

**Privacy policy URL:** https://ninadsutrave.github.io/skim/privacy.html
