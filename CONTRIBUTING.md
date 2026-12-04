# Contributing to Skim

Thanks for helping. Bug reports, new test-file conventions and small focused fixes are all welcome.

## Before you start

- **Bugs:** open an issue with the PR URL (or a public one that shows the same problem), what you expected and what you saw. A screenshot of the header counts helps.
- **A test file Skim misses, or hides by mistake:** an issue with the file path is enough. Better still, add the path to `tests/lib.test.js` and send a PR.
- **Features:** open an issue first so we can agree on the shape before you write code. Skim stays small on purpose.

## Development setup

No build step and no dependencies. You need Chrome and Node.js 18 or newer (for the tests).

1. Fork and clone the repo.
2. Open `chrome://extensions`, turn on **Developer mode**, click **Load unpacked** and pick the repo folder.
3. After editing a file, click the reload icon on Skim's card in `chrome://extensions`, then reload the PR tab.

## Project layout

| File | What it does |
| --- | --- |
| `lib.js` | Pure functions shared by everything: test-file rules, presets, glob patterns, `.diff` parsing. Most changes belong here. |
| `content.js` | Runs on github.com. Finds files on the page, hides them, rewrites the counts, draws the Show button. |
| `background.js` | Service worker. Downloads the PR's `.diff` and caches the counts per session. |
| `popup.html`, `popup.js`, `popup.css` | The toolbar popup with presets and patterns. |
| `tests/` | Node tests for `lib.js`. |
| `store/` | Chrome Web Store images and their HTML sources. |
| `docs/` | The website on GitHub Pages, with an interactive demo. Run `npm run site` after changing `lib.js` or the store images, so the site uses the same rules. |

## Tests

```bash
npm test
```

This runs `node --test tests/`. Add a case for every rule you change: one path that should be hidden and, where it matters, a look-alike that should stay visible (for example `Contest.java` next to `ContestTest.java`).

GitHub changes its markup often, so please also check a change by hand on both review pages:

- the new one: `https://github.com/<owner>/<repo>/pull/<n>/changes`
- the classic one: `https://github.com/<owner>/<repo>/pull/<n>/files`

A PR with zero deletions and a PR with a few hundred files are good edge cases.

## Pull requests

- Keep each PR to one change, and explain the why in the description.
- Match the existing style: plain JavaScript, no frameworks, two-space indent, semicolons.
- Don't add dependencies, remote code or new permissions without discussing it in an issue first. Skim's privacy promise ([PRIVACY.md](PRIVACY.md)) depends on that.
- Update `README.md` if behaviour changes.

## Releasing (maintainers)

1. Bump `version` in `manifest.json`.
2. Run `./package.sh`, which writes `builds/skim-<version>.zip`.
3. Upload the zip in the Chrome Web Store developer dashboard.

## Code of conduct

This project follows the [Code of Conduct](CODE_OF_CONDUCT.md). By taking part you agree to follow it.
