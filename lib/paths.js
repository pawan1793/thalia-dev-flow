'use strict';

const ENV_EXAMPLES = new Set(['.env.example', '.env.sample', '.env.template', '.env.dist']);
const TEST_DIR =
  /(^|\/)(tests?|__tests__|e2e|specs?|cypress|playwright|__mocks__|__snapshots__|fixtures|androidTest|[^/]*Tests)\//;
const TEST_FILE =
  /(\.(test|spec)\.[^/.]+|_test\.[^/.]+|Tests?\.(php|swift|kt|java)|(^|\/)test_[^/]*\.py|(^|\/)conftest\.py)$/;

function isEnvFile(name) {
  return (name === '.env' || /^\.env[.*?]/.test(name)) && !ENV_EXAMPLES.has(name);
}

function isTestPath(relativePath) {
  const normalized = relativePath.split('\\').join('/');
  return TEST_DIR.test(normalized) || TEST_FILE.test(normalized);
}

module.exports = { isEnvFile, isTestPath };
