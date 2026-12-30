'use strict';

const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { afterEach, beforeEach, test } = require('node:test');
const { execFileSync, spawnSync } = require('node:child_process');

const check = path.join(__dirname, '..', 'bin', 'dev-flow-check');
const run = path.join(__dirname, '..', 'bin', 'dev-flow-run');
const FAKE_AWS_KEY = `AKIA${'ABCDEFGHIJKLMNOP'}`;
const FAKE_GITHUB_PAT = `github_pat_${'A1b2C3d4E5'.repeat(4)}`;
const FAKE_SLACK_APP_TOKEN = `xapp-${'1-A0123456789-abcdef'}`;
const FAKE_SLACK_REFRESH_TOKEN = `xoxe-${'1-abcdefghij0123456789'}`;

let project;

function git(...args) {
  execFileSync('git', ['-c', 'user.name=test', '-c', 'user.email=test@example.com', ...args], { cwd: project });
}

function write(name, content) {
  fs.mkdirSync(path.dirname(path.join(project, name)), { recursive: true });
  fs.writeFileSync(path.join(project, name), content);
}

function runCheck(...args) {
  const result = spawnSync(process.execPath, [check, ...args], { cwd: project, encoding: 'utf8' });
  return { status: result.status, output: result.stdout };
}

function recordRun(label, script) {
  spawnSync(process.execPath, [run, label, '--', process.execPath, '-e', script], { cwd: project });
}

beforeEach(() => {
  project = fs.mkdtempSync(path.join(os.tmpdir(), 'check-test-'));
  git('init', '-q');
  write('src/app.js', 'function total(items) {\n  return items.length;\n}\n');
  write('src/legacy.js', 'function old() {\n  return 1;\n}\n');
  write('tests/app.test.js', "test('total', () => {\n  expect(total([1])).toBe(1);\n  expect(total([])).toBe(0);\n});\n");
  write('package.json', '{\n  "name": "sample"\n}\n');
  git('add', '.');
  git('commit', '-q', '-m', 'baseline');
});

afterEach(() => {
  fs.rmSync(project, { recursive: true });
});

test('a clean change passes', () => {
  write('src/app.js', 'function total(items) {\n  return items.filter(Boolean).length;\n}\n');
  const { status, output } = runCheck();
  assert.strictEqual(status, 0, output);
  assert.match(output, /dev-flow-check: PASS \(1 file\(s\), \+1 -1\)/);
});

test('no change passes', () => {
  assert.match(runCheck().output, /PASS \(no changes\)/);
  assert.match(runCheck('--staged').output, /PASS \(no staged changes\)/);
});

