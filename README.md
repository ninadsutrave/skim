# Skim

**Review the code. Skip the noise.**

Skim is a Chrome extension that hides the files you don't want to review in a GitHub pull request: tests, docs, lock files, generated code, or anything you name. The `+N −M` counts and the "Files changed" count leave them out too, and the settings can differ per repo.

![Skim on a GitHub pull request](store/screenshot-1-review.png)

**[Add to Chrome](https://chromewebstore.google.com/detail/nkmmhmihnhebkfpbkjgakcechgegepma)** · **Website and live demo:** [ninadsutrave.github.io/skim](https://ninadsutrave.github.io/skim/)

It works on both GitHub review pages, `/pull/<n>/changes` (new) and `/pull/<n>/files` (classic), on public and private repos. Nothing leaves your browser: see the [privacy policy](https://ninadsutrave.github.io/skim/privacy.html).

## Install

- **Chrome Web Store:** [Skim for GitHub PRs](https://chromewebstore.google.com/detail/nkmmhmihnhebkfpbkjgakcechgegepma)
- **From source:** see [Install (unpacked)](#install-unpacked).

## On the PR page

- Hidden files disappear from the diff and the file tree. Folders whose files are all hidden disappear too.
- The `+N −M` summary, its five squares and the "Files changed" count leave hidden files out.
- An `N files hidden · Show` button next to the summary brings everything back on that PR. It stays that way for that PR in that tab; other PRs stay filtered.

## The popup

Click the toolbar icon on any GitHub repo page.

- **Tabs:** `owner/repo` edits settings for that repo only. **All repos** edits the defaults, used by every repo without its own settings. A repo follows All repos until you change something on its tab, and **Use All repos settings** puts it back.
- **Presets:**

  | Preset | Hides |
  | --- | --- |
  | Tests (on by default) | test folders and test file names for JS/TS, Go, Python, Rust, Java, Kotlin, C#, Swift, C, C++ (see below) |
  | Docs | `*.md`, `*.mdx`, `*.rst`, `*.adoc`, `docs/`, `doc/` |
  | Lock files | `package-lock.json`, `yarn.lock`, `pnpm-lock.yaml`, `go.sum`, `Cargo.lock`, `poetry.lock`, `uv.lock`, `Gemfile.lock` and more |
  | Generated and vendored | `*.pb.go`, `*_pb2.py`, `*.g.dart`, `*.generated.*`, `*.min.js`, `*.map`, `*.snap`, `__generated__/`, `vendor/` |

- **Your patterns:** one per line, `.gitignore` style:

  | Pattern | Hides |
  | --- | --- |
  | `*.md` | any Markdown file, at any depth |
  | `docs/` | anything in a `docs` folder, at any depth |
  | `/docs/` | only the top-level `docs` folder |
  | `src/**/*.gen.ts` | a path from the repo root, `**` spans folders |
  | `!README.md` | keeps a file shown that an earlier rule hid |

  Presets apply first, then your patterns in order, and the last rule that matches a file wins. Lines starting with `#` are ignored.

Changes save as you type and apply to open PR tabs at once. Settings are stored with `chrome.storage.sync`, so they follow your Chrome profile across devices.

## Test file rules

Any file inside `test`, `tests`, `testsuite`, `testsuites`, `testing`, `e2e`, `__tests__`, `__mocks__`, `__snapshots__`, `__fixtures__` or `testdata` (Go), at any depth. Also Gradle/Kotlin source sets like `androidTest` or `commonTest`, Xcode targets like `MyAppTests` or `MyAppUITests`, and .NET projects like `MyApp.Tests` or `integration_tests`.

| Language | Test file names |
| --- | --- |
| JavaScript, TypeScript | `api.test.ts`, `Button.spec.tsx`, `app.e2e-spec.ts`, `login.cy.js`, `foo-test.js` |
| Go | `handler_test.go` |
| Python | `test_views.py`, `views_test.py`, `tests.py`, `conftest.py` |
| Rust | `tests/*.rs`, `tests.rs`, `parser_test.rs` |
| Java | `PaymentServiceTest.java`, `OrderTests.java`, `OrderRepoIT.java` |
| Kotlin | `FooTest.kt`, `CartSpec.kt` (Kotest) |
| C# | `OrderTests.cs`, `OrderServiceTest.cs` |
| Swift | `LoginTests.swift`, `LoginUITests.swift`, files in `MyAppTests/` or `MyAppUITests/` |
| C, C++ | `socket_test.cc`, `socket_unittest.cpp`, `test_buffer.c`, `SocketTest.cpp` |

File name rules only apply to source files, so `openapi-spec.yaml` or `messages.it.js` stay visible.

## Install (unpacked)

1. Open `chrome://extensions` and turn on **Developer mode**.
2. Click **Load unpacked** and pick this folder.
3. Reload any open PR tab.

## Package

```bash
./package.sh
```

This writes `builds/skim-<version>.zip` for the Chrome Web Store upload. Bump `version` in `manifest.json` before each upload. Store images and their sources are in [store/](store/).

## How it works

- The service worker downloads `github.com/<owner>/<repo>/pull/<n>.diff` with your GitHub session, so private repos work, and counts added and removed lines per file. A content script can't fetch that URL itself, because GitHub redirects it to another domain. The counts are cached for the browser session, so a reload shows them right away.
- Both review pages anchor each file at `#diff-<sha256(path)>`, so the content script hashes each hidden path to find its diff and tree entry. Files are hidden as soon as the file tree renders, without waiting for the download.
- Nothing leaves your browser: the extension only talks to github.com.

## Tests

```bash
npm test
```

No dependencies to install; this runs `node --test tests/` (Node.js 18 or newer).

## Limits

- The `+N −M` summary shows the totals for the whole PR. When you view a single commit or a commit range, the hidden files are still right, but the numbers are whole-PR numbers minus hidden files.
- The "viewed" progress counter (`10 / 13 viewed`) still counts hidden files.
- If GitHub can't produce the `.diff` (very large PRs), files are still hidden where the page shows their path, and the counts are left alone.

## Contributing

Bug reports and new test-file conventions are welcome. See [CONTRIBUTING.md](CONTRIBUTING.md).

## License

[MIT](LICENSE) © [Ninad Sutrave](https://ninadsutrave.com)
