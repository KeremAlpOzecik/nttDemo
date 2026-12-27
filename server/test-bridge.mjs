// Self-contained verification suite for PitchForge Studio local bridge server.
// Run with: node server/test-bridge.mjs

import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import {
  applyHtmlPatches,
  buildExecutionAttempts,
  buildFreeTierModelChain,
  buildGenerateContents,
  computeAttemptTimeoutMs,
  computeIdleStallTimeoutMs,
  executeGeminiGenerate,
  extractCandidateText,
  extractCurrentHtmlFromBlueprint,
  formatCurrentDateNoteTr,
  formatFinishReasonError,
  getMaxOutputTokensForThinking,
  isAccountDepletedFailure,
  isBillingOrQuotaFailure,
  isHtmlTruncated,
  normalizeReferenceImages,
  normalizeThinkingLevel,
  parseExportFilesEnvelope,
  parseGeminiEnvelope,
  resolveSmartThinkingLevel,
  shouldUsePatchMode,
} from '../api/_geminiCore.mjs';
import {
  buildModelFallbackChain,
  createBridgeServer,
  extractHistoryText,
  extractJsonObject,
  isRetryableStatus,
  parseEnvContent,
  resolveServerGeminiKey,
  sanitizeKey,
  sanitizeSlug,
} from './localBridgeServer.mjs';

const tmpBase = fs.mkdtempSync(path.join(os.tmpdir(), 'pitchforge-bridge-test-'));
const storageDir = path.join(tmpBase, 'storage');
const exportBase = path.join(tmpBase, 'exports');
const testDistDir = path.join(tmpBase, 'dist');
fs.mkdirSync(testDistDir, { recursive: true });
fs.writeFileSync(path.join(testDistDir, 'index.html'), '<!doctype html><html><body>PitchForge</body></html>', 'utf8');

