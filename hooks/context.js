#!/usr/bin/env node
'use strict';

const fs = require('fs');
const path = require('path');
const { activeTask } = require('../lib/paths');
const { activeBuild } = require('../lib/build');
const { allGates } = require('../lib/gates');

const input = JSON.parse(fs.readFileSync(0, 'utf8') || '{}');
const projectDir = process.env.CLAUDE_PROJECT_DIR || input.cwd || process.cwd();
const taskFile = activeTask(projectDir);
if (!taskFile) process.exit(0);

const build = Boolean(activeBuild(projectDir));
const skill = path.join(__dirname, '..', 'skills', build ? 'build' : 'dev-flow', 'SKILL.md');

function whereItStands() {
  if (build) {
    const closed = allGates(projectDir, taskFile).find((gate) => gate.problems.length > 0);
    return closed ? `The first closed gate is ${closed.name}: ${closed.problems.join('; ')}.` : 'Every gate is open.';
  }
  const unchecked = /^- \[ \] (.+)$/m.exec(fs.readFileSync(taskFile, 'utf8'));
  return unchecked ? `The first unchecked stage is "${unchecked[1].trim()}".` : 'Every stage in it is checked.';
}

process.stdout.write(
  JSON.stringify({
    hookSpecificOutput: {
      hookEventName: 'SessionStart',
      additionalContext: [
        `thalia-dev-flow: a dev-flow task was in progress before this compaction. Its progress file is ${path.relative(projectDir, taskFile)}.`,
        whereItStands(),
        `Before anything else, read that file and then ${skill}, and continue from there under the skill's rules.`,
        ...(build ? [] : ['Approval to commit never carries over: go through stage 6 again before any commit.']),
        'If this conversation is not working on that task, ignore this note.',
      ].join(' '),
    },
  }),
);
