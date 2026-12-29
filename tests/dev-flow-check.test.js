'use strict';

const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { afterEach, beforeEach, test } = require('node:test');
const { execFileSync, spawnSync } = require('node:child_process');

const check = path.join(__dirname, '..', 'bin', 'dev-flow-check');
const FAKE_AWS_KEY = `AKIA${'ABCDEFGHIJKLMNOP'}`;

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

test('files outside the plan are reported, tests are exempt', () => {
  write('.dev-flow/task.md', '# task\nSize: full\n\n## Files\n- `src/app.js`\n- docs/\n\n## Log\n- src/ignored.js\n');
  write('.dev-flow/active', '.dev-flow/task.md\n');
  write('src/app.js', 'function total(items) {\n  return items.filter(Boolean).length;\n}\n');
  write('src/other.js', 'module.exports = 1;\n');
  write('docs/guide.md', 'Guide\n');
  write('tests/other.test.js', "test('other', () => {\n  expect(1).toBe(1);\n});\n");
  const { output } = runCheck();
  assert.match(output, /\[scope\] src\/other\.js: not in the plan's Files list/);
  assert.match(output, /FAIL \(1 finding\(s\)/);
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
