'use strict';

const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { afterEach, beforeEach, test } = require('node:test');
const { execFileSync, spawnSync } = require('node:child_process');

const diff = path.join(__dirname, '..', 'bin', 'dev-flow-diff');

let project;

function git(...args) {
  return execFileSync('git', ['-c', 'user.name=test', '-c', 'user.email=test@example.com', ...args], {
    cwd: project,
    encoding: 'utf8',
  });
}

function write(name, content) {
  fs.mkdirSync(path.dirname(path.join(project, name)), { recursive: true });
  fs.writeFileSync(path.join(project, name), content);
}

function read(name) {
  return fs.readFileSync(path.join(project, name), 'utf8');
}

function runDiff(...args) {
  const result = spawnSync(process.execPath, [diff, ...args], { cwd: project, encoding: 'utf8' });
  return { status: result.status, output: result.stdout, error: result.stderr };
}

beforeEach(() => {
  project = fs.mkdtempSync(path.join(os.tmpdir(), 'diff-test-'));
  git('init', '-q');
  write('.gitignore', '.dev-flow/\n');
  write('src/app.js', 'function total(items) {\n  return items.length;\n}\n');
  write('package-lock.json', '{ "lockfileVersion": 3 }\n');
  git('add', '.');
  git('commit', '-q', '-m', 'baseline');
  write('.dev-flow/task.md', `# task\nBase: ${git('rev-parse', 'HEAD').trim()}\n\n## Log\n`);
  write('.dev-flow/active', '.dev-flow/task.md\n');
});

afterEach(() => {
  fs.rmSync(project, { recursive: true });
});

test('the package holds edits and the content of new untracked files', () => {
  write('src/app.js', 'function total(items) {\n  return items.filter(Boolean).length;\n}\n');
  write('src/new.js', 'module.exports = "brand new";\n');
  const { status, output } = runDiff();
  assert.strictEqual(status, 0);
  assert.match(output, /^wrote \.dev-flow\/task\.diff: 2 file\(s\), \d+ bytes/);
  const body = read('.dev-flow/task.diff');
  assert.match(body, /\+  return items\.filter\(Boolean\)\.length;/);
  assert.match(body, /\+module\.exports = "brand new";/);
  assert.match(body, /## New files\n- src\/new\.js\n/);
});

test('a lockfile is listed but its lines are left out', () => {
  write('src/app.js', 'function total() {\n  return 0;\n}\n');
  write('package-lock.json', '{ "lockfileVersion": 4 }\n');
  runDiff();
  const body = read('.dev-flow/task.diff');
  assert.match(body, /left out of the diff below[^\n]*\n- package-lock\.json\n/);
  assert.doesNotMatch(body, /lockfileVersion/);
});

test('--fixes holds only what changed since the last package', () => {
  write('src/app.js', 'function total(items) {\n  return items.filter(Boolean).length;\n}\n');
  runDiff();
  write('src/fix.js', 'module.exports = "the fix";\n');
  const { status, output } = runDiff('--fixes');
  assert.strictEqual(status, 0);
  assert.match(output, /^wrote \.dev-flow\/task\.fixes\.diff: 1 file\(s\)/);
  const body = read('.dev-flow/task.fixes.diff');
  assert.match(body, /\+module\.exports = "the fix";/);
  assert.doesNotMatch(body, /filter\(Boolean\)/);
});

test('a second --fixes starts from the first one', () => {
  write('src/app.js', 'function total() {\n  return 0;\n}\n');
  runDiff();
  write('src/one.js', 'module.exports = 1;\n');
  runDiff('--fixes');
  write('src/two.js', 'module.exports = 2;\n');
  runDiff('--fixes');
  const body = read('.dev-flow/task.fixes.diff');
  assert.match(body, /src\/two\.js/);
  assert.doesNotMatch(body, /src\/one\.js/);
});

test('a file name with glob characters is diffed literally', () => {
  write('src/[id].js', 'module.exports = "dynamic route";\n');
  write('src/i.js', 'module.exports = "other";\n');
  runDiff();
  const body = read('.dev-flow/task.diff');
  assert.match(body, /\+module\.exports = "dynamic route";/);
  assert.match(body, /\+module\.exports = "other";/);
});

test('--base overrides the recorded base', () => {
  write('src/app.js', 'function total() {\n  return 0;\n}\n');
  git('commit', '-q', '-am', 'second');
  write('src/later.js', 'module.exports = 1;\n');
  runDiff('--base', git('rev-parse', 'HEAD').trim());
  const body = read('.dev-flow/task.diff');
  assert.match(body, /src\/later\.js/);
  assert.doesNotMatch(body, /return 0;/);
});

test('refuses without an active task, a usable base or an earlier package', () => {
  assert.strictEqual(runDiff('--fixes').status, 2);

  write('.dev-flow/task.md', '# task\nBase: 0000000000000000000000000000000000000000\n');
  const badBase = runDiff();
  assert.strictEqual(badBase.status, 2);
  assert.match(badBase.error, /is not a commit/);

  fs.rmSync(path.join(project, '.dev-flow', 'active'));
  const noTask = runDiff();
  assert.strictEqual(noTask.status, 2);
  assert.match(noTask.error, /no active dev-flow task/);
});

test('an empty change exits 3 and writes no package', () => {
  const { status, error } = runDiff();
  assert.strictEqual(status, 3);
  assert.match(error, /nothing has changed/);
  assert.strictEqual(fs.existsSync(path.join(project, '.dev-flow', 'task.diff')), false);
});
