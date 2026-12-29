#!/usr/bin/env node
'use strict';

const crypto = require('crypto');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');

const PRETTIER_CONFIGS = [
  '.prettierrc',
  '.prettierrc.json',
  '.prettierrc.json5',
  '.prettierrc.yml',
  '.prettierrc.yaml',
  '.prettierrc.toml',
  '.prettierrc.js',
  '.prettierrc.cjs',
  '.prettierrc.mjs',
  'prettier.config.js',
  'prettier.config.cjs',
  'prettier.config.mjs',
  'prettier.config.ts',
];
const WEB_EXTENSIONS = new Set([
  'js',
  'jsx',
  'ts',
  'tsx',
  'mjs',
  'cjs',
  'vue',
  'svelte',
  'css',
  'scss',
  'less',
  'json',
  'md',
  'mdx',
  'html',
  'yaml',
  'yml',
]);

function ancestors(file) {
  const dirs = [];
  let dir = path.dirname(file);
  for (;;) {
    dirs.push(dir);
    const parent = path.dirname(dir);
    if (parent === dir || fs.existsSync(path.join(dir, '.git'))) return dirs;
    dir = parent;
  }
}

function has(dir, ...names) {
  return names.some((name) => fs.existsSync(path.join(dir, name)));
}

function mentions(dir, name, text) {
  const file = path.join(dir, name);
  return fs.existsSync(file) && fs.readFileSync(file, 'utf8').includes(text);
}

function pythonTool(dir, name) {
  const local = ['.venv', 'venv']
    .map((env) => path.join(dir, env, 'bin', name))
    .find((candidate) => fs.existsSync(candidate));
  return local || name;
}

function findFormatter(file) {
  const extension = path.extname(file).slice(1).toLowerCase();
  for (const dir of ancestors(file)) {
    if (WEB_EXTENSIONS.has(extension)) {
      const biome = path.join(dir, 'node_modules', '.bin', 'biome');
      if (fs.existsSync(biome) && has(dir, 'biome.json', 'biome.jsonc')) {
        return { cwd: dir, check: [biome, 'format', file], write: [biome, 'format', '--write', file] };
      }
      const prettier = path.join(dir, 'node_modules', '.bin', 'prettier');
      if (fs.existsSync(prettier) && (has(dir, ...PRETTIER_CONFIGS) || mentions(dir, 'package.json', '"prettier"'))) {
        return { cwd: dir, check: [prettier, '--check', file], write: [prettier, '--write', file] };
      }
    }
    if (extension === 'php') {
      const pint = path.join(dir, 'vendor', 'bin', 'pint');
      if (fs.existsSync(pint)) {
        return { cwd: dir, check: [pint, '--test', file], write: [pint, file] };
      }
    }
    if (extension === 'py') {
      if (has(dir, 'ruff.toml', '.ruff.toml') || mentions(dir, 'pyproject.toml', '[tool.ruff')) {
        const ruff = pythonTool(dir, 'ruff');
        return { cwd: dir, check: [ruff, 'format', '--check', file], write: [ruff, 'format', file] };
      }
      if (mentions(dir, 'pyproject.toml', '[tool.black]')) {
        const black = pythonTool(dir, 'black');
        return { cwd: dir, check: [black, '--check', '--quiet', file], write: [black, '--quiet', file] };
      }
    }
  }
  return null;
}

function run([command, ...args], cwd) {
  return spawnSync(command, args, { cwd, stdio: 'ignore', timeout: 15000 });
}

const phase = process.argv[2];
const input = JSON.parse(fs.readFileSync(0, 'utf8'));
const target = input.tool_input && input.tool_input.file_path;
if (!target) process.exit(0);

const file = path.resolve(input.cwd || process.cwd(), target);
const formatter = findFormatter(file);
if (!formatter) process.exit(0);

const stateDir = path.join(os.tmpdir(), 'thalia-dev-flow', String(input.session_id));
const stateFile = path.join(stateDir, crypto.createHash('sha1').update(file).digest('hex'));
const state = fs.existsSync(stateFile) ? fs.readFileSync(stateFile, 'utf8') : '';

function saveState(next) {
  fs.mkdirSync(stateDir, { recursive: true });
  fs.writeFileSync(stateFile, next);
}

if (phase === 'pre') {
  if (state !== '') process.exit(0);
  if (!fs.existsSync(file)) {
    saveState('clean');
    process.exit(0);
  }
  const result = run(formatter.check, formatter.cwd);
  if (!result.error) saveState(result.status === 0 ? 'clean' : 'unformatted');
  process.exit(0);
}

if (state === 'clean') {
  run(formatter.write, formatter.cwd);
} else if (state === 'unformatted') {
  saveState('unformatted-reported');
  process.stdout.write(
    JSON.stringify({
      hookSpecificOutput: {
        hookEventName: 'PostToolUse',
        additionalContext: `thalia-dev-flow: ${target} did not pass the project formatter's check before this edit, so it was not auto-formatted. Keep your changed lines consistent with the surrounding code and leave the rest untouched.`,
      },
    }),
  );
}
