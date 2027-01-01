import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import app from '../server.js';
import { buildApp } from '../scripts/build.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');

test('vercel.json uses native Express entrypoint without outputDirectory: dist or conflicting rewrites', () => {
  const raw = fs.readFileSync(path.join(ROOT_DIR, 'vercel.json'), 'utf8');
  const config = JSON.parse(raw);

  assert.equal(config.buildCommand, 'npm run build');
  assert.equal(config.outputDirectory, undefined);
  assert.equal(config.rewrites, undefined);
  assert.equal(config.functions, undefined);
  assert.ok(Array.isArray(config.headers) && config.headers.length >= 1);
});

test('buildApp verifies Express entrypoint, removes legacy dist/, mirrors src/assets, and generates SPA fallback', () => {
  const result = buildApp();
  assert.equal(result.entrypoint, path.join(ROOT_DIR, 'server.js'));
  assert.ok(result.mirroredAssetsCount > 10);
  assert.equal(fs.existsSync(path.join(ROOT_DIR, 'dist')), false);
  assert.equal(
    fs.existsSync(path.join(ROOT_DIR, 'public', 'src', 'assets', 'images', 'women_prod_loafers_1795791116553.jpg')),
    true
  );
  assert.equal(fs.existsSync(path.join(ROOT_DIR, 'server', 'spa-shell.generated.js')), true);
});

test('Express app serves health, API config, SPA routes, static assets, and blocks .test.js files', async () => {
  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  try {
    const port = server.address().port;
    const base = `http://127.0.0.1:${port}`;

    const healthRes = await fetch(`${base}/health`);
    assert.equal(healthRes.status, 200);
    assert.deepEqual(await healthRes.json(), { ok: true });

    const cfgRes = await fetch(`${base}/api/store-config`);
    assert.equal(cfgRes.status, 200);
    const cfgJson = await cfgRes.json();
    assert.equal(cfgJson.brandName, 'Maison Atelier');
    assert.equal(typeof cfgJson.demoMode, 'boolean');

    const rootRes = await fetch(`${base}/`);
    assert.equal(rootRes.status, 200);
    const rootHtml = await rootRes.text();
    assert.ok(rootHtml.includes('Maison Atelier'));

    const accountRes = await fetch(`${base}/account`);
    assert.equal(accountRes.status, 200);
    const accountHtml = await accountRes.text();
    assert.ok(accountHtml.includes('Maison Atelier'));

    const assetRes = await fetch(`${base}/src/assets/images/women_prod_loafers_1795791116553.jpg`);
    assert.equal(assetRes.status, 200);

    const blockedTestRes = await fetch(`${base}/catalog.test.js`);
    assert.equal(blockedTestRes.status, 404);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});
