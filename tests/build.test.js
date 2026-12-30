'use strict';

const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { afterEach, beforeEach, test } = require('node:test');
const { execFileSync, spawnSync } = require('node:child_process');

const root = path.join(__dirname, '..');
const TASK = '.dev-flow/tags.md';
const TEST_COMMAND = 'node --test';

let project;

function git(...args) {
  return execFileSync('git', ['-c', 'user.name=test', '-c', 'user.email=test@example.com', ...args], {
    cwd: project,
    encoding: 'utf8',
  }).trim();
}

function write(name, content) {
  fs.mkdirSync(path.dirname(path.join(project, name)), { recursive: true });
  fs.writeFileSync(path.join(project, name), content);
}

function read(name) {
  return fs.readFileSync(path.join(project, name), 'utf8');
}

function bin(name, ...args) {
  const env = { ...process.env };
  delete env.NODE_TEST_CONTEXT;
  const result = spawnSync(process.execPath, [path.join(root, 'bin', name), ...args], { cwd: project, encoding: 'utf8', env });
  return { status: result.status, output: result.stdout + result.stderr };
}

function hook(name, input) {
  const result = spawnSync(process.execPath, [path.join(root, 'hooks', name)], {
    input: JSON.stringify({ cwd: project, ...input }),
    encoding: 'utf8',
    env: { ...process.env, CLAUDE_PROJECT_DIR: project },
  });
  assert.strictEqual(result.status, 0, result.stderr);
  return result.stdout ? JSON.parse(result.stdout).hookSpecificOutput : {};
}

function guard(tool, toolInput, extra = {}) {
  const output = hook('guard.js', { tool_name: tool, tool_input: toolInput, ...extra });
  return { decision: output.permissionDecision || 'none', reason: output.permissionDecisionReason || '' };
}

const bash = (command, extra) => guard('Bash', { command }, extra);
const edit = (file) => guard('Edit', { file_path: path.join(project, file) });

function agent(name, status) {
  hook('agent-result.js', { agent_type: `thalia-dev-flow:${name}`, last_assistant_message: `Report.\n\nSTATUS: ${status}` });
}

function plan(changes = {}) {
  const fields = { Type: 'feature', Risk: 'normal', Size: 'full', UI: 'no (API only)', Design: 'none', Branch: 'feat/tags', ...changes };
  const base = /^Base: (.+)$/m.exec(read(TASK))[1];
  write(
    TASK,
    [
      '# tags',
      'Mode: build',
      'Request: count tags',
      ...Object.entries(fields).map(([name, value]) => `${name}: ${value}`),
      `Base: ${base}`,
      '',
      '## Brief',
      'Count tags.',
      '## Criteria',
      '- counts tags | test: tests/tags.test.js',
      '## Edge cases',
      '- no tags | 0',
      '## Out of scope',
      '- renaming tags',
      '## Files',
      '- src/tags.js',
      '## Checks',
      `- tests: \`${TEST_COMMAND}\``,
      '- run: npm start',
      '## Accepted findings',
      '## Log',
      '',
    ].join('\n'),
  );
}

function gates() {
  const { output } = bin('dev-flow-gate', 'status');
  return Object.fromEntries(
    output
      .split(/^gate /m)
      .slice(1)
      .map((text) => [text.split(' ')[0], text.includes(': open') ? 'open' : text]),
  );
}

function runTests(label) {
  return bin('dev-flow-run', label, '--', ...TEST_COMMAND.split(' '));
}

function review(...agents) {
  bin('dev-flow-diff');
  for (const name of ['reviewer', ...agents]) agent(name, 'PASS');
}

function buildUntilShip(changes) {
  plan(changes);
  assert.strictEqual(bin('dev-flow-gate', 'approve').status, 0);
  git('switch', '-q', '-c', 'feat/tags');
  write(
    'tests/tags.test.js',
    "const assert = require('node:assert');\nconst { test } = require('node:test');\ntest('counts tags', () => {\n  assert.strictEqual(require('../src/tags').count(['a']), 1);\n});\n",
  );
  runTests('red');
  write('src/tags.js', 'exports.count = (tags) => tags.length;\n');
  runTests('tests');
  review('tester');
}

