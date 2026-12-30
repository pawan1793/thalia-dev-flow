'use strict';

const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { builtinModules } = require('node:module');
const { test } = require('node:test');
const { TAGS } = require('../lib/shopify');

const root = path.join(__dirname, '..');
const read = (...parts) => fs.readFileSync(path.join(root, ...parts), 'utf8');
const list = (dir) => fs.readdirSync(path.join(root, dir)).map((name) => path.join(dir, name));

const SKILL_MAX_LINES = 150;
const BANNED_AGENT_KEYS = ['hooks', 'mcpServers', 'permissionMode'];
const skill = read('skills', 'dev-flow', 'SKILL.md');
const agents = list('agents').filter((file) => file.endsWith('.md'));
const scripts = [...list('bin'), ...list('hooks').filter((file) => file.endsWith('.js')), ...list('lib')];

function numberedRules(text) {
  return text.split('\n').filter((line) => /^\d+\. /.test(line));
}

function markdownFiles(dir) {
  return fs.readdirSync(path.join(root, dir), { withFileTypes: true }).flatMap((entry) => {
    const file = path.join(dir, entry.name);
    if (entry.isDirectory()) return markdownFiles(file);
    return entry.name.endsWith('.md') ? [file] : [];
  });
}

test('the dev-flow skill fits the line limit and opens with the coding rules', () => {
  const lines = skill.trimEnd().split('\n');
  assert.ok(lines.length <= SKILL_MAX_LINES, `SKILL.md has ${lines.length} lines; the limit is ${SKILL_MAX_LINES}`);
  assert.strictEqual(lines.find((line) => line.startsWith('## ')), '## Coding rules');
});

test('the build skill fits the line limit and repeats the coding rules word for word', () => {
  const rules = (text) => /^## Coding rules\n[\s\S]*?^8\. .*$/m.exec(text)[0];
  const build = read('skills', 'build', 'SKILL.md');
  assert.ok(build.trimEnd().split('\n').length <= SKILL_MAX_LINES);
  assert.strictEqual(rules(build), rules(skill));
});

test('the Shopify skill fits the line limit, opens with the rules and is the only skill Claude loads by itself', () => {
  const lines = read('skills', 'shopify-web-components', 'SKILL.md').trimEnd().split('\n');
  assert.ok(lines.length <= SKILL_MAX_LINES, `SKILL.md has ${lines.length} lines; the limit is ${SKILL_MAX_LINES}`);
  assert.strictEqual(lines.find((line) => line.startsWith('## ')), '## Rules');
  const selfLoading = fs
    .readdirSync(path.join(root, 'skills'))
    .filter((name) => !/^disable-model-invocation: true$/m.test(read('skills', name, 'SKILL.md').split(/^---$/m)[1]));
  assert.deepStrictEqual(selfLoading, ['shopify-web-components']);
});

test('the Shopify skill and the check know the same tags', () => {
  const tagsIn = (text) => text.match(/(?<![\w-])s-[a-z][a-z0-9-]*/g) || [];
  const surfaces = markdownFiles(path.join('skills', 'shopify-web-components', 'surfaces')).map((file) => read(file));
  for (const file of markdownFiles(path.join('skills', 'shopify-web-components'))) {
    for (const tag of tagsIn(read(file))) assert.ok(TAGS.has(tag), `${file} names ${tag}, which lib/shopify.js does not know`);
  }
  const listed = new Set(surfaces.flatMap(tagsIn));
  for (const tag of TAGS) assert.ok(listed.has(tag), `no surface file lists ${tag}`);
});

test('every agent has the status contract and no frontmatter key Claude Code ignores', () => {
  for (const file of agents) {
    const [, frontmatter, body] = read(file).split(/^---$/m);
    for (const key of BANNED_AGENT_KEYS) {
      assert.doesNotMatch(frontmatter, new RegExp(`^${key}:`, 'm'), `${file} sets ${key}`);
    }
    assert.match(body, /End your report with exactly one of these lines:\n\n- `STATUS: PASS`/, file);
  }
});

test("the tester's first four rules repeat the skill's coding rules", () => {
  const skillRules = numberedRules(skill.split('## Hard rules')[0]);
  const testerRules = numberedRules(read('agents', 'tester.md'));
  for (let index = 0; index < 4; index += 1) {
    assert.ok(testerRules[index].startsWith(skillRules[index]), `rule ${index + 1} differs`);
  }
});

test('relative links in the skills point at files that exist', () => {
  for (const file of markdownFiles('skills')) {
    for (const [, target] of read(file).matchAll(/\]\(([^)#\s]+)\)/g)) {
      if (/^[a-z]+:/.test(target)) continue;
      assert.ok(fs.existsSync(path.join(root, path.dirname(file), target)), `${file} links to ${target}`);
    }
  }
});

test('every hook command runs an existing script through a quoted plugin root', () => {
  const { hooks } = JSON.parse(read('hooks', 'hooks.json'));
  const commands = Object.values(hooks).flatMap((entries) =>
    entries.flatMap((entry) => entry.hooks.map((hook) => hook.command)),
  );
  assert.ok(commands.length > 0);
  for (const command of commands) {
    const script = /^node "\$\{CLAUDE_PLUGIN_ROOT\}\/([^"]+)"/.exec(command);
    assert.ok(script, command);
    assert.ok(fs.existsSync(path.join(root, script[1])), command);
  }
});

test('scripts need nothing but Node', () => {
  for (const file of scripts) {
    for (const [, name] of read(file).matchAll(/require\('([^']+)'\)/g)) {
      const builtin = builtinModules.includes(name.replace(/^node:/, ''));
      assert.ok(builtin || name.startsWith('.'), `${file} requires ${name}`);
    }
  }
});

test('commands in bin are executable Node scripts', () => {
  for (const file of list('bin')) {
    assert.ok(read(file).startsWith('#!/usr/bin/env node\n'), file);
    assert.ok(fs.statSync(path.join(root, file)).mode & 0o111, `${file} is not executable`);
  }
});
