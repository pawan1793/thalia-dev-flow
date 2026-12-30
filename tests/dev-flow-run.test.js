'use strict';

const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { afterEach, beforeEach, test } = require('node:test');
const { execFileSync, spawnSync } = require('node:child_process');

const run = path.join(__dirname, '..', 'bin', 'dev-flow-run');
const node = process.execPath;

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

function runRun(...args) {
  const result = spawnSync(node, [run, ...args], { cwd: project, encoding: 'utf8' });
  return { status: result.status, output: result.stdout, error: result.stderr };
}

function startTask() {
  write('.dev-flow/task.md', '# task\n\n## Log\n');
  write('.dev-flow/active', '.dev-flow/task.md\n');
}

beforeEach(() => {
  project = fs.mkdtempSync(path.join(os.tmpdir(), 'run-test-'));
  git('init', '-q');
  write('.gitignore', '.dev-flow/\n');
  write('src/app.js', 'module.exports = 1;\n');
  git('add', '.');
  git('commit', '-q', '-m', 'baseline');
});

afterEach(() => {
  fs.rmSync(project, { recursive: true });
});

test('a passing run is recorded with its command, exit status and tree', () => {
  startTask();
  write('src/app.js', 'module.exports = 2;\n');
  const { status, output } = runRun('tests', '--', node, '-e', 'console.log("3 passed")');
  assert.strictEqual(status, 0);
  assert.match(output, /3 passed/);

  const { tests } = JSON.parse(read('.dev-flow/task.evidence.json'));
  assert.strictEqual(tests.exit, 0);
  assert.match(tests.command, /-e "console\.log\(\\"3 passed\\"\)"$/);
  assert.strictEqual(git('show', `${tests.tree}:src/app.js`), 'module.exports = 2;\n');
  assert.strictEqual(read('.dev-flow/task.tests.log'), '3 passed\n');
  assert.match(read('.dev-flow/task.md'), /## Log\n- \S+ tests: `.+` exit 0 \(log: task\.tests\.log\)\n$/);
});

test('a failing run keeps its exit status and its error output', () => {
  startTask();
  const { status, output } = runRun('tests', '--', node, '-e', 'console.error("1 failed"); process.exit(3)');
  assert.strictEqual(status, 3);
  assert.match(output, /1 failed/);
  assert.strictEqual(JSON.parse(read('.dev-flow/task.evidence.json')).tests.exit, 3);
});

test('each label keeps its own record, and a rerun replaces it', () => {
  startTask();
  runRun('lint', '--', node, '-e', 'process.exit(1)');
  runRun('tests', '--', node, '-e', '');
  runRun('lint', '--', node, '-e', '');
  const evidence = JSON.parse(read('.dev-flow/task.evidence.json'));
  assert.strictEqual(evidence.lint.exit, 0);
  assert.strictEqual(evidence.tests.exit, 0);
});

test('only the end of a long output is printed, and the log keeps all of it', () => {
  startTask();
  const { output } = runRun('tests', '--', node, '-e', 'for (let i = 1; i <= 50; i++) console.log("line " + i)');
  assert.doesNotMatch(output, /^line 30$/m);
  assert.match(output, /^line 31$/m);
  assert.match(output, /^line 50$/m);
  assert.match(read('.dev-flow/task.tests.log'), /^line 1$/m);
});

test('a command that cannot start is recorded as exit 127', () => {
  startTask();
  assert.strictEqual(runRun('tests', '--', 'no-such-command-for-dev-flow').status, 127);
  assert.strictEqual(JSON.parse(read('.dev-flow/task.evidence.json')).tests.exit, 127);
});

test('without an active task the command still runs and nothing is written', () => {
  const { status, output } = runRun('tests', '--', node, '-e', 'console.log("ran"); process.exit(4)');
  assert.strictEqual(status, 4);
  assert.match(output, /ran/);
  assert.match(output, /nothing was recorded/);
  assert.strictEqual(fs.existsSync(path.join(project, '.dev-flow')), false);
});

test('an unknown label or a missing separator is a usage error', () => {
  startTask();
  assert.strictEqual(runRun('deploy', '--', node, '-e', '').status, 2);
  assert.strictEqual(runRun('tests', node, '-e', '').status, 2);
  assert.strictEqual(runRun('tests', '--').status, 2);
  assert.strictEqual(fs.existsSync(path.join(project, '.dev-flow', 'task.evidence.json')), false);
});