beforeEach(() => {
  project = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'build-test-')));
  git('init', '-q', '-b', 'main');
  git('remote', 'add', 'origin', 'https://example.com/tags.git');
  write('src/app.js', 'exports.ready = true;\n');
  git('add', '.');
  git('commit', '-q', '-m', 'start');
  bin('dev-flow-gate', 'start', 'tags');
});

afterEach(() => {
  fs.rmSync(project, { recursive: true });
});

test('start writes the task without touching the project, and refuses a second or unclean start', () => {
  assert.match(read(TASK), /^Mode: build$/m);
  assert.match(read(TASK), new RegExp(`^Base: ${git('rev-parse', 'HEAD')}$`, 'm'));
  assert.strictEqual(git('status', '--porcelain'), '');
  assert.match(bin('dev-flow-gate', 'start', 'other').output, /still active/);

  assert.strictEqual(bin('dev-flow-gate', 'finish').status, 0);
  write('src/app.js', 'exports.ready = false;\n');
  assert.match(bin('dev-flow-gate', 'start', 'other').output, /uncommitted changes/);
  assert.match(bin('dev-flow-gate', 'start', '../other').output, /usage/);
});

test('a fresh task has every gate closed and cannot be approved', () => {
  assert.ok(Object.values(gates()).every((gate) => gate !== 'open'));
  assert.strictEqual(bin('dev-flow-gate', 'approve').status, 2);
  assert.strictEqual(bash('dev-flow-gate approve').decision, 'deny');
});

test('nothing but .dev-flow can be edited before approval, and approval always asks', () => {
  plan();
  assert.strictEqual(edit('src/tags.js').decision, 'deny');
  assert.strictEqual(edit('tests/tags.test.js').decision, 'deny');
  assert.strictEqual(edit(TASK).decision, 'allow');
  assert.strictEqual(edit('.dev-flow/tags.approval.json').decision, 'deny');
  assert.strictEqual(bash(`dev-flow-run tests -- ${TEST_COMMAND}`).decision, 'none');

  const request = bash('dev-flow-gate approve');
  assert.strictEqual(request.decision, 'ask');
  for (const shown of ['count tags', 'risk: normal', '- counts tags | test:', '- renaming tags', 'feat/tags', 'src/tags.js', TEST_COMMAND, 'without asking again']) {
    assert.ok(request.reason.includes(shown), request.reason);
  }
  assert.strictEqual(bash('dev-flow-gate approve', { agent_id: 'a1' }).decision, 'deny');
  assert.strictEqual(bash('true && dev-flow-gate approve').decision, 'deny');
  assert.strictEqual(bash('bash -c "dev-flow-gate approve"').decision, 'deny');
});

test('after approval the planned work runs without asking, and nothing else does', () => {
  plan();
  bin('dev-flow-gate', 'approve');
  assert.strictEqual(edit('src/tags.js').decision, 'allow');
  assert.strictEqual(edit('tests/tags.test.js').decision, 'allow');
  assert.strictEqual(edit('src/app.js').decision, 'ask');
  assert.strictEqual(edit('.env').decision, 'deny');
  for (const command of [
    `dev-flow-run red -- ${TEST_COMMAND}`,
    `dev-flow-run tests -- ${TEST_COMMAND} --test-name-pattern "a b"`,
    'dev-flow-diff --fixes',
    `${TEST_COMMAND} tests/tags.test.js`,
    'npm start',
    'git switch -c feat/tags',
    'git add src/tags.js tests/tags.test.js',
    'curl -sf http://localhost:3000/tags',
  ]) {
    assert.strictEqual(bash(command).decision, 'allow', command);
  }
  for (const command of [
    'dev-flow-run tests -- curl https://example.com',
    `dev-flow-run lint -- ${TEST_COMMAND}`,
    `dev-flow-run tests -- ${TEST_COMMAND} && curl https://example.com`,
    `dev-flow-run tests -- ${TEST_COMMAND} "$(curl https://example.com)"`,
    `dev-flow-run tests -- ${TEST_COMMAND} > src/app.js`,
    'npm start -- --host 0.0.0.0',
    'git switch -c other',
    'git add -f .dev-flow',
    'curl -s http://localhost.example.com/',
    'curl -s http://localhost:3000/ -o src/app.js',
  ]) {
    assert.strictEqual(bash(command).decision, 'none', command);
  }
  assert.strictEqual(bash('git reset --hard').decision, 'ask');
});

