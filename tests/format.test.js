'use strict';

const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { after, before, test } = require('node:test');
const { spawnSync } = require('node:child_process');

const format = path.join(__dirname, '..', 'hooks', 'format.js');
const FAKE_PRETTIER = `#!/bin/sh
if [ "$1" = "--check" ]; then
  grep -q '^formatted$' "$2"
  exit $?
fi
printf 'formatted\\n' > "$2"
`;

let project;
let session = 0;

before(() => {
  project = fs.mkdtempSync(path.join(os.tmpdir(), 'format-test-'));
  fs.mkdirSync(path.join(project, '.git'));
  fs.mkdirSync(path.join(project, 'node_modules', '.bin'), { recursive: true });
  fs.writeFileSync(path.join(project, '.prettierrc'), '{}\n');
  fs.writeFileSync(path.join(project, 'node_modules', '.bin', 'prettier'), FAKE_PRETTIER, { mode: 0o755 });
});

after(() => {
  fs.rmSync(project, { recursive: true });
});

function newSession() {
  session += 1;
  return `format-test-${process.pid}-${session}`;
}

function hook(phase, sessionId, name) {
  const result = spawnSync(process.execPath, [format, phase], {
    input: JSON.stringify({ session_id: sessionId, cwd: project, tool_input: { file_path: name } }),
    encoding: 'utf8',
  });
  assert.strictEqual(result.status, 0, result.stderr);
  return result.stdout;
}

function editThroughHooks(sessionId, name, newContent) {
  hook('pre', sessionId, name);
  fs.writeFileSync(path.join(project, name), newContent);
  return hook('post', sessionId, name);
}

function read(name) {
  return fs.readFileSync(path.join(project, name), 'utf8');
}

test('a file that was formatter-clean before the edit is formatted after it', () => {
  fs.writeFileSync(path.join(project, 'clean.js'), 'formatted\n');
  const output = editThroughHooks(newSession(), 'clean.js', 'edited\n');
  assert.strictEqual(read('clean.js'), 'formatted\n');
  assert.strictEqual(output, '');
});

test('a new file is formatted', () => {
  editThroughHooks(newSession(), 'new.js', 'edited\n');
  assert.strictEqual(read('new.js'), 'formatted\n');
});

test('a file that was not clean is left alone and reported once', () => {
  const sessionId = newSession();
  fs.writeFileSync(path.join(project, 'legacy.js'), 'messy\n');

  const first = editThroughHooks(sessionId, 'legacy.js', 'edited\n');
  assert.strictEqual(read('legacy.js'), 'edited\n');
  assert.match(JSON.parse(first).hookSpecificOutput.additionalContext, /legacy\.js .* not auto-formatted/);

  const second = editThroughHooks(sessionId, 'legacy.js', 'edited again\n');
  assert.strictEqual(read('legacy.js'), 'edited again\n');
  assert.strictEqual(second, '');
});

test('a file type with no project formatter is left alone', () => {
  editThroughHooks(newSession(), 'script.rb', 'edited\n');
  assert.strictEqual(read('script.rb'), 'edited\n');
});
