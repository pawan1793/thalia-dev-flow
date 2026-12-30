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

test("reading the plugin's own instructions needs no permission", () => {
  const plugin = path.join(__dirname, '..');
  assert.strictEqual(fileTool('Read', path.join(plugin, 'skills', 'build', 'design.md')), 'allow');
  assert.strictEqual(fileTool('Read', path.join(plugin, 'skills', '..', 'hooks', 'guard.js')), 'none');
  assert.strictEqual(fileTool('Edit', path.join(plugin, 'skills', 'build', 'design.md')), 'none');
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

test('destructive commands ask and say what they would do', () => {
  const cases = {
    'rm -rf storage': 'deletes storage',
    'rm -r ./uploads dist': 'uploads, dist',
    'sudo -n rm -fr /var/data': 'deletes /var/data',
    'cd api && rm --recursive data': 'deletes data',
    'ls | xargs rm -rf': 'deletes files',
    'find . -name cache -exec rm -rf {} +': 'everything inside',
    'bash -c "rm -rf data"': 'deletes data',
    'git reset --hard HEAD~1': 'reset --hard',
    'git -C api clean -fd': 'untracked files',
    'git branch -D old': 'not merged',
    'git branch --delete --force old': 'not merged',
    'git stash drop': 'stash drop',
    'git stash clear': 'stash clear',
    'php artisan migrate:fresh --seed': 'migrate:fresh',
    './vendor/bin/sail artisan migrate:refresh': 'migrate:refresh',
    'php artisan migrate:reset': 'migrate:reset',
    'dev-flow-run tests -- php artisan db:wipe': 'db:wipe',
    'npx prisma migrate reset': 'prisma migrate reset',
    'bin/rails db:drop': 'db:drop',
    'bundle exec rake db:reset': 'db:reset',
    'python manage.py flush --noinput': 'manage.py flush',
    'psql app -c "DROP TABLE users"': 'SQL DROP',
    'mysql app -e "truncate table users"': 'SQL TRUNCATE',
    'echo "delete from users; select 1 where 1" | sqlite3 app.db': 'DELETE without WHERE',
    'psql app <<SQL\nDROP SCHEMA public;\nSQL': 'SQL DROP',
    'docker compose -f dev.yml down -v': 'volumes',
    'docker-compose down --volumes': 'volumes',
    'docker volume rm db': 'volume rm',
    'docker system prune -af': 'system prune',
    'terraform destroy': 'terraform destroy',
  };
  for (const [command, expected] of Object.entries(cases)) {
    const decision = runGuard({ tool_name: 'Bash', tool_input: { command } });
    assert.strictEqual(decision.permissionDecision, 'ask', command);
    assert.ok(decision.permissionDecisionReason.includes(expected), decision.permissionDecisionReason);
  }
});

test('commands that only look destructive pass through', () => {
  for (const command of [
    'rm old.txt',
    'rm -rf node_modules packages/a/dist ./build/ .next coverage',
    'rm -rf dist > /dev/null 2>&1',
    'git rm -r old',
    'git reset HEAD~1',
    'git clean -nfd',
    'git branch -d merged',
    'git stash list',
    'grep -r "DROP TABLE" migrations',
    'grep -rn "rm -rf" scripts',
    'cat > notes.md <<EOF\nrm -rf data\nEOF',
    'php artisan migrate',
    'php artisan migrate:fresh --env=testing',
    'npx prisma migrate dev',
    'bin/rails db:migrate',
    'psql app -c "delete from users where id = 1"',
    'docker compose down --remove-orphans',
    'terraform plan',
  ]) {
    assert.strictEqual(bash(command), 'none', command);
  }
});

test('a force push is named, and one prompt covers every reason', () => {
  const reason = (command) => runGuard({ tool_name: 'Bash', tool_input: { command } }).permissionDecisionReason;
  for (const command of ['git push --force', 'git push -f origin x', 'git push --force-with-lease', 'git push origin +x']) {
    assert.match(reason(command), /force push/, command);
  }
  assert.doesNotMatch(reason('git push --follow-tags origin fix'), /force push/);
  const both = reason('git reset --hard && git commit -m x && git push');
  assert.match(both, /reset --hard/);
  assert.match(both, /confirm this push/);
  assert.match(both, /confirm this commit/);
});

test('an edit outside the approved plan asks while a flow is active', (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'dev-flow-guard-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const edit = (file, tool = 'Edit') =>
    runGuard({ tool_name: tool, tool_input: { file_path: path.join(dir, file) } }, dir);
  const plan = (files) => fs.writeFileSync(path.join(dir, '.dev-flow', 'login.md'), `# login\n\n## Files\n${files}\n## Log\n`);
  fs.mkdirSync(path.join(dir, '.dev-flow'));
  plan('- src/login.js\n- src/auth/\n');

  assert.strictEqual(edit('src/other.js').permissionDecision, 'none');

  fs.writeFileSync(path.join(dir, '.dev-flow', 'active'), '.dev-flow/login.md');
  const outside = edit('src/other.js');
  assert.strictEqual(outside.permissionDecision, 'ask');
  assert.match(outside.permissionDecisionReason, /src\/other\.js is not in the approved plan \(\.dev-flow\/login\.md\)/);
  assert.strictEqual(edit('src/other.js', 'Write').permissionDecision, 'ask');
  for (const file of ['src/login.js', 'src/auth/token.js', 'tests/login.test.js', 'package-lock.json', '.dev-flow/login.md', '../notes.md']) {
    assert.strictEqual(edit(file).permissionDecision, 'none', file);
  }
  assert.strictEqual(edit('src/other.js', 'Read').permissionDecision, 'none');

  plan('');
  assert.strictEqual(edit('src/other.js').permissionDecision, 'none');
});
