import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import { fileURLToPath } from 'node:url';
import handler, { normalizeVercelRequestUrl } from './index.js';
import { buildStaticBundle } from '../scripts/build.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');

test('normalizeVercelRequestUrl restores rewritten Vercel API and health paths while keeping query parameters', () => {
  assert.equal(normalizeVercelRequestUrl('/api/index.js?__vercel_path=store-config'), '/api/store-config');
  assert.equal(
    normalizeVercelRequestUrl('/api/index.js?__vercel_path=products&edition=women&page=2'),
    '/api/products?edition=women&page=2'
  );
  assert.equal(normalizeVercelRequestUrl('/api/index.js?__vercel_path=health'), '/health');
  assert.equal(normalizeVercelRequestUrl('/api/looks?edition=men'), '/api/looks?edition=men');
});

test('buildStaticBundle emits dist/ with index.html, src/assets/images, and excludes test/critique files', () => {
  const result = buildStaticBundle();
  assert.ok(result.totalFiles > 20);
  assert.equal(fs.existsSync(path.join(ROOT_DIR, 'dist', 'index.html')), true);
  assert.equal(fs.existsSync(path.join(ROOT_DIR, 'dist', 'styles.css')), true);
  assert.equal(
    fs.existsSync(path.join(ROOT_DIR, 'dist', 'src', 'assets', 'images', 'women_prod_loafers_1795791116553.jpg')),
    true
  );
  assert.equal(fs.existsSync(path.join(ROOT_DIR, 'dist', 'catalog.test.js')), false);
  assert.equal(fs.existsSync(path.join(ROOT_DIR, 'dist', 'assets', 'aistudio')), false);
});

test('Vercel serverless handler serves /health and /api/store-config through Express without listening', async () => {
  const server = http.createServer((req, res) => handler(req, res));
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  try {
    const port = server.address().port;
    const healthRes = await fetch(`http://127.0.0.1:${port}/api/index.js?__vercel_path=health`);
    assert.equal(healthRes.status, 200);
    const healthJson = await healthRes.json();
    assert.deepEqual(healthJson, { ok: true });

    const cfgRes = await fetch(`http://127.0.0.1:${port}/api/index.js?__vercel_path=store-config`);
    assert.equal(cfgRes.status, 200);
    const cfgJson = await cfgRes.json();
    assert.equal(cfgJson.brandName, 'Maison Atelier');
    assert.equal(typeof cfgJson.demoMode, 'boolean');
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});