test('leftovers in added lines are reported with file and line', () => {
  write(
    'src/app.js',
    [
      'function total(items) {',
      '  console.log(items);',
      '  // TODO handle null',
      '  // const previous = items.size();',
      '  // eslint-disable-next-line no-unused-vars',
      '  try { items.sort(); } catch (error) {}',
      '  return items.length;',
      '}',
      '',
    ].join('\n'),
  );
  const { status, output } = runCheck();
  assert.strictEqual(status, 1);
  assert.match(output, /\[debug\] src\/app\.js:2: console\.log\(items\);/);
  assert.match(output, /\[placeholder\] src\/app\.js:3/);
  assert.match(output, /\[commented-code\] src\/app\.js:4/);
  assert.match(output, /\[suppression\] src\/app\.js:5/);
  assert.match(output, /\[error-handling\] src\/app\.js:6/);
  assert.match(output, /dev-flow-check: FAIL \(5 finding\(s\)/);
});

test('an error swallowed across two lines is reported', () => {
  write('src/sync.py', 'def sync():\n    try:\n        push()\n    except Exception:\n        pass\n');
  assert.match(runCheck().output, /\[error-handling\] src\/sync\.py:4: error caught and ignored/);
});

test('secrets are reported without printing them', () => {
  write('src/config.js', `const key = "${FAKE_AWS_KEY}";\nconst apiKey = "abcdef123456";\n`);
  write('.env', 'TOKEN=1\n');
  const { output } = runCheck();
  assert.match(output, /\[secret\] src\/config\.js:1: looks like a AWS access key/);
  assert.match(output, /\[secret\] src\/config\.js:2: possible hard-coded credential/);
  assert.match(output, /\[secret\] \.env: env file is part of the change/);
  assert.doesNotMatch(output, new RegExp(FAKE_AWS_KEY));
});

test('fine-grained GitHub tokens and newer Slack tokens are reported', () => {
  write(
    'src/config.js',
    `const a = "${FAKE_GITHUB_PAT}";\nconst b = "${FAKE_SLACK_APP_TOKEN}";\nconst c = "${FAKE_SLACK_REFRESH_TOKEN}";\n`,
  );
  const { output } = runCheck();
  assert.match(output, /\[secret\] src\/config\.js:1: looks like a GitHub token/);
  assert.match(output, /\[secret\] src\/config\.js:2: looks like a Slack token/);
  assert.match(output, /\[secret\] src\/config\.js:3: looks like a Slack token/);
});

test('weakened tests are reported', () => {
  write('tests/app.test.js', "test.skip('total', () => {\n  expect(total([1])).toBe(1);\n});\n");
  write('tests/extra.test.js', "test('extra', () => {\n  expect(1).toBe(1);\n});\n");
  const { output } = runCheck();
  assert.match(output, /\[skipped-test\] tests\/app\.test\.js:1/);
  assert.match(output, /\[tests\] tests\/app\.test\.js: 1 fewer assertion line\(s\) than before/);
  assert.doesNotMatch(output, /tests\/extra\.test\.js/);
});

test('a deleted test file is reported', () => {
  fs.rmSync(path.join(project, 'tests/app.test.js'));
  assert.match(runCheck().output, /\[tests\] tests\/app\.test\.js: existing test file deleted/);
});

test('adding cases to an existing test is not a finding', () => {
  fs.appendFileSync(path.join(project, 'tests/app.test.js'), "test('more', () => {\n  expect(total([1, 2])).toBe(2);\n});\n");
  assert.strictEqual(runCheck().status, 0);
});

test('manifest changes and whitespace-only changes are reported', () => {
  write('package.json', '{\n  "name": "sample",\n  "dependencies": { "left-pad": "1.3.0" }\n}\n');
  write('src/legacy.js', 'function old() {\n      return 1;\n}\n');
  const { output } = runCheck();
  assert.match(output, /\[dependency\] package\.json: manifest changed/);
  assert.match(output, /\[whitespace\] src\/legacy\.js: 2 changed line\(s\) differ only in whitespace/);
});

test('versions that can change on their own are reported', () => {
  write(
    'package.json',
    [
      '{',
      '  "name": "sample",',
      '  "homepage": "https://example.com",',
      '  "dependencies": {',
      '    "a": "latest",',
      '    "b": "*",',
      '    "c": "github:someone/c",',
      '    "d": "git+ssh://git@example.com/d.git",',
      '    "e": "^1.2.0"',
      '  }',
      '}',
      '',
    ].join('\n'),
  );
  write('composer.json', '{\n  "require": {\n    "php": "*",\n    "ext-json": "*",\n    "x/y": "dev-main"\n  }\n}\n');
  const { output } = runCheck();
  const lines = [...output.matchAll(/\[dependency\] (\S+):(\d+):/g)].map((match) => `${match[1]}:${match[2]}`);
  assert.deepStrictEqual(lines, ['package.json:5', 'package.json:6', 'package.json:7', 'package.json:8', 'composer.json:5']);
});

test('a lockfile that downloads from a new host is reported, known hosts are not', () => {
  const lock = (...urls) =>
    `${JSON.stringify({ packages: Object.fromEntries(urls.map((url, index) => [`p${index}`, { resolved: url }])) }, null, 2)}\n`;
  const known = ['https://registry.npmjs.org/a/-/a-1.0.0.tgz', 'https://npm.internal.example/b/-/b-1.0.0.tgz'];
  write('package-lock.json', lock(known[1]));
  git('add', '.');
  git('commit', '-q', '-m', 'lockfile');

  write('package-lock.json', lock(...known));
  assert.doesNotMatch(runCheck().output, /new host/);

  write('package-lock.json', lock(...known, 'git+ssh://git@evil.example/c.git'));
  write('yarn.lock', 'a@^1.0.0:\n  resolved "https://registry.yarnpkg.com/a/-/a-1.0.0.tgz#abc"\nb@1:\n  resolved "https://cdn.example/b.tgz"\n');
  write('pnpm-lock.yaml', 'packages:\n  c@1.0.0:\n    resolution: {integrity: sha512-x, tarball: https://tar.example/c.tgz}\n');
  const expected = ['package-lock.json: evil.example', 'pnpm-lock.yaml: tar.example', 'yarn.lock: cdn.example'];
  const reported = (output) =>
    [...output.matchAll(/\[dependency\] (\S+): packages now download from a new host, (\S+)/g)].map((match) => `${match[1]}: ${match[2]}`);
  assert.deepStrictEqual(reported(runCheck().output).sort(), expected);

  git('add', '.');
  assert.deepStrictEqual(reported(runCheck('--staged').output).sort(), expected);

  fs.rmSync(path.join(project, 'package-lock.json'));
  assert.strictEqual(runCheck().status, 1);
});

test('files outside the plan are reported, tests are exempt', () => {
  write('.dev-flow/task.md', '# task\nSize: full\n\n## Files\n- `src/app.js`\n- docs/\n\n## Log\n- src/ignored.js\n');
  write('.dev-flow/active', '.dev-flow/task.md\n');
  write('src/app.js', 'function total(items) {\n  return items.filter(Boolean).length;\n}\n');
  write('src/other.js', 'module.exports = 1;\n');
  write('docs/guide.md', 'Guide\n');
  write('tests/other.test.js', "test('other', () => {\n  expect(1).toBe(1);\n});\n");
  const { output } = runCheck();
  assert.match(output, /\[scope\] src\/other\.js: not in the plan's Files list/);
  assert.doesNotMatch(output, /\[scope\] (src\/app\.js|docs\/guide\.md|tests\/other\.test\.js)/);
});

test('an active task with no recorded test run is a finding', () => {
  write('.dev-flow/task.md', '# task\n\n## Log\n');
  write('.dev-flow/active', '.dev-flow/task.md\n');
  write('src/app.js', 'function total(items) {\n  return items.filter(Boolean).length;\n}\n');
  const { status, output } = runCheck();
  assert.strictEqual(status, 1);
  assert.match(output, /\[evidence\] tests: no run recorded/);
});

test('tests that passed on the current change clear the finding, until the code changes again', () => {
  write('.dev-flow/task.md', '# task\n\n## Log\n');
  write('.dev-flow/active', '.dev-flow/task.md\n');
  write('src/app.js', 'function total(items) {\n  return items.filter(Boolean).length;\n}\n');
  recordRun('tests', '');
  const passed = runCheck();
  assert.strictEqual(passed.status, 0, passed.output);
  assert.match(passed.output, /evidence: tests passed on the current change/);

  write('src/app.js', 'function total(items) {\n  return items.filter(Number).length;\n}\n');
  const stale = runCheck();
  assert.strictEqual(stale.status, 1);
  assert.match(stale.output, /\[evidence\] tests: the code has changed since the tests last passed/);
});

test('a failed test run is a finding, a failed lint run is shown', () => {
  write('.dev-flow/task.md', '# task\n\n## Log\n');
  write('.dev-flow/active', '.dev-flow/task.md\n');
  write('src/app.js', 'function total(items) {\n  return items.filter(Boolean).length;\n}\n');
  recordRun('tests', 'process.exit(1)');
  recordRun('lint', 'process.exit(2)');
  const { output } = runCheck();
  assert.match(output, /\[evidence\] tests: the last recorded run failed with exit 1/);
  assert.match(output, /evidence: lint failed with exit 2/);
});

test('without an active task there is no evidence check', () => {
  write('src/app.js', 'function total(items) {\n  return items.filter(Boolean).length;\n}\n');
  assert.doesNotMatch(runCheck().output, /evidence/);
});

test('a quick task that grows is reported', () => {
  write('.dev-flow/task.md', '# task\nSize: quick\n\n## Files\n- src/\n');
  write('src/a.js', 'module.exports = 1;\n');
  write('src/b.js', 'module.exports = 2;\n');
  write('src/c.js', 'module.exports = 3;\n');
  assert.match(runCheck('--plan', '.dev-flow/task.md').output, /\[size\] quick task changed 3 non-test files/);
});

test('--staged looks only at staged files', () => {
  write('src/app.js', 'function total(items) {\n  console.log(items);\n  return items.length;\n}\n');
  write('src/legacy.js', 'function old() {\n  return 2;\n}\n');
  git('add', 'src/legacy.js');
  const { status, output } = runCheck('--staged');
  assert.strictEqual(status, 0, output);
  assert.match(output, /PASS \(1 file\(s\)/);
});

test('works before the first commit and outside git', () => {
  const fresh = fs.mkdtempSync(path.join(os.tmpdir(), 'check-fresh-'));
  const outside = spawnSync(process.execPath, [check], { cwd: fresh, encoding: 'utf8' });
  assert.strictEqual(outside.status, 2);
  assert.match(outside.stdout, /SKIPPED \(not a git repository\)/);

  execFileSync('git', ['init', '-q'], { cwd: fresh });
  fs.writeFileSync(path.join(fresh, 'app.js'), 'debugger;\n');
  const first = spawnSync(process.execPath, [check], { cwd: fresh, encoding: 'utf8' });
  assert.match(first.stdout, /\[debug\] app\.js:1/);
  fs.rmSync(fresh, { recursive: true });
});

test('in a Shopify app an unknown s- tag and the unversioned Polaris script are reported', () => {
  write('shopify.app.toml', 'name = "sample"\n');
  write(
    'app/routes/app.settings.tsx',
    [
      'export default function Settings() {',
      '  return (',
      '    <s-page heading="Settings">',
      '      <s-card>',
      '        <s-text-field label="Store name" name="storeName" />',
      '      </s-card>',
      '    </s-page>',
      '  );',
      '}',
      '',
    ].join('\n'),
  );
  write('app/root.html', '<script src="https://cdn.shopify.com/shopifycloud/polaris.js"></script>\n');
  const { status, output } = runCheck();
  assert.strictEqual(status, 1);
  assert.match(output, /\[shopify\] app\/routes\/app\.settings\.tsx:4: <s-card> is not a known Polaris web component/);
  assert.match(output, /\[shopify\] app\/root\.html:1: unversioned polaris\.js/);
  assert.strictEqual(output.match(/\[shopify\]/g).length, 2, output);
});

test('known tags, the versioned script and a comparison that looks like a tag pass in a Shopify app', () => {
  write('shopify.app.dev.toml', 'name = "sample"\n');
  write(
    'extensions/note/src/Block.jsx',
    [
      'export const fits = (i, s, offset) => i <s-offset;',
      'export const Block = () => (',
      '  <s-admin-block heading="Note">',
      '    <s-stack gap="base">',
      '      <s-text>Saved</s-text>',
      '    </s-stack>',
      '  </s-admin-block>',
      ');',
      '',
    ].join('\n'),
  );
  write('app/root.html', '<script src="https://cdn.shopify.com/shopifycloud/polaris-2.js"></script>\n');
  assert.doesNotMatch(runCheck().output, /\[shopify\]/);
});

test('outside a Shopify app an s- tag is not checked', () => {
  write('src/widget.html', '<s-card>Another library</s-card>\n');
  assert.doesNotMatch(runCheck().output, /\[shopify\]/);
});
