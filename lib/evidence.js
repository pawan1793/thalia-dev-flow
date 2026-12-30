'use strict';

const fs = require('fs');

const LABELS = ['baseline', 'red', 'lint', 'types', 'tests'];

function taskFilePath(taskFile, suffix) {
  return `${taskFile.replace(/\.md$/, '')}.${suffix}`;
}

function readEvidence(taskFile) {
  const file = taskFilePath(taskFile, 'evidence.json');
  return fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : {};
}

function recordEvidence(taskFile, label, entry) {
  const evidence = readEvidence(taskFile);
  evidence[label] = entry;
  fs.writeFileSync(taskFilePath(taskFile, 'evidence.json'), `${JSON.stringify(evidence, null, 2)}\n`);
}

function describeEvidence(evidence, currentTree) {
  const lines = [];
  const findings = [];
  for (const label of ['lint', 'types', 'tests']) {
    const entry = evidence[label];
    if (!entry) continue;
    if (entry.exit !== 0) {
      lines.push(`evidence: ${label} failed with exit ${entry.exit} (${entry.command})`);
    } else if (entry.tree !== currentTree) {
      lines.push(`evidence: ${label} passed, but the code has changed since (${entry.command})`);
    } else {
      lines.push(`evidence: ${label} passed on the current change (${entry.command})`);
    }
  }
  const tests = evidence.tests;
  if (!tests) {
    findings.push('[evidence] tests: no run recorded; run them with dev-flow-run tests -- <test command>');
  } else if (tests.exit !== 0) {
    findings.push(`[evidence] tests: the last recorded run failed with exit ${tests.exit}`);
  } else if (tests.tree !== currentTree) {
    findings.push('[evidence] tests: the code has changed since the tests last passed; run them again');
  }
  return { lines, findings };
}

module.exports = { LABELS, taskFilePath, readEvidence, recordEvidence, describeEvidence };
