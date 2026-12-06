// Shared helpers: hide rules (presets + gitignore-style patterns) and unified-diff parsing.
// Loaded by the content script, the popup, the service worker (importScripts) and Node tests.
(function (root) {
  // Any file inside a directory with one of these names counts as a test file.
  const TEST_DIRS = new Set([
    'test', 'tests', 'testsuite', 'testsuites', 'testing',
    '__tests__', '__mocks__', '__snapshots__', '__fixtures__', // Jest
    'testdata',                                                 // Go
    'e2e',
  ]);

  const TEST_DIR_PATTERNS = [
    /^[a-z][a-zA-Z]*Tests?$/,         // Gradle/Kotlin source sets: androidTest, integrationTest, commonTest
    /[a-z0-9]U?I?Tests$/,             // Xcode targets: MyAppTests, MyAppUITests
    /\.(Unit|Integration|Functional|E2E)?Tests?$/i,  // .NET projects: MyApp.Tests, MyApp.UnitTests
    /[-_](unit|integration|functional|e2e)?tests$/i,  // my-app-tests, integration_tests (plural, so ab-test/ stays)
  ];

  // Name rules only apply to source files, so e.g. openapi-spec.yaml stays visible.
  const CODE = '(?:js|jsx|mjs|cjs|ts|tsx|mts|cts|go|py|rs|java|kt|kts|scala|groovy|cs|fs|vb|swift|m|mm|c|cc|cpp|cxx|c\\+\\+|h|hh|hpp|hxx|rb|php|dart)';

  const TEST_FILE_PATTERNS = [
    // JS/TS: foo.test.ts, foo.spec.js, foo.e2e-spec.ts, foo.cy.ts (Cypress)
    new RegExp(`\\.(test|spec|tests|e2e|e2e-spec|cy)\\.${CODE}$`, 'i'),
    // Go, Python, Rust, C, C++ and others: foo_test.go, foo_test.py, foo_tests.rs, foo_unittest.cc, foo-test.js
    new RegExp(`[_-](test|tests|spec|unittest|unittests)\\.${CODE}$`, 'i'),
    // Python, C, C++: test_foo.py, test_foo.c, test_foo.cpp
    new RegExp(`(^|/)tests?_[^/]+\\.${CODE}$`, 'i'),
    // Java, Kotlin, C#, Swift, C++, PHP: FooTest.java, FooTests.cs, FooTests.swift, LoginUITests.swift, FooTest.cpp, FooTestCase.php
    new RegExp(`[a-z0-9](UI)?(Test|Tests|TestCase|TestCases|UnitTest|UnitTests)\\.${CODE}$`),
    // JVM integration tests and specs: FooIT.java, FooSpec.kt (Kotest), FooSpec.groovy (Spock)
    /[a-z0-9](IT|ITCase|Spec|Specs)\.(java|kt|kts|scala|groovy)$/,
    // Whole-file test modules: tests.py (Django), conftest.py (pytest), tests.rs / test.rs (Rust)
    /(^|\/)(tests?\.(py|rs)|conftest\.py)$/,
  ];

  function isTestPath(path) {
    const parts = path.split('/');
    const dirs = parts.slice(0, -1);
    if (dirs.some((d) => TEST_DIRS.has(d.toLowerCase()) || TEST_DIR_PATTERNS.some((re) => re.test(d)))) return true;
    return TEST_FILE_PATTERNS.some((re) => re.test(path));
  }

  function stripPrefix(p) {
    p = p.trim();
    if (p.startsWith('"') && p.endsWith('"')) p = p.slice(1, -1);
    return p.replace(/^[ab]\//, '');
  }

  // Parse a unified diff (as served by github.com/<o>/<r>/pull/<n>.diff)
  // into [{ path, additions, deletions }].
  function parseDiff(text) {
    const files = [];
    let cur = null;
    let inHunk = false;
    for (const line of text.split('\n')) {
      if (line.startsWith('diff --git ')) {
        // Fallback path for files with no ---/+++ lines (binary, pure rename).
        const m = line.match(/^diff --git (?:"?a\/)(.+?)"? (?:"?b\/)(.+?)"?$/);
        cur = { path: m ? m[2] : '', additions: 0, deletions: 0 };
        files.push(cur);
        inHunk = false;
        continue;
      }
      if (!cur) continue;
      if (inHunk) {
        const c = line[0];
        if (c === '+') cur.additions++;
        else if (c === '-') cur.deletions++;
        continue;
      }
      if (line.startsWith('@@')) inHunk = true;
      else if (line.startsWith('rename to ')) cur.path = line.slice(10);
      else if (line.startsWith('+++ ') && !line.startsWith('+++ /dev/null')) cur.path = stripPrefix(line.slice(4));
      else if (line.startsWith('--- ') && !line.startsWith('--- /dev/null') && !cur.fromMinus) {
        cur.path = stripPrefix(line.slice(4));
        cur.fromMinus = true;
      }
    }
    return files.map(({ path, additions, deletions }) => ({ path, additions, deletions }));
  }

  // ---------- hide rules ----------

  // Gitignore-style glob -> RegExp over a repo-relative path.
  //   *.md        any .md file, at any depth (no slash: matches a name anywhere)
  //   docs/       anything inside a "docs" folder, at any depth
  //   /docs/      only the top-level docs folder
  //   src/**/gen  slash in the middle: anchored at the repo root
  function globToRegExp(glob) {
    let g = glob.trim();
    const dirOnly = g.endsWith('/');
    if (dirOnly) g = g.slice(0, -1);
    const anchored = g.startsWith('/') || g.includes('/');
    g = g.replace(/^\//, '');
    let re = '';
    for (let i = 0; i < g.length; i++) {
      const c = g[i];
      if (c === '*' && g[i + 1] === '*') {
        if (g[i + 2] === '/') {
          re += '(?:.*/)?';
          i += 2;
        } else {
          re += '.*';
          i += 1;
        }
      } else if (c === '*') re += '[^/]*';
      else if (c === '?') re += '[^/]';
      else re += c.replace(/[.+^${}()|[\]\\]/g, '\\$&');
    }
    const head = anchored ? '^' : '(?:^|/)';
    const tail = dirOnly ? '/' : '(?:/|$)';
    return new RegExp(head + re + tail);
  }

  const PRESETS = {
    tests: {
      label: 'Tests',
      hint: 'test/, *_test.go, *.spec.ts, FooTest.java…',
      match: isTestPath,
    },
    docs: {
      label: 'Docs',
      hint: '*.md, *.mdx, *.rst, docs/',
      globs: ['*.md', '*.mdx', '*.rst', '*.adoc', 'docs/', 'doc/'],
    },
    locks: {
      label: 'Lock files',
      hint: 'package-lock.json, go.sum, Cargo.lock…',
      globs: [
        'package-lock.json', 'npm-shrinkwrap.json', 'yarn.lock', 'pnpm-lock.yaml', 'bun.lockb', 'bun.lock',
        'go.sum', 'Cargo.lock', 'poetry.lock', 'Pipfile.lock', 'uv.lock', 'composer.lock', 'Gemfile.lock',
        'Podfile.lock', 'Package.resolved', 'gradle.lockfile', 'packages.lock.json', 'pubspec.lock', 'mix.lock',
      ],
    },
    generated: {
      label: 'Generated and vendored',
      hint: '*.pb.go, *.min.js, *.snap, vendor/…',
      globs: [
        '*.pb.go', '*.pb.gw.go', '*_pb2.py', '*_pb2_grpc.py', '*.pb.ts', '*_grpc.pb.go', '*.g.dart', '*.freezed.dart',
        '*.generated.*', '*.gen.go', '*.min.js', '*.min.css', '*.map', '*.snap', '__generated__/', 'vendor/',
      ],
    },
  };
  for (const p of Object.values(PRESETS)) {
    if (p.globs) {
      const res = p.globs.map(globToRegExp);
      p.match = (path) => res.some((re) => re.test(path));
    }
  }

  const DEFAULT_SETTINGS = { presets: { tests: true, docs: false, locks: false, generated: false }, patterns: [] };

  // settings: { presets: { tests: bool, ... }, patterns: ['*.md', 'docs/', '!README.md'] }
  // Presets apply first, then patterns in order; the last rule that matches wins,
  // so "!README.md" brings back a file a preset or earlier pattern hid.
  function compileRules(settings) {
    const s = settings || DEFAULT_SETTINGS;
    const rules = [];
    for (const [id, on] of Object.entries(s.presets || {})) if (on && PRESETS[id]) rules.push({ hide: true, test: PRESETS[id].match });
    for (const raw of s.patterns || []) {
      const line = raw.trim();
      if (!line || line.startsWith('#')) continue;
      const negate = line.startsWith('!');
      const glob = negate ? line.slice(1) : line;
      if (!glob.trim()) continue;
      const re = globToRegExp(glob);
      rules.push({ hide: !negate, test: (path) => re.test(path) });
    }
    return (path) => {
      let hidden = false;
      for (const r of rules) if (r.test(path)) hidden = r.hide;
      return hidden;
    };
  }

  // chrome.storage.sync keys.
  const DEFAULTS_KEY = 'settings:all';
  const repoKey = (repo) => `settings:repo:${repo.toLowerCase()}`;

  const SKIM = { isTestPath, parseDiff, globToRegExp, compileRules, PRESETS, DEFAULT_SETTINGS, DEFAULTS_KEY, repoKey };
  root.SKIM = SKIM;
  if (typeof module !== 'undefined') module.exports = SKIM;
})(typeof globalThis !== 'undefined' ? globalThis : self);
