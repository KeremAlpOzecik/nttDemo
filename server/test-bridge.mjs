// Self-contained verification suite for PitchForge Studio local bridge server.
// Run with: node server/test-bridge.mjs

import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import {
  createBridgeServer,
  extractHistoryText,
  extractJsonObject,
  sanitizeKey,
  sanitizeSlug,
} from './localBridgeServer.mjs';

const tmpBase = fs.mkdtempSync(path.join(os.tmpdir(), 'pitchforge-bridge-test-'));
const storageDir = path.join(tmpBase, 'storage');
const exportBase = path.join(tmpBase, 'exports');
const testDistDir = path.join(tmpBase, 'dist');
fs.mkdirSync(testDistDir, { recursive: true });
fs.writeFileSync(path.join(testDistDir, 'index.html'), '<!doctype html><html><body>PitchForge</body></html>', 'utf8');

const server = createBridgeServer({ distDir: testDistDir, storageDir });
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
const { port } = server.address();
const base = `http://127.0.0.1:${port}`;

try {
  // 1. Health
  const h = await fetch(`${base}/api/health`);
  assert.equal(h.status, 200);
  assert.deepEqual(await h.json(), { ok: true, mode: 'local-bridge' });

  // 2. Default export dir
  const d = await fetch(`${base}/api/default-export-dir`);
  assert.equal(d.status, 200);
  const dj = await d.json();
  assert.ok(dj.path.endsWith('PitchForgeExports'));

  // 3. Host (DNS-rebinding) & Origin security checks
  const badHostStatus = await new Promise((resolve, reject) => {
    const req = http.request(
      { host: '127.0.0.1', port, path: '/api/health', headers: { Host: `attacker.com:${port}` } },
      (res) => {
        res.resume();
        res.on('end', () => resolve(res.statusCode));
      }
    );
    req.on('error', reject);
    req.end();
  });
  assert.equal(badHostStatus, 403, 'DNS-rebinding Host header must return 403');

  const wrongPortOrigin = await fetch(`${base}/api/health`, { headers: { Origin: 'http://127.0.0.1:9999' } });
  assert.equal(wrongPortOrigin.status, 403, 'Wrong-port loopback Origin must return 403');

  const badOrigin = await fetch(`${base}/api/health`, { headers: { Origin: 'https://evil.example' } });
  assert.equal(badOrigin.status, 403);

  const viteOrigin = await fetch(`${base}/api/health`, { headers: { Origin: 'http://localhost:5173' } });
  assert.equal(viteOrigin.status, 200);

  const selfOrigin = await fetch(`${base}/api/health`, { headers: { Origin: `http://127.0.0.1:${port}` } });
  assert.equal(selfOrigin.status, 200);

  // 4. Storage round-trip, overwrite, invalid key, invalid JSON
  const missing = await fetch(`${base}/api/storage/nonexistent_key`);
  assert.equal(missing.status, 200);
  assert.deepEqual(await missing.json(), { data: null });

  const samplePayload = JSON.stringify({ companyName: 'Anadolu Boru A.Ş.', active: true });
  const saveRes = await fetch(`${base}/api/storage/studio_settings`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ jsonData: samplePayload }),
  });
  assert.equal(saveRes.status, 200);
  assert.deepEqual(await saveRes.json(), { ok: true });

  const loadRes = await fetch(`${base}/api/storage/studio_settings`);
  assert.equal(loadRes.status, 200);
  assert.deepEqual(await loadRes.json(), { data: samplePayload });

  const updatedPayload = JSON.stringify({ companyName: 'MedNova Klinik', active: false });
  const overwriteRes = await fetch(`${base}/api/storage/studio_settings`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ jsonData: updatedPayload }),
  });
  assert.equal(overwriteRes.status, 200);
  assert.deepEqual(await (await fetch(`${base}/api/storage/studio_settings`)).json(), { data: updatedPayload });

  for (const badKey of ['..%2Fsecret', 'foo.json', 'a%5Cb']) {
    const r = await fetch(`${base}/api/storage/${badKey}`);
    assert.equal(r.status, 400, `Expected 400 for key ${badKey}`);
  }
  assert.throws(() => sanitizeKey('../secret'));
  assert.throws(() => sanitizeKey(''));

  const badJson = await fetch(`${base}/api/storage/bad_payload`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ jsonData: '{broken' }),
  });
  assert.equal(badJson.status, 400);

  // 5. Export valid nested files
  const expRes = await fetch(`${base}/api/export`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      targetDir: exportBase,
      projectSlug: 'Anadolu Boru A.Ş.',
      files: {
        'package.json': '{"name":"demo"}',
        'src/App.tsx': 'export default function App() { return null; }',
        'src\\components\\Card.tsx': 'export const Card = () => null;',
      },
    }),
  });
  assert.equal(expRes.status, 200);
  const expJson = await expRes.json();
  assert.equal(expJson.filesWritten, 3);
  assert.ok(fs.existsSync(path.join(expJson.outputPath, 'package.json')));
  assert.ok(fs.existsSync(path.join(expJson.outputPath, 'src', 'App.tsx')));
  assert.ok(fs.existsSync(path.join(expJson.outputPath, 'src', 'components', 'Card.tsx')));

  // 6. Export traversal & whitespace rejections (zero partial files)
  const blockedDir = path.join(tmpBase, 'blocked');
  for (const badPath of [
    '../evil.txt',
    '..\\evil.txt',
    'src/../../x.ts',
    'C:\\evil.txt',
    'C:/Windows/win.ini',
    '/etc/passwd',
    '\\\\server\\share\\x.txt',
    'src/bad:ads.txt',
    'src/./App.tsx',
    'src//App.tsx',
    'src/bad\0name.ts',
    'src/trailing.',
    'src/trailing ',
    ' leading/a.ts',
  ]) {
    const r = await fetch(`${base}/api/export`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        targetDir: blockedDir,
        projectSlug: 'safe-app',
        files: {
          'ok.txt': 'should-not-write',
          [badPath]: 'evil',
        },
      }),
    });
    assert.equal(r.status, 400, `Expected 400 for traversal path ${JSON.stringify(badPath)}`);
  }
  assert.equal(fs.existsSync(blockedDir), false, 'Blocked export must not create directory or partial files');

  // 7. open-folder validation
  const badFolder = await fetch(`${base}/api/open-folder`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ path: path.join(tmpBase, 'does-not-exist') }),
  });
  assert.equal(badFolder.status, 400);

  const fileAsFolder = await fetch(`${base}/api/open-folder`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ path: path.join(expJson.outputPath, 'package.json') }),
  });
  assert.equal(fileAsFolder.status, 400);

  // 8. Gemini validation (no secret leakage)
  const noKey = await fetch(`${base}/api/check-gemini`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ apiKey: '   ', model: 'gemini-2.5-flash' }),
  });
  assert.equal(noKey.status, 400);

  const badModel = await fetch(`${base}/api/gemini`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      apiKey: 'AIzaDummyKey123',
      model: 'gemini?key=leak',
      prompt: 'test',
      currentBlueprintJson: '{}',
      history: [{ role: 'model', text: 'Önceki yanıt' }],
    }),
  });
  assert.equal(badModel.status, 400);
  const badModelText = await badModel.text();
  assert.ok(!badModelText.includes('AIzaDummyKey123'));

  // 9. Static dist serving + traversal check
  const idx = await fetch(`${base}/`);
  assert.equal(idx.status, 200);
  assert.ok((idx.headers.get('content-type') || '').includes('text/html'));
  const spaFallback = await fetch(`${base}/projeler/anadolu-boru`);
  assert.equal(spaFallback.status, 200);
  assert.ok((spaFallback.headers.get('content-type') || '').includes('text/html'));
  const travStatic = await fetch(`${base}/..%2fpackage.json`);
  assert.equal(travStatic.status, 403);

  // 10. Helpers check
  assert.equal(extractHistoryText({ role: 'model', text: '  Merhaba  ' }), 'Merhaba');
  assert.equal(extractHistoryText({ role: 'user', content: 'Selam' }), 'Selam');
  assert.equal(extractHistoryText({ role: 'user' }), '');
  assert.equal(sanitizeSlug('   ---   '), 'exported-app');
  assert.equal(sanitizeSlug('..\\..\\escape'), 'escape');
  assert.equal(sanitizeSlug('VeloLojistik 2026'), 'velolojistik-2026');
  assert.ok(extractJsonObject('```json\n{"ok":true}\n```').includes('"ok":true'));
  assert.ok(extractJsonObject('prefix {"a":1} suffix').includes('"a":1'));

  console.log('PASS: server/test-bridge.mjs (10/10 groups)');
} finally {
  await new Promise((resolve) => server.close(resolve));
  fs.rmSync(tmpBase, { recursive: true, force: true });
}
