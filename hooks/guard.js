#!/usr/bin/env node
'use strict';

const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const { isEnvFile, isTestPath } = require('../lib/paths');

const GIT_OPTIONS_WITH_VALUE = new Set(['-C', '-c', '--git-dir', '--work-tree', '--namespace']);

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

function gitSubcommands(command) {
  const subcommands = [];
  for (const segment of command.split(/[;|&\n(){}`]/)) {
    const tokens = segment.trim().split(/\s+/);
    let index = tokens.findIndex((token) => token === 'git' || token.endsWith('/git'));
    if (index < 0) continue;
    for (index += 1; index < tokens.length; index += 1) {
      if (GIT_OPTIONS_WITH_VALUE.has(tokens[index])) {
        index += 1;
      } else if (!tokens[index].startsWith('-')) {
        subcommands.push(tokens[index]);
        break;
      }
    }
  }
  return subcommands;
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
  const subcommands = gitSubcommands(command);
  if (subcommands.includes('commit')) {
    const active = fs.existsSync(path.join(projectDir, '.dev-flow', 'active'));
    const details = active ? branchNote(projectDir) + stagedCheck(projectDir) : '';
    decide('ask', `thalia-dev-flow: confirm this commit.${details}`);
  }
  if (subcommands.includes('push')) {
    decide('ask', 'thalia-dev-flow: confirm this push.');
  }
  process.exit(0);
}

const target = toolInput.file_path || toolInput.notebook_path || toolInput.path;
if (!target) process.exit(0);

if (isEnvFile(path.basename(target))) {
  decide('deny', `thalia-dev-flow: ${path.basename(target)} is an env file and is off limits.`);
}

const isEdit = tool !== 'Read' && tool !== 'Grep';
if (isEdit && /(^|:)tester$/.test(input.agent_type || '')) {
  const relative = path.relative(projectDir, path.resolve(projectDir, target));
  if (!isTestPath(relative)) {
    decide(
      'deny',
      `thalia-dev-flow: the tester agent edits test files only, and ${relative} is not one. Report the change that is needed instead.`,
    );
  }
}
