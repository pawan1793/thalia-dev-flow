'use strict';

const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { execFileSync, spawnSync } = require('child_process');
const { isTestPath } = require('./paths');
const { readTask, readPlan } = require('./plan');
const { taskFilePath, readEvidence } = require('./evidence');
const { snapshotTree } = require('./snapshot');

const APPROVED_FIELDS = ['request', 'type', 'risk', 'size', 'ui', 'design', 'part', 'branch'];
const APPROVED_SECTIONS = ['brief', 'criteria', 'edge cases', 'out of scope', 'files', 'checks'];
const BLOCKING_TAGS = new Set(['scope', 'secret', 'skipped-test', 'tests', 'evidence', 'dependency', 'size']);
const PLACEHOLDER = /^(<.*>|TODO\b.*|TBD\b.*|\.{3})$/i;

function items(task, section) {
  return (task.sections[section] || [])
    .map((line) => /^\s*[-*]\s+(.+?)\s*$/.exec(line))
    .filter((entry) => entry && !PLACEHOLDER.test(entry[1]))
    .map((entry) => entry[1]);
}

function readChecks(task) {
  const entries = items(task, 'checks').map((item) => /^(tests|lint|types|run):\s*`?(.+?)`?$/.exec(item));
  return Object.fromEntries(entries.filter(Boolean).map((entry) => [entry[1], entry[2]]));
}

function isBuild(task) {
  return task.fields.mode === 'build';
}

function isHighRisk(task) {
  return task.fields.risk !== 'normal';
}

function hasUi(task) {
  return /^yes\b/i.test(task.fields.ui || '');
}

function designFolder(projectDir, task) {
  const root = path.join(projectDir, '.dev-flow', 'design');
  const file = path.resolve(projectDir, task.fields.design || '');
  return file.startsWith(root + path.sep) && fs.existsSync(file) ? path.dirname(file) : undefined;
}

function designHash(projectDir, task) {
  const folder = designFolder(projectDir, task);
  if (!folder) return undefined;
  const hash = crypto.createHash('sha256');
  for (const name of fs.readdirSync(folder, { recursive: true }).sort()) {
    const file = path.join(folder, name);
    if (fs.statSync(file).isFile()) hash.update(`${name}\0`).update(fs.readFileSync(file)).update('\0');
  }
  return hash.digest('hex');
}

function planHash(projectDir, task) {
  const approved = [
    ...APPROVED_FIELDS.map((name) => task.fields[name] || ''),
    ...APPROVED_SECTIONS.map((name) => (task.sections[name] || []).join('\n').trim()),
    hasUi(task) ? designHash(projectDir, task) || '' : '',
  ];
  return crypto.createHash('sha256').update(JSON.stringify(approved)).digest('hex');
}

function readJson(file) {
  return fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : undefined;
}

function writeJson(file, value) {
  fs.writeFileSync(file, `${JSON.stringify(value, null, 2)}\n`);
}

function isApproved(projectDir, taskFile, task) {
  return readJson(taskFilePath(taskFile, 'approval.json'))?.hash === planHash(projectDir, task);
}

function recordApproval(projectDir, taskFile, task) {
  writeJson(taskFilePath(taskFile, 'approval.json'), { hash: planHash(projectDir, task), time: new Date().toISOString() });
}

function lastReviewedTree(taskFile) {
  const file = taskFilePath(taskFile, 'reviews');
  return fs.existsSync(file) ? fs.readFileSync(file, 'utf8').trim().split('\n').pop() : undefined;
}

// Agents finish in parallel, so each has its own file.
function recordAgent(projectDir, taskFile, agent, status) {
  const subject = {
    reviewer: () => lastReviewedTree(taskFile),
    'design-reviewer': () => designHash(projectDir, readTask(taskFile)),
  }[agent];
  const state = subject ? subject() : snapshotTree(projectDir);
  writeJson(taskFilePath(taskFile, `agent-${agent}.json`), { status, state, time: new Date().toISOString() });
}

function git(projectDir, ...args) {
  return execFileSync('git', ['-c', 'core.quotePath=false', ...args], {
    cwd: projectDir,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'ignore'],
  }).trim();
}

function codeChangedBetween(projectDir, from, to) {
  return git(projectDir, 'diff', '--name-only', from, to)
    .split('\n')
    .filter((file) => file && !isTestPath(file));
}

function specProblems({ task }) {
  const problems = [];
  if (items(task, 'criteria').length === 0) problems.push('Criteria is empty');
  if (items(task, 'edge cases').length === 0) problems.push('Edge cases is empty');
  if (items(task, 'out of scope').length === 0) problems.push('Out of scope is empty');
  if (!['feature', 'bug', 'refactor'].includes(task.fields.type)) problems.push('Type is not feature, bug or refactor');
  if (!['normal', 'high'].includes(task.fields.risk)) problems.push('Risk is not normal or high');
  if (!['quick', 'full'].includes(task.fields.size)) problems.push('Size is not quick or full');
  return problems;
}

function designProblems({ projectDir, task, agent }) {
  if (/^no\b\W*\w/i.test(task.fields.ui || '')) return [];
  if (!hasUi(task)) return ['UI is not "yes" or "no (<reason>)"'];
  const hash = designHash(projectDir, task);
  if (!hash) return ['Design does not name a file under .dev-flow/design/'];
  const review = agent('design-reviewer');
  if (!review) return ['the design-reviewer agent has not run'];
  if (review.status !== 'PASS') return [`the design-reviewer agent ended with ${review.status}`];
  return review.state === hash ? [] : ['the mockup changed after the design review'];
}

