'use strict';

const fs = require('fs');
const { LOCKFILE, isTestPath } = require('./paths');

function readPlan(planFile) {
  const plan = { files: [], size: undefined };
  let inFiles = false;
  for (const line of fs.readFileSync(planFile, 'utf8').split('\n')) {
    const size = /^Size:\s*(\w+)/i.exec(line);
    if (size) plan.size = size[1].toLowerCase();
    if (line.startsWith('## ')) {
      inFiles = /^## files\b/i.test(line);
    } else if (inFiles) {
      const entry = /^\s*[-*]\s+`?([^`\s]+)`?/.exec(line);
      if (entry) plan.files.push(entry[1].replace(/^\.\//, ''));
    }
  }
  return plan;
}

function isOutsidePlan(plan, file) {
  if (plan.files.length === 0 || isTestPath(file) || LOCKFILE.test(file)) return false;
  return !plan.files.some((entry) => entry === file || (entry.endsWith('/') && file.startsWith(entry)));
}

module.exports = { readPlan, isOutsidePlan };
