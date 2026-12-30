#!/usr/bin/env node
'use strict';

const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const { isEnvFile, isTestPath, activeTask } = require('../lib/paths');
const { readPlan, isOutsidePlan } = require('../lib/plan');
const { gitCall } = require('../lib/shell');
const { destructiveActions } = require('../lib/destructive');
const { activeBuild, decideCommand, decideEdit, decideBrowser } = require('../lib/build');

function decide(permissionDecision, permissionDecisionReason) {
  process.stdout.write(
    JSON.stringify({
      hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision, permissionDecisionReason },
    }),
  );
  process.exit(0);
}

function envFilesNamed(command) {
  const names = [];
  const pattern = /(?:^|[\s'"=<>(:/])(\.env[\w.*?-]*)(?=$|[\s'";|&)<>])/g;
  let match;
  while ((match = pattern.exec(command)) !== null) {
    if (isEnvFile(match[1])) names.push(match[1]);
  }
  return names;
}

function gitCalls(command) {
  return command
    .split(/[;|&\n(){}`]/)
    .map((segment) => gitCall(segment.trim().split(/\s+/)))
    .filter(Boolean);
}

function isForced(push) {
  return push.args.some((arg) => /^(--force|-[a-zA-Z]*f|\+)/.test(arg));
}

function branchNote(projectDir) {
  const result = spawnSync('git', ['branch', '--show-current'], { cwd: projectDir, encoding: 'utf8' });
  const branch = (result.stdout || '').trim();
  return branch === 'main' || branch === 'master' ? ` This commit goes on ${branch}.` : '';
}

function stagedCheck(projectDir) {
  const result = spawnSync(process.execPath, [path.join(__dirname, '..', 'bin', 'dev-flow-check'), '--staged'], {
    cwd: projectDir,
    encoding: 'utf8',
    timeout: 20000,
  });
  return `\n${(result.stdout || '').trim().slice(-1500)}`;
}

const input = JSON.parse(fs.readFileSync(0, 'utf8'));
const tool = input.tool_name;
const toolInput = input.tool_input || {};
const projectDir = process.env.CLAUDE_PROJECT_DIR || input.cwd || process.cwd();

if (tool === 'Bash') {
  const command = toolInput.command || '';
  const envFiles = envFilesNamed(command);
  if (envFiles.length > 0) {
    decide(
      'deny',
      `thalia-dev-flow: this command names ${envFiles.join(', ')}. Env files are off limits; ask the developer to run it.`,
    );
  }
  const decision = decideCommand(projectDir, command, Boolean(input.agent_id));
  if (decision?.permission) decide(decision.permission, `thalia-dev-flow: ${decision.reason}`);
  const reasons = destructiveActions(command).map((action) => `confirm this command: it ${action}.`);
  const calls = gitCalls(command);
  const pushes = calls.filter((call) => call.subcommand === 'push');
  if (pushes.length > 0) {
    const forced = pushes.some(isForced) ? ' It is a force push and can overwrite commits on the remote.' : '';
    reasons.push(`confirm this push.${forced}`);
  }
  if (calls.some((call) => call.subcommand === 'commit')) {
    const active = fs.existsSync(path.join(projectDir, '.dev-flow', 'active'));
    const details = active ? branchNote(projectDir) + stagedCheck(projectDir) : '';
    reasons.push(`confirm this commit.${details}`);
  }
  if (decision) reasons.push(decision.reason);
  if (reasons.length > 0) decide('ask', `thalia-dev-flow: ${reasons.join('\n')}`);
  process.exit(0);
}

if (tool.startsWith('mcp__')) {
  const decision = decideBrowser(projectDir, tool, toolInput);
  if (decision) decide(decision.permission, `thalia-dev-flow: ${decision.reason}`);
  process.exit(0);
}

const target = toolInput.file_path || toolInput.notebook_path || toolInput.path;
if (!target) process.exit(0);

if (isEnvFile(path.basename(target))) {
  decide('deny', `thalia-dev-flow: ${path.basename(target)} is an env file and is off limits.`);
}

if (tool === 'Read' || tool === 'Grep') {
  const inPlugin = path.relative(path.join(__dirname, '..'), path.resolve(projectDir, target)).split(path.sep).join('/');
  if (tool === 'Read' && /^(skills|templates|docs)\/.+/.test(inPlugin)) decide('allow', "thalia-dev-flow: the plugin's own instructions.");
  process.exit(0);
}

const relative = path.relative(projectDir, path.resolve(projectDir, target)).split(path.sep).join('/');
if (/(^|:)tester$/.test(input.agent_type || '') && !isTestPath(relative)) {
  decide(
    'deny',
    `thalia-dev-flow: the tester agent edits test files only, and ${relative} is not one. Report the change that is needed instead.`,
  );
}

if (/^\.dev-flow\/.*\.(json|reviews)$/.test(relative)) {
  decide('deny', `thalia-dev-flow: ${relative} is a record that only the dev-flow commands write.`);
}

const inProject = !/^\.\.(\/|$)/.test(relative) && !path.isAbsolute(relative);
const taskFile = activeTask(projectDir);
if (inProject && activeBuild(projectDir)) {
  const decision = decideEdit(projectDir, relative);
  decide(decision.permission, `thalia-dev-flow: ${decision.reason}`);
}

if (taskFile && inProject && !relative.startsWith('.dev-flow/') && isOutsidePlan(readPlan(taskFile), relative)) {
  const task = path.relative(projectDir, taskFile);
  decide(
    'ask',
    `thalia-dev-flow: ${relative} is not in the approved plan (${task}). If the developer approves it, add it to the Files list there. If that task is finished, delete .dev-flow/active.`,
  );
}