function planProblems({ task, taskFile }) {
  const problems = items(task, 'criteria')
    .filter((item) => !/\|\s*test:\s*\S/.test(item) || /\|\s*test:\s*<.*>$/.test(item))
    .map((item) => `no test named for "${item.slice(0, 60)}"`);
  if (readPlan(taskFile).files.filter((file) => !file.startsWith('<')).length === 0) problems.push('Files is empty');
  if (!readChecks(task).tests) problems.push('Checks has no tests command');
  if (!task.fields.branch || PLACEHOLDER.test(task.fields.branch)) problems.push('Branch is empty');
  return problems;
}

function runProblem({ evidence, tree }, label) {
  const entry = evidence[label];
  if (!entry) return `${label}: no run recorded`;
  if (entry.exit !== 0) return `${label}: the last run failed with exit ${entry.exit}`;
  return entry.tree === tree ? undefined : `${label}: files changed since the last run`;
}

function testProblems(context) {
  const { projectDir, task, evidence } = context;
  const problems = [];
  const testFirst =
    task.fields.size === 'full' &&
    task.fields.type !== 'refactor' &&
    items(task, 'criteria').some((item) => !/\|\s*test:\s*qa\b/.test(item));
  if (testFirst) {
    const { red } = evidence;
    if (!red) problems.push('no failing run recorded before the code (dev-flow-run red)');
    else if (red.exit === 0) problems.push('the run recorded as failing passed');
    else if (red.exit === 126 || red.exit === 127) problems.push('the run recorded as failing never started');
    else if (codeChangedBetween(projectDir, task.fields.base, red.tree).length > 0) {
      problems.push('the failing run was recorded after the code had changed');
    }
  }
  return [...problems, runProblem(context, 'tests')].filter(Boolean);
}

function reviewProblems({ projectDir, task, agent, tree }) {
  const problems = [];
  const expect = (name, isCurrent, stale) => {
    const result = agent(name);
    if (!result) problems.push(`the ${name} agent has not run`);
    else if (result.status !== 'PASS') problems.push(`the ${name} agent ended with ${result.status}`);
    else if (!isCurrent(result.state)) problems.push(stale);
  };
  expect('reviewer', (state) => state === tree, 'files changed since the last review');
  if (task.fields.size === 'full') {
    const { base } = task.fields;
    const sawCode = (state) =>
      codeChangedBetween(projectDir, base, state).length > 0 || codeChangedBetween(projectDir, base, tree).length === 0;
    expect('tester', sawCode, 'the tester agent has not run since the code was written');
  }
  if (hasUi(task) || items(task, 'criteria').some((item) => /\|\s*test:\s*qa\b/.test(item))) {
    expect('qa', (state) => state === tree, 'files changed since the last qa run');
  }
  return problems;
}

function shipProblems(context) {
  const { projectDir, task } = context;
  const problems = ['lint', 'types'].filter((label) => readChecks(task)[label]).map((label) => runProblem(context, label));
  const branch = git(projectDir, 'branch', '--show-current');
  if (branch === 'main' || branch === 'master') problems.push(`the branch is ${branch}`);
  else if (branch !== task.fields.branch) problems.push(`the branch is ${branch || 'detached'}, not ${task.fields.branch}`);
  const check = spawnSync(process.execPath, [path.join(__dirname, '..', 'bin', 'dev-flow-check')], {
    cwd: projectDir,
    encoding: 'utf8',
  });
  if (check.status !== 0 && check.status !== 1) problems.push('dev-flow-check could not run');
  const accepted = items(task, 'accepted findings');
  for (const [finding, tag] of (check.stdout || '').matchAll(/^\[([\w-]+)\] .+$/gm)) {
    if (tag === 'evidence') continue;
    if (BLOCKING_TAGS.has(tag)) problems.push(`needs the developer: ${finding}`);
    else if (!accepted.some((item) => item.startsWith(`${finding} | `))) problems.push(`fix or accept: ${finding}`);
  }
  return problems.filter(Boolean);
}

function planGates(projectDir, taskFile) {
  const context = {
    projectDir,
    taskFile,
    task: readTask(taskFile),
    agent: (name) => readJson(taskFilePath(taskFile, `agent-${name}.json`)),
  };
  return [
    { name: '1 spec', problems: specProblems(context) },
    { name: 'D design', problems: designProblems(context) },
    { name: '2 plan', problems: planProblems(context) },
  ];
}

function allGates(projectDir, taskFile) {
  const gates = planGates(projectDir, taskFile);
  const task = readTask(taskFile);
  if (!isApproved(projectDir, taskFile, task)) {
    const earlier = fs.existsSync(taskFilePath(taskFile, 'approval.json'));
    gates[2].problems.push(earlier ? 'the plan changed after it was approved' : 'the developer has not approved the plan');
  }
  const context = {
    projectDir,
    task,
    agent: (name) => readJson(taskFilePath(taskFile, `agent-${name}.json`)),
    evidence: readEvidence(taskFile),
    tree: snapshotTree(projectDir),
  };
  return [
    ...gates,
    { name: '3 tests', problems: testProblems(context) },
    { name: '3.5 review', problems: reviewProblems(context) },
    { name: '4 ship', problems: shipProblems(context) },
  ];
}

module.exports = {
  git,
  items,
  readChecks,
  isBuild,
  isHighRisk,
  isApproved,
  recordApproval,
  recordAgent,
  planGates,
  allGates,
};
