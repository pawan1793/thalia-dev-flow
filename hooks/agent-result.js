#!/usr/bin/env node
'use strict';

const fs = require('fs');
const { activeBuild } = require('../lib/build');
const { recordAgent } = require('../lib/gates');

const input = JSON.parse(fs.readFileSync(0, 'utf8'));
const projectDir = process.env.CLAUDE_PROJECT_DIR || input.cwd || process.cwd();
const agent = /^thalia-dev-flow:([a-z-]+)$/.exec(input.agent_type || '')?.[1];
const build = activeBuild(projectDir);
if (!agent || !build) process.exit(0);

const lastLine = (input.last_assistant_message || '').trim().split('\n').pop();
const status = /^\W*STATUS:\W*(PASS|FAIL|INCOMPLETE|BLOCKED)\W*$/.exec(lastLine)?.[1] || 'no status line';
recordAgent(projectDir, build.taskFile, agent, status);
