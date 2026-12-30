'use strict';

const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');

function snapshotTree(cwd) {
  const scratch = fs.mkdtempSync(path.join(os.tmpdir(), 'dev-flow-index-'));
  const index = path.join(scratch, 'index');
  const git = (args, env = {}) =>
    execFileSync('git', args, {
      cwd,
      encoding: 'utf8',
      env: { ...process.env, ...env },
      maxBuffer: 16 * 1024 * 1024,
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim();
  try {
    const realIndex = path.resolve(cwd, git(['rev-parse', '--git-path', 'index']));
    const stat = fs.statSync(realIndex, { throwIfNoEntry: false });
    if (stat) {
      fs.copyFileSync(realIndex, index);
      // Git rechecks a file only when it is as new as the index, so the copy keeps the original's time.
      fs.utimesSync(index, stat.atime, stat.mtime);
    }
    const env = { GIT_INDEX_FILE: index };
    git(['add', '-A', '--', '.'], env);
    git(['rm', '-r', '-q', '--cached', '--ignore-unmatch', '--', '.dev-flow'], env);
    return git(['write-tree'], env);
  } finally {
    fs.rmSync(scratch, { recursive: true, force: true });
  }
}

module.exports = { snapshotTree };