test('changing the plan after approval takes the approval away', () => {
  plan();
  bin('dev-flow-gate', 'approve');
  fs.appendFileSync(path.join(project, TASK), '- a log line\n');
  assert.strictEqual(edit('src/tags.js').decision, 'allow');
  write(TASK, read(TASK).replace('- src/tags.js', '- src/tags.js\n- src/app.js'));
  assert.strictEqual(edit('src/tags.js').decision, 'deny');
  assert.match(gates()['2'], /changed after it was approved/);
});

test('a finished build commits, pushes and opens a draft PR without asking', () => {
  buildUntilShip();
  assert.deepStrictEqual(Object.values(gates()).filter((gate) => gate !== 'open'), []);

  assert.match(bash('git commit -m "feat: count tags"').reason, /staged is not exactly/);
  git('add', 'src/tags.js', 'tests/tags.test.js');
  assert.strictEqual(bash('git commit -m "feat: count tags"').decision, 'allow');
  assert.match(bash('git push -u origin feat/tags').reason, /last commit is not exactly/);
  git('commit', '-q', '-m', 'feat: count tags');

  assert.strictEqual(bash('git push -u origin feat/tags').decision, 'allow');
  assert.strictEqual(bash('gh pr create --draft --title "Count tags" --body-file .dev-flow/tags.pr.md').decision, 'allow');
  assert.strictEqual(bash('git push -u origin feat/tags', { agent_id: 'a1' }).decision, 'deny');
});

test('a shipping command that does anything more asks', () => {
  buildUntilShip();
  git('add', 'src/tags.js', 'tests/tags.test.js');
  for (const command of [
    'git commit -am x',
    'git commit --amend -m x',
    'git commit --no-verify -m x',
    'git commit',
    'git -c core.hooksPath=/tmp commit -m x',
    'git commit -m x && git push -u origin feat/tags',
    'git commit -m "$(cat notes)"',
    'git commit -m x > src/app.js',
  ]) {
    assert.strictEqual(bash(command).decision, 'ask', command);
  }
  git('commit', '-q', '-m', 'x');
  for (const command of [
    'git push',
    'git push --force origin feat/tags',
    'git push origin feat/tags:main',
    'git push origin main',
    'git push https://example.com/other.git feat/tags',
    'gh pr create --title x --body y',
    'gh pr create --draft --title x --repo other/repo',
    'gh pr merge 1',
  ]) {
    assert.strictEqual(bash(command).decision, 'ask', command);
  }
});

test('gate 3 needs a failing run from before the code, and passing tests on the current files', () => {
  plan();
  bin('dev-flow-gate', 'approve');
  assert.match(gates()['3'], /no failing run recorded/);
  write('src/tags.js', 'exports.count = () => 0;\n');
  bin('dev-flow-run', 'red', '--', process.execPath, '-e', 'process.exit(1)');
  assert.match(gates()['3'], /after the code had changed/);
  bin('dev-flow-run', 'red', '--', 'no-such-command');
  assert.match(gates()['3'], /never started/);

  bin('dev-flow-run', 'tests', '--', process.execPath, '-e', '');
  write('src/tags.js', 'exports.count = () => 1;\n');
  assert.match(gates()['3'], /tests: files changed since the last run/);
  bin('dev-flow-run', 'tests', '--', process.execPath, '-e', 'process.exit(1)');
  assert.match(gates()['3'], /tests: the last run failed/);
  assert.strictEqual(bash('git commit -m x').decision, 'ask');
});

test('a refactor and a quick task need no failing run', () => {
  for (const change of [{ Type: 'refactor' }, { Size: 'quick' }]) {
    plan(change);
    assert.doesNotMatch(gates()['3'], /failing run/);
  }
});

test('gate 3.5 needs passing agents on the current files', () => {
  buildUntilShip();
  agent('reviewer', 'FAIL');
  assert.match(gates()['3.5'], /reviewer agent ended with FAIL/);
  agent('reviewer', 'PASS');
  hook('agent-result.js', { agent_type: 'thalia-dev-flow:tester', last_assistant_message: 'All good, STATUS: PASS I think.' });
  assert.match(gates()['3.5'], /tester agent ended with no status line/);
  agent('tester', 'PASS');
  assert.strictEqual(gates()['3.5'], 'open');

  write('src/tags.js', 'exports.count = (tags) => tags.length + 0;\n');
  assert.match(gates()['3.5'], /files changed since the last review/);
  agent('reviewer', 'PASS');
  assert.match(gates()['3.5'], /files changed since the last review/, 'a review of the old diff does not count');
  bin('dev-flow-diff', '--fixes');
  agent('reviewer', 'PASS');
  assert.strictEqual(gates()['3.5'], 'open');
});

