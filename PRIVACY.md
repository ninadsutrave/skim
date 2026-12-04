# Privacy policy

_Last updated: 4 December 2026. Also published at [ninadsutrave.github.io/skim/privacy.html](https://ninadsutrave.github.io/skim/privacy.html)._

Skim for GitHub PRs ("Skim") is a Chrome extension that hides chosen files from GitHub pull request reviews. This policy explains what data it handles.

## Summary

Skim does not collect, store on a server, sell or share any personal data. Everything it does happens in your browser.

## What Skim reads

- **GitHub pull request pages.** On `github.com` pull request pages, Skim reads file paths and the `+/-` line counts shown on the page, so it can hide files and update the counts.
- **The pull request's `.diff`.** Skim downloads `https://github.com/<owner>/<repo>/pull/<number>.diff` (which GitHub serves from `patch-diff.githubusercontent.com`) using your existing GitHub session, to count added and removed lines per file. The diff is processed in memory and not sent anywhere else.

## What Skim stores

- **Your settings**: the presets you tick and the file patterns you write, per repository. They are kept in `chrome.storage.sync`, which Chrome syncs between your own signed-in browsers.
- **Line counts per pull request**: kept in `chrome.storage.session` to make reloads faster. Chrome clears this when the browser closes.
- **Whether you clicked "Show" on a pull request**: kept in the tab's `sessionStorage`, cleared when the tab closes.

## What Skim does not do

- It does not send any data to the developer or to any third party.
- It has no analytics, tracking, advertising or remote code.
- It only connects to `github.com` and `patch-diff.githubusercontent.com`.

## Permissions

| Permission | Why |
| --- | --- |
| `storage` | Save your settings and cache line counts, as described above. |
| `https://github.com/*` | Run on pull request pages and download the pull request's `.diff`. |
| `https://patch-diff.githubusercontent.com/*` | Follow GitHub's redirect for the `.diff` download. |

## Removing your data

Uninstalling Skim removes all data it stored. You can also reset a repository to the default settings from the popup.

## Changes

Changes to this policy will be published in this file, with a new date at the top.

## Contact

Open an issue at [github.com/ninadsutrave/skim](https://github.com/ninadsutrave/skim/issues), or reach Ninad Sutrave via [ninadsutrave.com](https://ninadsutrave.com).
