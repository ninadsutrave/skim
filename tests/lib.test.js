const test = require('node:test');
const assert = require('node:assert');
const { isTestPath, parseDiff } = require('../lib.js');

test('test directories', () => {
  for (const p of [
    'test/src/page.test.ts',
    'packages/browsers/test/src/Cache.ts',
    'src/test/java/com/acme/Foo.java',
    'testsuite/integration/run.sh',
    'testing/helpers.go',
    'tests/conftest.py',
    'web/__tests__/App.jsx',
  ]) assert.ok(isTestPath(p), p);
});

const byLanguage = {
  javascript: ['src/app.test.js', 'src/app.spec.jsx', 'src/app.test.mjs', 'web/__tests__/App.js', 'cypress/login.cy.js', 'src/foo-test.js', 'src/__mocks__/api.js'],
  typescript: ['src/api.test.ts', 'src/Button.spec.tsx', 'e2e/app.e2e-spec.ts', 'src/util.test.mts', 'src/__snapshots__/Button.test.tsx.snap'],
  java: ['src/test/java/com/acme/Foo.java', 'src/main/java/com/acme/PaymentServiceTest.java', 'svc/OrderServiceTests.java', 'svc/OrderRepoIT.java', 'svc/LegacyTestCase.java'],
  golang: ['pkg/server/handler_test.go', 'pkg/server/export_test.go', 'pkg/parse/testdata/input.json'],
  python: ['app/test_views.py', 'app/views_test.py', 'app/tests.py', 'conftest.py', 'app/tests/test_models.py'],
  rust: ['tests/integration.rs', 'src/parser/tests.rs', 'src/parser_test.rs', 'src/lexer_tests.rs'],
  cpp: ['src/net/socket_test.cc', 'src/net/socket_unittest.cpp', 'src/test_main.cpp', 'src/SocketTest.cpp', 'src/socket_tests.cxx', 'src/socket_test.hpp'],
  c: ['src/test_buffer.c', 'src/buffer_test.c', 'src/buffer_tests.h'],
  csharp: ['Acme.Tests/OrderTests.cs', 'Acme.UnitTests/Order.cs', 'src/OrderServiceTest.cs', 'Acme.IntegrationTests/Api.cs'],
  kotlin: ['app/src/test/kotlin/FooTest.kt', 'app/src/androidTest/kotlin/MainScreen.kt', 'shared/src/commonTest/kotlin/Repo.kt', 'app/src/main/kotlin/CartSpec.kt', 'app/CartTests.kt'],
  swift: ['MyAppTests/LoginTests.swift', 'App/LoginUITests.swift', 'Sources/Onboarding/OnboardingUITest.swift', 'MyAppUITests/Onboarding.swift', 'Sources/Cart/CartTests.swift', 'Tests/CartKitTests/Cart.swift'],
};

for (const [lang, paths] of Object.entries(byLanguage)) {
  test(`${lang} test files`, () => {
    for (const p of paths) assert.ok(isTestPath(p), p);
  });
}

test('non-test files stay visible', () => {
  for (const p of [
    'src/api/HTTPRequest.ts',
    'docs/guides/testing-guide.md',
    'src/latest.ts',
    'src/contest/Score.java',
    'src/attestation/Verify.java',
    'README.md',
    'src/Test.java',
    'api/openapi-spec.yaml',
    'docs/spec/payments.md',
    'src/i18n/messages.it.js',
    'src/features/ab-test/Variant.tsx',
    'src/ABTest.java',
    'src/testUtils.md',
    'src/attest.go',
    'src/latest_version.py',
    'src/manifest.rs',
    'src/protest.cpp',
    'Sources/Cart/Cart.swift',
    'Sources/Login/LoginUI.swift',
    'Sources/Theme/GUITests.md',
    'app/src/main/kotlin/Cart.kt',
    'pkg/repos/plan/planModel/model.go',
  ]) assert.ok(!isTestPath(p), p);
});

test('parseDiff counts lines per file, incl. renames, deletes and binaries', () => {
  const diff = [
    'diff --git a/src/a.ts b/src/a.ts',
    'index 1..2 100644',
    '--- a/src/a.ts',
    '+++ b/src/a.ts',
    '@@ -1,3 +1,3 @@',
    ' keep',
    '-old',
    '+new',
    '+++ added line that looks like a header',
    '--- removed line that looks like a header',
    'diff --git a/old.ts b/new.ts',
    'similarity index 100%',
    'rename from old.ts',
    'rename to new.ts',
    'diff --git a/gone.test.ts b/gone.test.ts',
    'deleted file mode 100644',
    '--- a/gone.test.ts',
    '+++ /dev/null',
    '@@ -1,2 +0,0 @@',
    '-x',
    '-y',
    'diff --git a/img.png b/img.png',
    'Binary files a/img.png and b/img.png differ',
    '',
  ].join('\n');
  assert.deepStrictEqual(parseDiff(diff), [
    { path: 'src/a.ts', additions: 2, deletions: 2 },
    { path: 'new.ts', additions: 0, deletions: 0 },
    { path: 'gone.test.ts', additions: 0, deletions: 2 },
    { path: 'img.png', additions: 0, deletions: 0 },
  ]);
});

const { globToRegExp, compileRules } = require('../lib.js');

test('patterns work like .gitignore', () => {
  const cases = [
    ['*.md', 'README.md', true],
    ['*.md', 'docs/guide/setup.md', true],
    ['*.md', 'src/md.ts', false],
    ['docs/', 'docs/a.md', true],
    ['docs/', 'pkg/docs/api.go', true],
    ['docs/', 'docsite/a.md', false],
    ['/docs/', 'pkg/docs/api.go', false],
    ['/docs/', 'docs/api.go', true],
    ['src/**/*.gen.ts', 'src/a/b/x.gen.ts', true],
    ['src/**/*.gen.ts', 'src/x.gen.ts', true],
    ['src/**/*.gen.ts', 'lib/src/x.gen.ts', false],
    ['migrations/*.sql', 'migrations/001.sql', true],
    ['go.sum', 'go.sum', true],
    ['go.sum', 'tools/go.sum', true],
    ['a.b', 'axb', false],
  ];
  for (const [glob, path, want] of cases) assert.strictEqual(globToRegExp(glob).test(path), want, `${glob} vs ${path}`);
});

test('presets, patterns and ! exceptions combine, last match wins', () => {
  const hide = compileRules({ presets: { tests: true, docs: true }, patterns: ['vendor/', '!README.md', '# comment', ''] });
  assert.ok(hide('pkg/a_test.go'));
  assert.ok(hide('docs/setup.md'));
  assert.ok(hide('CHANGELOG.md'));
  assert.ok(hide('vendor/x/y.go'));
  assert.ok(!hide('README.md'));
  assert.ok(!hide('pkg/a.go'));
  assert.ok(!hide('# comment'));
});

test('lock file and generated presets', () => {
  const hide = compileRules({ presets: { locks: true, generated: true }, patterns: [] });
  for (const p of ['package-lock.json', 'web/yarn.lock', 'go.sum', 'Cargo.lock', 'api/v1/user.pb.go', 'dist/app.min.js', 'vendor/lib/a.go'])
    assert.ok(hide(p), p);
  for (const p of ['package.json', 'go.mod', 'src/app.js', 'Cargo.toml']) assert.ok(!hide(p), p);
});

test('defaults hide only tests', () => {
  const hide = compileRules(undefined);
  assert.ok(hide('test/a.go'));
  assert.ok(!hide('README.md'));
});
