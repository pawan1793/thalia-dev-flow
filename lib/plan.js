'use strict';

const fs = require('fs');
const { LOCKFILE, isTestPath } = require('./paths');

function readTask(taskFile) {
  const task = { fields: {}, sections: {} };
  let section;
  for (const line of fs.readFileSync(taskFile, 'utf8').split('\n')) {
    const heading = /^## (.+?)\s*$/.exec(line);
    const field = /^(\w+):\s*(.*?)\s*$/.exec(line);
    if (heading) {
      section = heading[1].toLowerCase();
      task.sections[section] = [];
    } else if (section) {
      task.sections[section].push(line);
    } else if (field) {
      task.fields[field[1].toLowerCase()] = field[2];
    }
  }
  return task;
}

function readPlan(planFile) {
  const { fields, sections } = readTask(planFile);
  const files = Object.keys(sections)
    .filter((name) => /^files\b/.test(name))
    .flatMap((name) => sections[name])
    .map((line) => /^\s*[-*]\s+`?([^`\s]+)`?/.exec(line))
    .filter(Boolean)
    .map((entry) => entry[1].replace(/^\.\//, ''));
  return { files, size: (/^\w+/.exec(fields.size || '') || [])[0]?.toLowerCase() };
}

function isOutsidePlan(plan, file) {
  if (plan.files.length === 0 || isTestPath(file) || LOCKFILE.test(file)) return false;
  return !plan.files.some((entry) => entry === file || (entry.endsWith('/') && file.startsWith(entry)));
}

module.exports = { readTask, readPlan, isOutsidePlan };
