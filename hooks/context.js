#!/usr/bin/env node
'use strict';

const fs = require('fs');
const path = require('path');
const { activeTask } = require('../lib/paths');

const input = JSON.parse(fs.readFileSync(0, 'utf8') || '{}');
const projectDir = process.env.CLAUDE_PROJECT_DIR || input.cwd || process.cwd();
const taskFile = activeTask(projectDir);
if (!taskFile) process.exit(0);

const unchecked = /^- \[ \] (.+)$/m.exec(fs.readFileSync(taskFile, 'utf8'));
const skill = path.join(__dirname, '..', 'skills', 'dev-flow', 'SKILL.md');

process.stdout.write(
  JSON.stringify({
    hookSpecificOutput: {
      hookEventName: 'SessionStart',
      additionalContext: [
        `thalia-dev-flow: a dev-flow task was in progress before this compaction. Its progress file is ${path.relative(projectDir, taskFile)}.`,
        unchecked ? `The first unchecked stage is "${unchecked[1].trim()}".` : 'Every stage in it is checked.',
        `Before anything else, read that file and then ${skill}, and continue from that stage under the skill's rules.`,
        'Approval to commit never carries over: go through stage 6 again before any commit.',
        'If this conversation is not working on that task, ignore this note.',
      ].join(' '),
    },
  }),
);
