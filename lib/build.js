'use strict';

const path = require('path');
const { activeTask } = require('./paths');
const { readTask, readPlan, isOutsidePlan } = require('./plan');
const { plainWords, segments, gitCall } = require('./shell');
const { git, items, readChecks, isBuild, isHighRisk, isApproved, planGates, allGates } = require('./gates');
const { snapshotTree } = require('./snapshot');

const OWN_COMMANDS = new Set(['dev-flow-diff', 'dev-flow-check', 'dev-flow-preview']);
const LOCAL_URL = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?(\/|$)/;
const COMMIT_OPTIONS = { '-m': true, '--message': true, '-F': true, '--file': true };
const PR_OPTIONS = {
  '--draft': false,
  '-d': false,
  '--title': true,
  '-t': true,
  '--body': true,
  '-b': true,
  '--body-file': true,
  '-F': true,
  '--base': true,
  '-B': true,
  '--head': true,
  '-H': true,
};

const allow = (reason) => ({ permission: 'allow', reason });
const ask = (reason) => ({ permission: 'ask', reason });
const deny = (reason) => ({ permission: 'deny', reason });

function activeBuild(projectDir) {
  const taskFile = activeTask(projectDir);
  const task = taskFile && readTask(taskFile);
  return task && isBuild(task) ? { taskFile, task } : undefined;
}

function hasOnly(args, options) {
  for (let index = 0; index < args.length; index += 1) {
    if (!Object.hasOwn(options, args[index])) return false;
    if (options[args[index]]) index += 1;
  }
  return args.length > 0;
}

function startsWith(words, command) {
  const expected = command && plainWords(command);
  return Boolean(expected) && expected.every((word, index) => word === words[index]);
}

function approvalRequest(projectDir, { taskFile, task }) {
  const closed = planGates(projectDir, taskFile).flatMap((gate) => gate.problems);
  if (closed.length > 0) return deny(`the plan is not ready to approve: ${closed.join('; ')}.`);
  const { fields } = task;
  const checks = Object.entries(readChecks(task)).map(([label, command]) => `${label}: ${command}`);
  const after = isHighRisk(task)
    ? 'It is high risk, so you are asked again before the commit.'
    : 'If every gate passes, it is then committed, pushed and opened as a draft PR without asking again.';
  return ask(
    [
      `approve this build? ${after}`,
      `Request: ${fields.request}`,
      `Type: ${fields.type}, risk: ${fields.risk}, size: ${fields.size}`,
      `Branch: ${fields.branch}`,
      `Design: ${fields.design}`,
      'Criteria:',
      ...items(task, 'criteria').map((item) => `- ${item}`),
      'Out of scope:',
      ...items(task, 'out of scope').map((item) => `- ${item}`),
      `Files: ${readPlan(taskFile).files.join(', ')}`,
      `Commands it may run: ${checks.join('; ')}`,
    ].join('\n'),
  );
}

function shippingStep(projectDir, { task }, words) {
  const [tool, action, ...args] = words;
  if (tool === 'git' && action === 'commit' && hasOnly(args, COMMIT_OPTIONS)) {
    if (git(projectDir, 'write-tree') === snapshotTree(projectDir)) return undefined;
    return 'what is staged is not exactly what was tested; stage every changed file.';
  }
  const isCommitted = () => git(projectDir, 'rev-parse', 'HEAD^{tree}') === snapshotTree(projectDir);
  if (tool === 'git' && action === 'push') {
    const [remote, branch, ...rest] = args.filter((arg) => arg !== '-u' && arg !== '--set-upstream');
    const known = git(projectDir, 'remote').split('\n').includes(remote);
    if (!known || branch !== task.fields.branch || rest.length > 0) {
      return `a build pushes only with: git push -u <remote> ${task.fields.branch}`;
    }
    return isCommitted() ? undefined : 'the last commit is not exactly what was tested.';
  }
  if (tool === 'gh' && action === 'pr' && args[0] === 'create' && hasOnly(args.slice(1), PR_OPTIONS)) {
    if (!args.includes('--draft') && !args.includes('-d')) return 'a build opens draft PRs only.';
    return isCommitted() ? undefined : 'the last commit is not exactly what was tested.';
  }
  return 'a build ships only with a plain git commit, git push or gh pr create --draft, one command at a time.';
}

