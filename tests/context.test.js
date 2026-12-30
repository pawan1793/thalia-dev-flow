'use strict';

const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { afterEach, beforeEach, test } = require('node:test');
const { spawnSync } = require('node:child_process');

const hook = path.join(__dirname, '..', 'hooks', 'context.js');

let project;

function write(name, content) {
  fs.mkdirSync(path.dirname(path.join(project, name)), { recursive: true });
  fs.writeFileSync(path.join(project, name), content);
}

function runHook() {
  const result = spawnSync(process.execPath, [hook], {
    input: JSON.stringify({ hook_event_name: 'SessionStart', source: 'compact', cwd: project }),
    encoding: 'utf8',
    env: { ...process.env, CLAUDE_PROJECT_DIR: project },
  });
  assert.strictEqual(result.status, 0, result.stderr);
  return result.stdout;
}

beforeEach(() => {
  project = fs.mkdtempSync(path.join(os.tmpdir(), 'context-test-'));
});

afterEach(() => {
  fs.rmSync(project, { recursive: true });
});

test('says nothing when no task is active', () => {
  assert.strictEqual(runHook(), '');

  write('.dev-flow/active', '.dev-flow/gone.md\n');
  assert.strictEqual(runHook(), '');
});

test('names the progress file, the first unchecked stage and a skill file that exists', () => {
  write(
    '.dev-flow/login.md',
    '# login\n\n## Stages\n- [x] 3 Develop\n- [ ] 4 Test and review\n- [ ] 5 Definition of done\n\n## Log\n',
  );
  write('.dev-flow/active', '.dev-flow/login.md\n');
  const { hookEventName, additionalContext } = JSON.parse(runHook()).hookSpecificOutput;
  assert.strictEqual(hookEventName, 'SessionStart');
  assert.match(additionalContext, /progress file is \.dev-flow\/login\.md\./);
  assert.match(additionalContext, /first unchecked stage is "4 Test and review"/);
  const skill = /then (\S+SKILL\.md),/.exec(additionalContext)[1];
  assert.ok(path.isAbsolute(skill) && fs.existsSync(skill), skill);
});

test('says so when every stage is checked', () => {
  write('.dev-flow/login.md', '# login\n\n## Stages\n- [x] 3 Develop\n- [x] 8 Learn\n');
  write('.dev-flow/active', '.dev-flow/login.md\n');
  assert.match(JSON.parse(runHook()).hookSpecificOutput.additionalContext, /Every stage in it is checked\./);
});
