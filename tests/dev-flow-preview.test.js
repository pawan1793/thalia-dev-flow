'use strict';

const assert = require('node:assert');
const fs = require('node:fs');
const http = require('node:http');
const os = require('node:os');
const path = require('node:path');
const { test } = require('node:test');
const { once } = require('node:events');
const { spawn, spawnSync } = require('node:child_process');

const preview = path.join(__dirname, '..', 'bin', 'dev-flow-preview');

function get(base, target) {
  const { hostname, port } = new URL(base);
  return new Promise((resolve, reject) => {
    http
      .get({ hostname, port, path: target }, async (response) => {
        const body = (await response.toArray()).join('');
        resolve({ status: response.statusCode, type: response.headers['content-type'], body });
      })
      .on('error', reject);
  });
}

test('serves the mockups on the local machine and nothing outside their folder', async (t) => {
  const project = fs.mkdtempSync(path.join(os.tmpdir(), 'preview-test-'));
  t.after(() => fs.rmSync(project, { recursive: true }));
  const design = path.join(project, '.dev-flow', 'design');
  assert.strictEqual(spawnSync(process.execPath, [preview], { cwd: project }).status, 2);

  fs.mkdirSync(path.join(design, 'tags'), { recursive: true });
  fs.writeFileSync(path.join(design, 'tags', 'index.html'), '<h1>Tags</h1>');
  fs.writeFileSync(path.join(project, '.dev-flow', 'private.md'), 'private');
  fs.symlinkSync(path.join(project, '.dev-flow', 'private.md'), path.join(design, 'link.md'));

  const server = spawn(process.execPath, [preview], { cwd: project });
  t.after(() => server.kill());
  const [output] = await once(server.stdout, 'data');
  const url = output.toString().trim();
  assert.match(url, /^http:\/\/127\.0\.0\.1:\d+\/tags\/$/);

  assert.deepStrictEqual(await get(url, '/tags/'), { status: 200, type: 'text/html; charset=utf-8', body: '<h1>Tags</h1>' });
  for (const target of ['/../private.md', '/%2e%2e/private.md', '/tags/..%2f..%2fprivate.md', '/link.md', '/missing', '/%']) {
    assert.strictEqual((await get(url, target)).status, 404, target);
  }
});