function shippingProblems(projectDir, build, words) {
  try {
    const problems = allGates(projectDir, build.taskFile)
      .filter((gate) => gate.problems.length > 0)
      .map((gate) => `gate ${gate.name} is closed: ${gate.problems.join('; ')}`);
    const wrongStep = shippingStep(projectDir, build, words);
    if (wrongStep) problems.push(wrongStep);
    if (isHighRisk(build.task)) problems.push('this build is high risk, so it needs your review.');
    return problems;
  } catch (error) {
    return [`the gates could not be checked: ${error.message}`];
  }
}

function isShipping(command) {
  return segments(command).some((words) => {
    const { subcommand } = gitCall(words) || {};
    const gh = words.findIndex((word) => path.basename(word) === 'gh');
    return subcommand === 'commit' || subcommand === 'push' || (gh >= 0 && words[gh + 1] === 'pr');
  });
}

function isApprovedStep({ task }, words) {
  const [tool, action, ...args] = words;
  const checks = readChecks(task);
  if (tool === 'dev-flow-run' && args[0] === '--') {
    const label = action === 'red' || action === 'baseline' ? 'tests' : action;
    return label !== 'run' && startsWith(args.slice(1), checks[label]);
  }
  if (['tests', 'lint', 'types'].some((label) => startsWith(words, checks[label]))) return true;
  if (checks.run && startsWith(words, checks.run)) return words.length === plainWords(checks.run).length;
  if (tool === 'git' && action === 'add') return args.length > 0 && args.every((arg) => arg === '--' || !arg.startsWith('-'));
  if (tool === 'git' && args.length === 2 && args[1] === task.fields.branch) {
    return (action === 'switch' && args[0] === '-c') || (action === 'checkout' && args[0] === '-b');
  }
  return false;
}

function isLocalRequest([tool, ...args]) {
  return tool === 'curl' && args.length > 0 && args.every((arg) => /^-[sSfIik]+$/.test(arg) || LOCAL_URL.test(arg));
}

// Returns a decision, a reason to ask with, or nothing when the command is not the build's business.
function decideCommand(projectDir, command, fromAgent) {
  const words = plainWords(command) || [];
  const build = activeBuild(projectDir);
  if (/dev-flow-gate["']?\s+["']?approve/.test(command)) {
    if (!build) return undefined;
    if (fromAgent) return deny('only the main conversation can ask for approval.');
    if (words.length !== 2 || words[0] !== 'dev-flow-gate') return deny('run dev-flow-gate approve as its own command.');
    return approvalRequest(projectDir, build);
  }
  if (words[0] === 'dev-flow-gate') return allow('a dev-flow command.');
  if (!build) return undefined;
  if (OWN_COMMANDS.has(words[0])) return allow('a dev-flow command.');
  const approved = isApproved(projectDir, build.taskFile, build.task);
  if (isShipping(command)) {
    if (fromAgent) return deny('agents do not commit, push or open a PR.');
    const problems = shippingProblems(projectDir, build, words);
    return problems.length > 0 ? { reason: problems.join('\n') } : allow('every gate is open.');
  }
  if (approved && (isApprovedStep(build, words) || isLocalRequest(words))) return allow('part of the approved build.');
  return undefined;
}

function decideEdit(projectDir, relative) {
  const { taskFile, task } = activeBuild(projectDir);
  if (relative.startsWith('.dev-flow/')) return allow('a build working file.');
  if (!isApproved(projectDir, taskFile, task)) {
    return deny(
      'the developer has not approved this build as it now stands, so only .dev-flow/ can be edited. Finish the brief, design and plan, then run dev-flow-gate approve.',
    );
  }
  if (isOutsidePlan(readPlan(taskFile), relative)) {
    return ask(
      `${relative} is not in the approved plan. If the developer allows it, add it to the Files list in ${path.relative(projectDir, taskFile)} and run dev-flow-gate approve again.`,
    );
  }
  return allow('in the approved plan.');
}

function decideBrowser(projectDir, tool, input) {
  if (!activeBuild(projectDir)) return undefined;
  if (tool.endsWith('__browser_navigate')) {
    return LOCAL_URL.test(input.url || '') ? allow('a local page.') : ask(`open ${input.url}? It is not a local page.`);
  }
  if (tool.endsWith('__browser_run_code_unsafe')) {
    return deny('a build does not run raw browser code; use browser_evaluate and the other browser tools.');
  }
  if (/__browser_(file_upload|install)$/.test(tool)) return undefined;
  return allow('browser testing in a build.');
}

module.exports = { activeBuild, decideCommand, decideEdit, decideBrowser };