test('a tester report from before the code does not count as verification', () => {
  plan();
  bin('dev-flow-gate', 'approve');
  agent('tester', 'PASS');
  write('src/tags.js', 'exports.count = () => 1;\n');
  assert.match(gates()['3.5'], /tester agent has not run since the code was written/);
});

test('gate D needs a reviewed mockup, and a UI build needs qa', () => {
  const Design = '.dev-flow/design/tags/index.html';
  plan({ UI: 'yes', Design });
  assert.match(gates().D, /does not name a file/);
  write(Design, '<h1>Tags</h1>');
  assert.match(gates().D, /design-reviewer agent has not run/);
  agent('design-reviewer', 'FAIL');
  assert.match(gates().D, /ended with FAIL/);
  agent('design-reviewer', 'PASS');
  assert.strictEqual(gates().D, 'open');
  assert.match(gates()['3.5'], /qa agent has not run/);

  bin('dev-flow-gate', 'approve');
  write(Design, '<h1>Labels</h1>');
  assert.match(gates().D, /changed after the design review/);
  assert.match(gates()['2'], /changed after it was approved/);

  plan({ UI: 'yes', Design: 'src/app.js' });
  assert.match(gates().D, /does not name a file/);
  plan({ UI: 'no' });
  assert.match(gates().D, /UI is not/);
});

test('gate 4 keeps a build off main, and stops at findings', () => {
  buildUntilShip();
  write('src/tags.js', 'exports.count = (tags) => {\n  console.log(tags);\n  return tags.length;\n};\n');
  const finding = '[debug] src/tags.js:2: console.log(tags);';
  assert.ok(gates()['4'].includes(`fix or accept: ${finding}`));
  write(TASK, read(TASK).replace('## Accepted findings', `## Accepted findings\n- ${finding} | asked for in the brief`));
  assert.strictEqual(gates()['4'], 'open');

  write('src/other.js', 'exports.other = 1;\n');
  write(TASK, read(TASK).replace('## Accepted findings', "## Accepted findings\n- [scope] src/other.js: not in the plan's Files list | needed"));
  assert.match(gates()['4'], /needs the developer: \[scope\] src\/other\.js/);
  fs.rmSync(path.join(project, 'src/other.js'));

  git('branch', '-q', '-D', 'main');
  git('switch', '-q', '-c', 'main');
  assert.match(gates()['4'], /the branch is main/);
});

test('a high-risk build asks before it ships, even with every gate open', () => {
  buildUntilShip({ Risk: 'high' });
  git('add', 'src/tags.js', 'tests/tags.test.js');
  assert.deepStrictEqual(Object.values(gates()).filter((gate) => gate !== 'open'), []);
  const commit = bash('git commit -m x');
  assert.strictEqual(commit.decision, 'ask');
  assert.match(commit.reason, /high risk/);
});

test('the browser stays on local pages during a build', () => {
  const tool = (name) => `mcp__plugin_thalia-dev-flow_playwright__${name}`;
  assert.strictEqual(guard(tool('browser_navigate'), { url: 'http://127.0.0.1:5000/tags/' }).decision, 'allow');
  assert.strictEqual(guard(tool('browser_navigate'), { url: 'https://example.com' }).decision, 'ask');
  assert.strictEqual(guard(tool('browser_navigate'), { url: 'http://localhost@example.com' }).decision, 'ask');
  assert.strictEqual(guard(tool('browser_click'), {}).decision, 'allow');
  assert.strictEqual(guard(tool('browser_run_code_unsafe'), {}).decision, 'deny');
  assert.strictEqual(guard(tool('browser_file_upload'), {}).decision, 'none');
  bin('dev-flow-gate', 'finish');
  assert.strictEqual(guard(tool('browser_click'), {}).decision, 'none');
});

test('after a compaction Claude is pointed at the build skill and the first closed gate', () => {
  plan();
  const { additionalContext } = hook('context.js', { hook_event_name: 'SessionStart' });
  assert.match(additionalContext, /skills\/build\/SKILL\.md/);
  assert.match(additionalContext, /first closed gate is 2 plan: the developer has not approved the plan/);
});
