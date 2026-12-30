'use strict';

const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { afterEach, beforeEach, test } = require('node:test');
const { execFileSync } = require('node:child_process');

const { snapshotTree } = require('../lib/snapshot');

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

beforeEach(() => {
  project = fs.mkdtempSync(path.join(os.tmpdir(), 'snapshot-test-'));
  git('init', '-q');
  write('src/app.js', 'module.exports = 1;\n');
  git('add', '.');
  git('commit', '-q', '-m', 'baseline');
});

afterEach(() => {
  fs.rmSync(project, { recursive: true });
});

test('an unchanged working tree gives the same snapshot as HEAD', () => {
  assert.strictEqual(snapshotTree(project), git('rev-parse', 'HEAD^{tree}').trim());
});

test('edits and untracked files are part of the snapshot', () => {
  write('src/app.js', 'module.exports = 2;\n');
  write('src/new.js', 'module.exports = 3;\n');
  const tree = snapshotTree(project);
  assert.strictEqual(git('show', `${tree}:src/app.js`), 'module.exports = 2;\n');
  assert.strictEqual(git('show', `${tree}:src/new.js`), 'module.exports = 3;\n');
});

test('a same-size edit made in the same second as the commit is still seen a second later', () => {
  write('src/app.js', 'module.exports = 7;\n');
  git('commit', '-q', '-am', 'second');
  write('src/app.js', 'module.exports = 8;\n');
  const editedIn = Math.floor(Date.now() / 1000);
  while (Math.floor(Date.now() / 1000) === editedIn) {
    Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 50);
  }
  assert.strictEqual(git('show', `${snapshotTree(project)}:src/app.js`), 'module.exports = 8;\n');
});

test('the real index is left alone', () => {
  write('src/app.js', 'module.exports = 2;\n');
  write('src/new.js', 'module.exports = 3;\n');
  snapshotTree(project);
  assert.strictEqual(git('status', '--porcelain'), ' M src/app.js\n?? src/new.js\n');
});

test('files under .dev-flow and ignored files are left out', () => {
  write('.gitignore', 'build/\n');
  const before = snapshotTree(project);
  write('.dev-flow/task.md', '# task\n');
  write('build/out.js', 'built\n');
  assert.strictEqual(snapshotTree(project), before);
});

test('works when .dev-flow is itself ignored', () => {
  write('.gitignore', '.dev-flow/\n');
  write('.dev-flow/task.md', '# task\n');
  const tree = snapshotTree(project);
  assert.strictEqual(git('ls-tree', '-r', '--name-only', tree), '.gitignore\nsrc/app.js\n');
});

test('works before the first commit', () => {
  const fresh = fs.mkdtempSync(path.join(os.tmpdir(), 'snapshot-fresh-'));
  execFileSync('git', ['init', '-q'], { cwd: fresh });
  fs.writeFileSync(path.join(fresh, 'app.js'), 'first\n');
  const tree = snapshotTree(fresh);
  assert.strictEqual(execFileSync('git', ['show', `${tree}:app.js`], { cwd: fresh, encoding: 'utf8' }), 'first\n');
  fs.rmSync(fresh, { recursive: true });
});
