'use strict';

const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { test } = require('node:test');
const { execFileSync, spawnSync } = require('node:child_process');

const guard = path.join(__dirname, '..', 'hooks', 'guard.js');

function runGuard(input, projectDir = '/project') {
  const result = spawnSync(process.execPath, [guard], {
    input: JSON.stringify({ cwd: projectDir, ...input }),
    encoding: 'utf8',
    env: { ...process.env, CLAUDE_PROJECT_DIR: projectDir },
  });
  assert.strictEqual(result.status, 0, result.stderr);
  return result.stdout ? JSON.parse(result.stdout).hookSpecificOutput : { permissionDecision: 'none' };
}

function bash(command) {
  return runGuard({ tool_name: 'Bash', tool_input: { command } }).permissionDecision;
}

function fileTool(tool, filePath, agentType) {
  return runGuard({ tool_name: tool, tool_input: { file_path: filePath }, agent_type: agentType }).permissionDecision;
}

test('commit and push ask for confirmation', () => {
  assert.strictEqual(bash('git commit -m "add login"'), 'ask');
  assert.strictEqual(bash('git push origin main'), 'ask');
  assert.strictEqual(bash('cd api && git -C . commit -m x'), 'ask');
  assert.strictEqual(bash('npm test && git push'), 'ask');
});

test('other git commands pass through', () => {
  assert.strictEqual(bash('git status'), 'none');
  assert.strictEqual(bash('git log --grep commit'), 'none');
  assert.strictEqual(bash('git stash push'), 'none');
  assert.strictEqual(bash('git diff HEAD'), 'none');
});

test('commands naming env files are denied', () => {
  assert.strictEqual(bash('cat .env'), 'deny');
  assert.strictEqual(bash('grep KEY config/.env.local'), 'deny');
  assert.strictEqual(bash('cp .env.example .env'), 'deny');
  assert.strictEqual(bash('cat .env*'), 'deny');
});

test('env examples and unrelated text pass through', () => {
  assert.strictEqual(bash('cat .env.example'), 'none');
  assert.strictEqual(bash('node -e "console.log(process.env.HOME)"'), 'none');
  assert.strictEqual(bash('ls .environment'), 'none');
});

test('file tools cannot touch env files', () => {
  assert.strictEqual(fileTool('Read', '/project/.env'), 'deny');
  assert.strictEqual(fileTool('Edit', '/project/api/.env.production'), 'deny');
  assert.strictEqual(fileTool('Write', '.env.local'), 'deny');
  assert.strictEqual(fileTool('Read', '/project/.env.example'), 'none');
  assert.strictEqual(runGuard({ tool_name: 'Grep', tool_input: { pattern: 'x', path: '/project/.env' } }).permissionDecision, 'deny');
  assert.strictEqual(runGuard({ tool_name: 'Grep', tool_input: { pattern: 'x' } }).permissionDecision, 'none');
});

test('tester agent edits test files only', () => {
  const tester = 'thalia-dev-flow:tester';
  assert.strictEqual(fileTool('Edit', '/project/src/app.js', tester), 'deny');
  assert.strictEqual(fileTool('Write', 'app/Models/User.php', tester), 'deny');
  assert.strictEqual(fileTool('Write', '/project/tests/app.test.ts', tester), 'none');
  assert.strictEqual(fileTool('Edit', 'src/components/Button.spec.tsx', tester), 'none');
  assert.strictEqual(fileTool('Write', 'tests/Feature/LoginTest.php', tester), 'none');
  assert.strictEqual(fileTool('Write', 'ios/AppTests/LoginTests.swift', tester), 'none');
  assert.strictEqual(fileTool('Read', '/project/src/app.js', tester), 'none');
});

test('other agents and the main chat edit source files', () => {
  assert.strictEqual(fileTool('Edit', '/project/src/app.js'), 'none');
  assert.strictEqual(fileTool('Edit', '/project/src/app.js', 'thalia-dev-flow:reviewer'), 'none');
});

test('commit prompt carries the quality check only while a flow is active', () => {
  const project = fs.mkdtempSync(path.join(os.tmpdir(), 'guard-test-'));
  execFileSync('git', ['init', '-q'], { cwd: project });
  fs.writeFileSync(path.join(project, 'app.js'), 'console.log("left in");\n');
  execFileSync('git', ['add', 'app.js'], { cwd: project });
  const commit = { tool_name: 'Bash', tool_input: { command: 'git commit -m x' } };

  assert.doesNotMatch(runGuard(commit, project).permissionDecisionReason, /dev-flow-check/);

  fs.mkdirSync(path.join(project, '.dev-flow'));
  fs.writeFileSync(path.join(project, '.dev-flow', 'active'), '');
  const reason = runGuard(commit, project).permissionDecisionReason;
  assert.match(reason, /\[debug\] app\.js:1/);
  assert.match(reason, /dev-flow-check: FAIL/);

  fs.rmSync(project, { recursive: true });
});

test('commit prompt names the branch on main or master while a flow is active', () => {
  const project = fs.mkdtempSync(path.join(os.tmpdir(), 'guard-test-'));
  execFileSync('git', ['init', '-q'], { cwd: project });
  execFileSync('git', ['symbolic-ref', 'HEAD', 'refs/heads/main'], { cwd: project });
  const commit = { tool_name: 'Bash', tool_input: { command: 'git commit -m x' } };

  assert.doesNotMatch(runGuard(commit, project).permissionDecisionReason, /goes on/);

  fs.mkdirSync(path.join(project, '.dev-flow'));
  fs.writeFileSync(path.join(project, '.dev-flow', 'active'), '');
  assert.match(runGuard(commit, project).permissionDecisionReason, /This commit goes on main\./);

  execFileSync('git', ['symbolic-ref', 'HEAD', 'refs/heads/feat/login'], { cwd: project });
  assert.doesNotMatch(runGuard(commit, project).permissionDecisionReason, /goes on/);

  fs.rmSync(project, { recursive: true });
});