const missingEnvFile = path.join(tmpBase, 'missing.env');
const server = createBridgeServer({ distDir: testDistDir, storageDir, envFile: missingEnvFile });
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

  // 10. Helpers & .env Gemini status check
  assert.equal(extractHistoryText({ role: 'model', text: '  Merhaba  ' }), 'Merhaba');
  assert.equal(extractHistoryText({ role: 'user', content: 'Selam' }), 'Selam');
  assert.equal(extractHistoryText({ role: 'user' }), '');
  assert.equal(sanitizeSlug('   ---   '), 'exported-app');
  assert.equal(sanitizeSlug('..\\..\\escape'), 'escape');
  assert.equal(sanitizeSlug('VeloLojistik 2026'), 'velolojistik-2026');
  assert.ok(extractJsonObject('```json\n{"ok":true}\n```').includes('"ok":true'));
  assert.ok(extractJsonObject('prefix {"a":1} suffix').includes('"a":1'));

  // 11. /api/gemini-status false when unconfigured + .env parsing & fallback without key echo
  const prevGemini = process.env.GEMINI_API_KEY;
  const prevGoogle = process.env.GOOGLE_API_KEY;
  delete process.env.GEMINI_API_KEY;
  delete process.env.GOOGLE_API_KEY;
  try {
    const statusOff = await fetch(`${base}/api/gemini-status`);
    assert.equal(statusOff.status, 200);
    assert.deepEqual(await statusOff.json(), { hasServerKey: false });

    const parsed = parseEnvContent('# comment\n\nexport GEMINI_API_KEY="AIzaQuoted123"\nGOOGLE_API_KEY=\'AIzaGoogle456\'');
    assert.equal(parsed.GEMINI_API_KEY, 'AIzaQuoted123');
    assert.equal(parsed.GOOGLE_API_KEY, 'AIzaGoogle456');

    const secretEnvFile = path.join(tmpBase, 'test.env');
    const secretVal = 'AIzaServerSecret7890';
    fs.writeFileSync(secretEnvFile, `# Test env\n\nGEMINI_API_KEY="${secretVal}"\n`, 'utf8');
    assert.equal(resolveServerGeminiKey(secretEnvFile, {}), secretVal);

    const envServer = createBridgeServer({ distDir: testDistDir, storageDir, envFile: secretEnvFile });
    await new Promise((resolve) => envServer.listen(0, '127.0.0.1', resolve));
    const envPort = envServer.address().port;
    const envBase = `http://127.0.0.1:${envPort}`;
    try {
      const statusOn = await fetch(`${envBase}/api/gemini-status`);
      assert.equal(statusOn.status, 200);
      const statusText = await statusOn.text();
      assert.deepEqual(JSON.parse(statusText), { hasServerKey: true });
      assert.ok(!statusText.includes(secretVal), 'Server key must never appear in /api/gemini-status');

      // Fallback uses server key (passes key check) and fails on invalid model WITHOUT echoing secret
      const fallbackErr = await fetch(`${envBase}/api/gemini`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          apiKey: '',
          model: 'bad?model=x',
          prompt: 'test',
          currentBlueprintJson: '{}',
          history: [],
        }),
      });
      assert.equal(fallbackErr.status, 400);
      const fallbackText = await fallbackErr.text();
      assert.ok(fallbackText.includes('model'), 'Should reach model validation via server key fallback');
      assert.ok(!fallbackText.includes(secretVal), 'Server key must never leak in error response');

      // GOOGLE_API_KEY fallback when GEMINI_API_KEY absent
      const googleEnvFile = path.join(tmpBase, 'google.env');
      fs.writeFileSync(googleEnvFile, "GOOGLE_API_KEY='AIzaGoogleOnly999'\n", 'utf8');
      assert.equal(resolveServerGeminiKey(googleEnvFile, {}), 'AIzaGoogleOnly999');
    } finally {
      await new Promise((resolve) => envServer.close(resolve));
    }
  } finally {
    if (prevGemini !== undefined) process.env.GEMINI_API_KEY = prevGemini;
    if (prevGoogle !== undefined) process.env.GOOGLE_API_KEY = prevGoogle;
  }

  // 12. Model fallback chain, retryable statuses, vercel.json & Vercel api/*.mjs handlers
  assert.deepEqual(buildModelFallbackChain('gemini-4-neon'), [
    'gemini-4-neon',
    'gemini-4-helium',
    'gemini-3.5-flash-lite',
    'gemini-3.6-flash',
    'gemini-3.1-flash-lite',
  ]);
  assert.deepEqual(buildModelFallbackChain('gemini-4-helium'), [
    'gemini-4-helium',
    'gemini-3.5-flash-lite',
    'gemini-3.6-flash',
    'gemini-3.1-flash-lite',
  ]);
  assert.deepEqual(buildModelFallbackChain('gemini-3.5-flash-lite'), [
    'gemini-3.5-flash-lite',
    'gemini-4-helium',
    'gemini-3.6-flash',
    'gemini-3.1-flash-lite',
  ]);
  assert.deepEqual(buildModelFallbackChain(''), [
    'gemini-4-neon',
    'gemini-4-helium',
    'gemini-3.5-flash-lite',
    'gemini-3.6-flash',
    'gemini-3.1-flash-lite',
  ]);
  assert.equal(isRetryableStatus(429), true);
  assert.equal(isRetryableStatus(503), true);
  assert.equal(isRetryableStatus(404), true);
  assert.equal(isRetryableStatus(400), false);
  assert.equal(isRetryableStatus(401), false);
  assert.equal(isRetryableStatus(403), false);

  const projectRoot = path.resolve(import.meta.dirname, '..');
  const vercelCfg = JSON.parse(fs.readFileSync(path.join(projectRoot, 'vercel.json'), 'utf8'));
  assert.equal(vercelCfg.outputDirectory, 'dist');
  assert.ok(Array.isArray(vercelCfg.rewrites) && vercelCfg.rewrites.length >= 1);
  assert.ok(vercelCfg.rewrites[0].source.includes('api/'));

  const [statusMod, geminiMod, checkMod] = await Promise.all([
    import('../api/gemini-status.mjs'),
    import('../api/gemini.mjs'),
    import('../api/check-gemini.mjs'),
  ]);
  assert.equal(typeof statusMod.default, 'function');
  assert.equal(typeof geminiMod.default, 'function');
  assert.equal(typeof checkMod.default, 'function');

  // Verify mock invocation of api/gemini-status.mjs returns strictly boolean (never leaks secret)
  function createMockRes() {
    const headers = {};
    let body = '';
    return {
      statusCode: 0,
      setHeader(k, v) { headers[k.toLowerCase()] = v; },
      end(chunk = '') { body += chunk; },
      get headers() { return headers; },
      get body() { return body; },
    };
  }

  const prevG = process.env.GEMINI_API_KEY;
  const prevGo = process.env.GOOGLE_API_KEY;
  delete process.env.GEMINI_API_KEY;
  delete process.env.GOOGLE_API_KEY;
  try {
    const resOff = createMockRes();
    await statusMod.default({ method: 'GET', headers: { host: 'app.vercel.app' } }, resOff);
    assert.equal(resOff.statusCode, 200);
    assert.deepEqual(JSON.parse(resOff.body), { hasServerKey: false });

    const mockSecret = 'AIzaVercelMockSecret99';
    process.env.GEMINI_API_KEY = mockSecret;
    const resOn = createMockRes();
    await statusMod.default({ method: 'GET', headers: { host: 'app.vercel.app' } }, resOn);
    assert.equal(resOn.statusCode, 200);
    assert.deepEqual(JSON.parse(resOn.body), { hasServerKey: true });
    assert.ok(!resOn.body.includes(mockSecret));

    // Cross-origin rejection
    const resForbidden = createMockRes();
    await statusMod.default(
      { method: 'GET', headers: { host: 'app.vercel.app', origin: 'https://evil.example' } },
      resForbidden
    );
    assert.equal(resForbidden.statusCode, 403);
  } finally {
    if (prevG !== undefined) process.env.GEMINI_API_KEY = prevG;
    else delete process.env.GEMINI_API_KEY;
    if (prevGo !== undefined) process.env.GOOGLE_API_KEY = prevGo;
    else delete process.env.GOOGLE_API_KEY;
  }

  // 13. Large multiline JSON extraction with customHtmlOverlay (<style>, <script>, escaped quotes)
  const htmlDoc = [
    '<!DOCTYPE html>',
    '<html lang="tr">',
    '<head><style>:root { --accent: "#0070f2"; } body { font-family: system-ui; margin: 0; }</style></head>',
    '<body>',
    '<button id="btn" data-label="SAP Eşitle">Sipariş Oluştur</button>',
    '<svg viewBox="0 0 24 24"><path d="M4 12h16"/></svg>',
    '<script>',
    'const msg = "BAPI \\"SO-4500089412\\" hazır {ok: true}";',
    'document.getElementById("btn").addEventListener("click", () => alert(msg));',
    '</script>',
    '</body></html>',
  ].join('\n');

  const bigPayloadObj = {
    assistantMessage: 'SAP bayi portalı hazırlandı.',
    transcript: null,
    versionLabel: 'İlk POC',
    changeTags: ['SAP', 'ATP', 'Sepet'],
    blueprint: {
      appName: 'SAP S/4HANA Bayi Portalı',
      renderMode: 'sandbox',
      recommendedView: 'desktop',
      pocCategory: 'sap-portal',
      customHtmlOverlay: htmlDoc.repeat(4),
    },
  };
  const bigJsonRaw = JSON.stringify(bigPayloadObj, null, 2);
  const extractedRaw = extractJsonObject(bigJsonRaw);
  const parsedRaw = JSON.parse(extractedRaw);
  assert.equal(parsedRaw.blueprint.renderMode, 'sandbox');
  assert.ok(parsedRaw.blueprint.customHtmlOverlay.includes('<style>'));
  assert.ok(parsedRaw.blueprint.customHtmlOverlay.includes('<script>'));
  assert.ok(parsedRaw.blueprint.customHtmlOverlay.includes('data-label="SAP Eşitle"'));

  const bigFenced = `İşte yeni POC:\n\`\`\`json\n${bigJsonRaw}\n\`\`\`\nTamamlandı.`;
  const parsedFenced = JSON.parse(extractJsonObject(bigFenced));
  assert.equal(parsedFenced.blueprint.customHtmlOverlay.length, htmlDoc.repeat(4).length);

  // 14. Gemini 4 thinking-part filtering, delimited envelope parser & vercel.json functions timeout
  assert.equal(vercelCfg.fluid, true);
  assert.equal(vercelCfg.functions?.['api/gemini.mjs']?.maxDuration, 300);
  assert.equal(vercelCfg.functions?.['api/gemini-stream.mjs']?.maxDuration, 300);
  assert.equal(vercelCfg.functions?.['api/export-ai.mjs']?.maxDuration, 300);
  assert.equal(vercelCfg.functions?.['api/check-gemini.mjs']?.maxDuration, 60);

  const thinkingResp = {
    candidates: [{
      content: {
        parts: [
          { thought: true, text: '{"debug":"internal reasoning should be skipped"}' },
          {
            text: [
              '<<<META>>>',
              '{"assistantMessage":"Azercell mor tema hazır.","transcript":"Mor yap","versionLabel":"Azercell Mor","changeTags":["Tema","Mobil"],"clientName":"Azercell","recommendedView":"mobile","pocCategory":"field-mobile","integration":"SAP S/4HANA"}',
              '<<<HTML>>>',
              '<!DOCTYPE html><html lang="tr"><head><style>:root{--p:#6b21a8}</style></head><body><h1>Azercell</h1><script>const x = "un\'escaped \\"ok\\" {a:1}";</script></body></html>',
              '<<<END>>>',
            ].join('\n'),
          },
        ],
      },
    }],
  };
  const filteredText = extractCandidateText(thinkingResp);
  assert.ok(!filteredText.includes('internal reasoning should be skipped'));
  const baseBp = JSON.stringify({ appName: 'Base App', sector: 'Telekom', theme: { primary: '#000' } });
  const envParsed = parseGeminiEnvelope(filteredText, baseBp);
  assert.equal(envParsed.assistantMessage, 'Azercell mor tema hazır.');
  assert.equal(envParsed.transcript, 'Mor yap');
  assert.equal(envParsed.versionLabel, 'Azercell Mor');
  assert.deepEqual(envParsed.changeTags, ['Tema', 'Mobil']);
  const mergedBp = JSON.parse(envParsed.blueprintJson);
  assert.equal(mergedBp.renderMode, 'sandbox');
  assert.equal(mergedBp.clientName, 'Azercell');
  assert.equal(mergedBp.sector, 'Telekom');
  assert.equal(mergedBp.integration, 'SAP S/4HANA');
  assert.ok(mergedBp.customHtmlOverlay.includes('<h1>Azercell</h1>'));
  assert.ok(mergedBp.customHtmlOverlay.includes('un\'escaped'));

  // Missing <<<END>>> and fenced ```html block
  const noEnd = parseGeminiEnvelope(
    '<<<META>>>\n{"assistantMessage":"Güncellendi.","versionLabel":"v2"}\n<<<HTML>>>\n```html\n<!DOCTYPE html><html><body>OK</body></html>\n```',
    baseBp
  );
  assert.equal(noEnd.versionLabel, 'v2');
  assert.equal(JSON.parse(noEnd.blueprintJson).customHtmlOverlay, '<!DOCTYPE html><html><body>OK</body></html>');

  // Raw HTML fallback without META envelope
  const rawFallback = parseGeminiEnvelope('Önsöz\n<!DOCTYPE html><html><body>Ham HTML</body></html>\nSon', baseBp);
  assert.equal(JSON.parse(rawFallback.blueprintJson).renderMode, 'sandbox');
  assert.equal(JSON.parse(rawFallback.blueprintJson).customHtmlOverlay, '<!DOCTYPE html><html><body>Ham HTML</body></html>');

  // Legacy JSON fallback
  const legacyJson = parseGeminiEnvelope(
    JSON.stringify({
      assistantMessage: 'Eski format.',
      versionLabel: 'Legacy',
      changeTags: ['JSON'],
      blueprint: { appName: 'LegacyApp', renderMode: 'sandbox' },
    }),
    baseBp
  );
  assert.equal(legacyJson.versionLabel, 'Legacy');
  assert.equal(JSON.parse(legacyJson.blueprintJson).appName, 'LegacyApp');

  // Smart per-attempt timeout budget checks (Fluid Compute 260s deadline)
  assert.equal(computeAttemptTimeoutMs(250_000, true, 'HIGH'), 110_000);
  assert.equal(computeAttemptTimeoutMs(250_000, true, 'MEDIUM'), 55_000);
  assert.equal(computeAttemptTimeoutMs(20_000, true, 'LOW'), 20_000);
  assert.equal(computeAttemptTimeoutMs(21_500, false, 'MEDIUM'), 21_500);
  assert.equal(computeAttemptTimeoutMs(3_000, false, 'LOW'), 15_000);

  // 15. Multimodal reference image normalization (max 3 valid image/* non-empty entries)
  const normImages = normalizeReferenceImages([
    { mimeType: 'IMAGE/JPEG', data: 'IMG1', name: 'ref1.jpg' },
    { mimeType: 'application/pdf', data: 'BAD_MIME' },
    { mimeType: 'image/png', data: '   ' },
    { mimeType: 'image/png', data: 'IMG2' },
    { mimeType: 'image/webp', data: 'IMG3' },
    { mimeType: 'image/png', data: 'IMG4_CAPPED' },
  ]);
  assert.equal(normImages.length, 3);
  assert.deepEqual(
    normImages.map((i) => ({ mimeType: i.mimeType, data: i.data })),
    [
      { mimeType: 'image/jpeg', data: 'IMG1' },
      { mimeType: 'image/png', data: 'IMG2' },
      { mimeType: 'image/webp', data: 'IMG3' },
    ]
  );
  assert.deepEqual(normalizeReferenceImages(null), []);

  // 16. AI custom stack export envelope parser, traversal guard, api/export-ai.mjs & vercel.json timeout
  assert.equal(vercelCfg.functions?.['api/export-ai.mjs']?.maxDuration, 300);
  const exportAiMod = await import('../api/export-ai.mjs');
  assert.equal(typeof exportAiMod.default, 'function');

  const parsedExport = parseExportFilesEnvelope([
    '<<<SUMMARY>>>',
    'JWT güvenlik ve SAP servisi eklendi.',
    '<<<FILE:backend/src/main/java/com/ntt/app/service/OrderService.java>>>',
    'public class OrderService { /* ok */ }',
    '<<<END_FILE>>>',
    '<<<FILE:../evil.txt>>>',
    'SHOULD BE SKIPPED',
    '<<<END_FILE>>>',
    '<<<FILE:C:\\Windows\\evil.txt>>>',
    'SHOULD BE SKIPPED',
    '<<<END_FILE>>>',
    '<<<FILE:/etc/passwd>>>',
    'SHOULD BE SKIPPED',
    '<<<END_FILE>>>',
    '<<<FILE:backend/Dockerfile>>>',
    'FROM eclipse-temurin:21-jre\nCMD ["java", "-jar", "app.jar"]',
  ].join('\n'));
  assert.equal(parsedExport.summary, 'JWT güvenlik ve SAP servisi eklendi.');
  assert.deepEqual(Object.keys(parsedExport.files).sort(), [
    'backend/Dockerfile',
    'backend/src/main/java/com/ntt/app/service/OrderService.java',
  ]);
  assert.ok(parsedExport.files['backend/Dockerfile'].includes('eclipse-temurin:21-jre'));

  // Method guard on api/export-ai.mjs
  const res405 = createMockRes();
  await exportAiMod.default({ method: 'GET', headers: { host: 'app.vercel.app' } }, res405);
  assert.equal(res405.statusCode, 405);

  // 17. Thinking level normalization, api/gemini-stream.mjs & Fluid Compute config
  assert.equal(normalizeThinkingLevel('high'), 'HIGH');
  assert.equal(normalizeThinkingLevel('LOW'), 'LOW');
  assert.equal(normalizeThinkingLevel('invalid'), 'MEDIUM');
  assert.equal(normalizeThinkingLevel(undefined), 'MEDIUM');
  assert.equal(getMaxOutputTokensForThinking('HIGH'), 65536);
  assert.equal(getMaxOutputTokensForThinking('MEDIUM'), 32768);
  assert.equal(getMaxOutputTokensForThinking('LOW'), 24576);
  assert.equal(isHtmlTruncated('<!DOCTYPE html><html><script>const a = 1;'), true);
  assert.equal(isHtmlTruncated('<!DOCTYPE html><html><SCRIPT>const a = 1;'), true);
  assert.equal(isHtmlTruncated('<!DOCTYPE html><html><script>const a = 1;</script></html>'), false);
  assert.equal(isHtmlTruncated('<!DOCTYPE html><html><body>No script</body></html>'), false);
  assert.ok(formatFinishReasonError('MAX_TOKENS', 'gemini-4-helium').includes('token sınırına'));
  assert.ok(formatFinishReasonError('SAFETY', 'gemini-4-helium').includes('güvenlik'));
  assert.equal(formatFinishReasonError('STOP', 'gemini-4-helium'), null);
  assert.equal(computeIdleStallTimeoutMs(false, 250_000, true, 'MEDIUM'), 55_000);
  assert.equal(computeIdleStallTimeoutMs(false, 250_000, true, 'HIGH'), 110_000);
  assert.equal(computeIdleStallTimeoutMs(true, 200_000, true, 'HIGH'), 45_000);
  assert.equal(computeIdleStallTimeoutMs(true, 18_000, true, 'MEDIUM'), 18_000);
  assert.equal(computeIdleStallTimeoutMs(true, 2_000, false, 'LOW'), 5_000);
  const dateNote = formatCurrentDateNoteTr(new Date('2026-12-26T12:00:00Z'));
  assert.ok(dateNote.includes('2026'));
  assert.ok(dateNote.includes('Q4 2026'));

  const streamMod = await import('../api/gemini-stream.mjs');
  assert.equal(typeof streamMod.default, 'function');
  const stream405 = createMockRes();
  await streamMod.default({ method: 'GET', headers: { host: 'app.vercel.app' } }, stream405);
  assert.equal(stream405.statusCode, 405);
  const stream403 = createMockRes();
  await streamMod.default(
    { method: 'POST', headers: { host: 'app.vercel.app', origin: 'https://evil.example' } },
    stream403
  );
  assert.equal(stream403.statusCode, 403);

  // 18. Token-optimal Patch/Diff revision engine & smart adaptive thinking
  const sampleHtml = [
    '<!DOCTYPE html>',
    '<html lang="tr">',
    '<head><style>',
    '  :root { --bg: #ffffff; --primary: #0070f2; }',
    '  body { background: var(--bg); color: #111; }',
    '</style></head>',
    '<body>',
    '  <header><h1>Anadolu Portal</h1></header>',
    '  <main><div class="kpi">₺1.250.000</div></main>',
    '</body></html>',
  ].join('\n');
  const sampleBpJson = JSON.stringify({
    appName: 'Anadolu Portal',
    clientName: 'Anadolu A.Ş.',
    pages: [{ id: 'p1', title: 'Unused' }],
    customHtmlOverlay: sampleHtml,
  });

  // 18a. extractCurrentHtmlFromBlueprint strips pages & HTML from metadata JSON
  const extracted = extractCurrentHtmlFromBlueprint(sampleBpJson);
  assert.equal(extracted.existingHtml, sampleHtml);
  assert.equal('customHtmlOverlay' in extracted.metadataObj, false);
  assert.equal('pages' in extracted.metadataObj, false);
  assert.equal(extracted.metadataObj.clientName, 'Anadolu A.Ş.');

  // 18b. shouldUsePatchMode intent routing
  assert.equal(shouldUsePatchMode({ existingHtml: sampleHtml, prompt: 'Koyu tema yap' }), true);
  assert.equal(shouldUsePatchMode({ existingHtml: sampleHtml, prompt: 'Kart başlığını büyüt' }), true);
  assert.equal(shouldUsePatchMode({ existingHtml: sampleHtml, prompt: 'Sıfırdan yepyeni bir portal tasarla' }), false);
  assert.equal(shouldUsePatchMode({ existingHtml: sampleHtml, prompt: 'Baştan yap' }), false);
  assert.equal(shouldUsePatchMode({ existingHtml: sampleHtml, prompt: 'Koyu tema yap', fromScratch: true }), false);
  assert.equal(shouldUsePatchMode({ existingHtml: sampleHtml, prompt: 'Koyu tema yap', forceFullHtml: true }), false);
  assert.equal(shouldUsePatchMode({ existingHtml: '', prompt: 'Koyu tema yap' }), false);

  // 18c. resolveSmartThinkingLevel saves thinking tokens on targeted patches without hurting quality
  assert.equal(
    resolveSmartThinkingLevel({ requestedLevel: 'MEDIUM', patchMode: true, hasImages: false, prompt: 'Koyu tema yap' }),
    'LOW'
  );
  assert.equal(
    resolveSmartThinkingLevel({ requestedLevel: 'HIGH', patchMode: true, hasImages: false, prompt: 'Koyu tema yap' }),
    'HIGH'
  );
  assert.equal(
    resolveSmartThinkingLevel({ requestedLevel: 'MEDIUM', patchMode: false, hasImages: false, prompt: 'Yeni portal' }),
    'MEDIUM'
  );
  assert.equal(
    resolveSmartThinkingLevel({ requestedLevel: 'MEDIUM', patchMode: true, hasImages: true, prompt: 'Görsele benzet' }),
    'MEDIUM'
  );
  assert.equal(
    resolveSmartThinkingLevel({ requestedLevel: 'MEDIUM', patchMode: true, hasImages: false, prompt: '✨ Parlat' }),
    'MEDIUM'
  );
  assert.equal(
    resolveSmartThinkingLevel({ requestedLevel: 'HIGH', explicitOverride: 'LOW', patchMode: true, prompt: 'Hata düzelt' }),
    'LOW'
  );

  // 18d. applyHtmlPatches exact + fuzzy whitespace-tolerant multi-block + failure detection
  const patchText = [
    '<<<SEARCH>>>',
    ':root { --bg: #ffffff; --primary: #0070f2; }',
    '<<<REPLACE>>>',
    '  :root { --bg: #09090b; --primary: #6366f1; }',
    '<<<END_PATCH>>>',
    '<<<SEARCH>>>',
    '  <header><h1>Anadolu Portal</h1></header>',
    '<<<REPLACE>>>',
    '  <header><h1>Anadolu Koyu Portal</h1></header>',
    '<<<END_PATCH>>>',
  ].join('\n');
  const patchRes = applyHtmlPatches(sampleHtml, patchText);
  assert.equal(patchRes.totalCount, 2);
  assert.equal(patchRes.appliedCount, 2);
  assert.equal(patchRes.failedCount, 0);
  assert.ok(patchRes.html.includes('--bg: #09090b'));
  assert.ok(patchRes.html.includes('Anadolu Koyu Portal'));
  assert.ok(patchRes.html.includes('₺1.250.000'), 'Unchanged sections must stay intact');

  // 18e. parseGeminiEnvelope <<<PATCH>>> success & PATCH_APPLY_FAILED trigger
  const patchEnvelope = [
    '<<<META>>>',
    '{"assistantMessage":"Koyu tema yaması uygulandı.","versionLabel":"Koyu Tema","changeTags":["Koyu Tema"]}',
    '<<<PATCH>>>',
    patchText,
    '<<<END>>>',
  ].join('\n');
  const parsedPatch = parseGeminiEnvelope(patchEnvelope, sampleBpJson);
  assert.equal(parsedPatch.appliedMode, 'patch');
  assert.equal(parsedPatch.patchCount, 2);
  assert.equal(parsedPatch.assistantMessage, 'Koyu tema yaması uygulandı.');
  const patchedBp = JSON.parse(parsedPatch.blueprintJson);
  assert.ok(patchedBp.customHtmlOverlay.includes('--bg: #09090b'));

  assert.throws(
    () =>
      parseGeminiEnvelope(
        '<<<META>>>\n{"assistantMessage":"Test"}\n<<<PATCH>>>\n<<<SEARCH>>>\nNON_EXISTENT_LINE_XYZ\n<<<REPLACE>>>\nX\n<<<END_PATCH>>>\n<<<END>>>',
        sampleBpJson
      ),
    (err) => err && err.code === 'PATCH_APPLY_FAILED'
  );

  // 18f. buildGenerateContents emits unescaped HTML, omits error history, caps history
  const builtPatch = buildGenerateContents({
    prompt: 'Koyu tema yap',
    thinkingLevel: 'MEDIUM',
    currentBlueprintJson: sampleBpJson,
    history: [
      { role: 'user', text: 'msg1' },
      { role: 'assistant', text: 'Uygulanamadı', isError: true },
      { role: 'assistant', text: 'Tamamlandı' },
    ],
  });
  assert.equal(builtPatch.patchMode, true);
  assert.equal(builtPatch.effectiveThinkingLevel, 'LOW');
  const promptPayloadText = builtPatch.contents[builtPatch.contents.length - 1].parts[0].text;
  assert.ok(promptPayloadText.includes('<<<CURRENT_HTML>>>'));
  assert.ok(promptPayloadText.includes('<header><h1>Anadolu Portal</h1></header>'));
  assert.ok(promptPayloadText.includes('HIZLI YAMA'));
  assert.equal(builtPatch.contents.length, 3, 'Error history turn must be filtered out');

  // 19. Automatic Paid -> Free Tier failover (402 short-circuit + Free model chain)
  assert.deepEqual(buildFreeTierModelChain('gemini-4-neon'), [
    'gemini-3.8-flash',
    'gemini-3.5-flash-lite',
    'gemini-4-hydrogen',
    'gemini-3.6-flash',
    'gemini-3.1-flash-lite',
  ]);
  assert.deepEqual(buildFreeTierModelChain('gemini-4-hydrogen'), [
    'gemini-4-hydrogen',
    'gemini-3.8-flash',
    'gemini-3.5-flash-lite',
    'gemini-3.6-flash',
    'gemini-3.1-flash-lite',
  ]);
  assert.equal(isAccountDepletedFailure(402, 'Prepay credits depleted'), true);
  assert.equal(isAccountDepletedFailure(403, 'Monthly spend cap reached'), true);
  assert.equal(isAccountDepletedFailure(403, 'API key not valid'), false);
  assert.equal(isBillingOrQuotaFailure(429, 'Quota exceeded'), true);
  assert.equal(isBillingOrQuotaFailure(401, 'Unauthorized'), false);

  const dualPlan = buildExecutionAttempts({
    requestedModel: 'gemini-4-neon',
    serverKeyOrConfig: { primaryKey: 'PAID_KEY_SECRET_1', freeKey: 'FREE_KEY_SECRET_2' },
  });
  assert.equal(dualPlan.attempts[0].tier, 'paid');
  assert.equal(dualPlan.attempts[0].model, 'gemini-4-neon');
  const firstFree = dualPlan.attempts.find((a) => a.tier === 'free');
  assert.ok(firstFree);
  assert.equal(firstFree.model, 'gemini-3.8-flash');

  // Mock fetch: first call (Paid key) returns 402 -> must short-circuit straight to Free key (only 2 total calls!)
  const origFetch = globalThis.fetch;
  const seenCalls = [];
  globalThis.fetch = async (url, init) => {
    seenCalls.push({ url: String(url), key: init?.headers?.['x-goog-api-key'] });
    if (init?.headers?.['x-goog-api-key'] === 'PAID_KEY_SECRET_1') {
      return new Response(
        JSON.stringify({ error: { message: 'Prepay credits depleted' } }),
        { status: 402, headers: { 'Content-Type': 'application/json' } }
      );
    }
    return new Response(
      JSON.stringify({
        candidates: [
          {
            finishReason: 'STOP',
            content: {
              parts: [
                {
                  text: '<<<META>>>\n{"assistantMessage":"Ücretsiz yedek ile üretildi."}\n<<<HTML>>>\n<!DOCTYPE html><html><body>OK</body></html>\n<<<END>>>',
                },
              ],
            },
          },
        ],
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
    );
  };
  try {
    const failoverRes = await executeGeminiGenerate(
      {
        prompt: 'Yeni portal tasarla',
        model: 'gemini-4-neon',
        fromScratch: true,
        currentBlueprintJson: '{}',
      },
      { primaryKey: 'PAID_KEY_SECRET_1', freeKey: 'FREE_KEY_SECRET_2' }
    );
    assert.equal(seenCalls.length, 2, '402 on paid key must immediately short-circuit to free key');
    assert.equal(seenCalls[0].key, 'PAID_KEY_SECRET_1');
    assert.ok(seenCalls[0].url.includes('gemini-4-neon'));
    assert.equal(seenCalls[1].key, 'FREE_KEY_SECRET_2');
    assert.ok(seenCalls[1].url.includes('gemini-3.8-flash'));
    assert.equal(failoverRes.usedModel, 'gemini-3.8-flash');
    assert.equal(failoverRes.usedTier, 'free');
    assert.equal(failoverRes.assistantMessage, 'Ücretsiz yedek ile üretildi.');
  } finally {
    globalThis.fetch = origFetch;
  }

  console.log('PASS: server/test-bridge.mjs (19/19 groups)');
} finally {
  await new Promise((resolve) => server.close(resolve));
  fs.rmSync(tmpBase, { recursive: true, force: true });
}
