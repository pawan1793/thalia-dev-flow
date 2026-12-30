'use strict';

const fs = require('fs');
const path = require('path');

const ENV_EXAMPLES = new Set(['.env.example', '.env.sample', '.env.template', '.env.dist']);
const TEST_DIR =
  /(^|\/)(tests?|__tests__|e2e|specs?|cypress|playwright|__mocks__|__snapshots__|fixtures|androidTest|[^/]*Tests)\//;
const TEST_FILE =
  /(\.(test|spec)\.[^/.]+|_test\.[^/.]+|Tests?\.(php|swift|kt|java)|(^|\/)test_[^/]*\.py|(^|\/)conftest\.py)$/;
const LOCKFILE =
  /(^|\/)(package-lock\.json|pnpm-lock\.yaml|yarn\.lock|composer\.lock|poetry\.lock|uv\.lock|Podfile\.lock|Gemfile\.lock|Cargo\.lock)$/;
const GENERATED = /\.min\.(js|css)$|\.map$/;

function isEnvFile(name) {
  return (name === '.env' || /^\.env[.*?]/.test(name)) && !ENV_EXAMPLES.has(name);
}

function isTestPath(relativePath) {
  const normalized = relativePath.split('\\').join('/');
  return TEST_DIR.test(normalized) || TEST_FILE.test(normalized);
}

function activeTask(projectDir) {
  const marker = path.join(projectDir, '.dev-flow', 'active');
  if (!fs.existsSync(marker)) return undefined;
  const recorded = fs.readFileSync(marker, 'utf8').trim();
  if (!recorded) return undefined;
  const file = path.resolve(projectDir, recorded);
  return fs.existsSync(file) ? file : undefined;
}

module.exports = { LOCKFILE, GENERATED, isEnvFile, isTestPath, activeTask };
