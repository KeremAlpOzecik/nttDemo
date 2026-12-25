// PitchForge Studio — Zero-Dependency Local Bridge Server (Node 24 ESM)
// Binds strictly to 127.0.0.1, serves built dist/ assets, and mirrors the Tauri v2 IPC API.

import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PROJECT_ROOT = path.resolve(__dirname, '..');
const DEFAULT_DIST_DIR = path.resolve(PROJECT_ROOT, 'dist');
const DEFAULT_ENV_FILE = path.resolve(PROJECT_ROOT, '.env');
const HOST = '127.0.0.1';
const DEFAULT_PORT = Number(process.env.PORT) || 4317;
const MAX_BODY_BYTES = 30 * 1024 * 1024; // 30 MB (supports multimodal audio + export bundles)
const GEMINI_API_BASE = 'https://generativelanguage.googleapis.com/v1beta/models';

const SYSTEM_INSTRUCTION_TR = `Sen PitchForge Studio'nun canlı müşteri sunumu sırasında çalışan uzman AI Ürün Mimarı ve Ön Yüz Tasarım Motorusun.
Görevin: Kullanıcının Türkçe metin veya sesli revizyon talebini analiz edip mevcut AppBlueprint JSON'unu güncellemek ve YALNIZCA geçerli bir JSON nesnesi döndürmektir.

Döndürmen gereken JSON formatı:
{
  "assistantMessage": "Yapılan değişikliklerin kısa, profesyonel ve müşteriye güven veren Türkçe özeti.",
  "transcript": "Sesli girdi varsa kullanıcının söylediklerinin Türkçe metni, yoksa null.",
  "versionLabel": "Kısa sürüm etiketi (ör. Lacivert Kurumsal Tema, Vade Takibi Eklendi)",
  "changeTags": ["En fazla 4 adet kısa etiket"],
  "blueprint": { ...tam ve geçerli AppBlueprint nesnesi... }
}

Kurallar:
- blueprint alanı mevcut şemanın tüm zorunlu alanlarını (appName, clientName, tagline, domainPreview, sector, theme, pages, animationStyle, featuresSummary) eksiksiz korumalıdır.
- Mevcut verileri gereksiz yere silme; yalnızca talep edilen tema, grafik tipi, sayfa, KPI, tablo, uyarı veya hızlı aksiyon güncellemelerini uygula.
- Türkçe kurumsal iş dilini kullan. Gerçekçi sayısal değerler üret.
- Markdown kod bloğu veya JSON dışı metin ekleme; doğrudan saf JSON döndür.`;

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.map': 'application/json; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
};

const VITE_DEV_PORT = 5173;

function isAllowedHost(hostHeader, serverPort) {
  if (typeof hostHeader !== 'string' || !hostHeader.trim()) return false;
  const h = hostHeader.trim().toLowerCase();
  return h === `127.0.0.1:${serverPort}` || h === `localhost:${serverPort}`;
}

function isAllowedOrigin(originHeader, serverPort) {
  if (typeof originHeader !== 'string' || !originHeader.trim()) return false;
  const o = originHeader.trim().toLowerCase();
  return (
    o === `http://127.0.0.1:${serverPort}` ||
    o === `http://localhost:${serverPort}` ||
    o === `http://127.0.0.1:${VITE_DEV_PORT}` ||
    o === `http://localhost:${VITE_DEV_PORT}`
  );
}

export function getStorageDir() {
  if (process.platform === 'win32' && process.env.LOCALAPPDATA) {
    return path.join(process.env.LOCALAPPDATA, 'PitchForgeStudio');
  }
  return path.join(os.homedir(), '.local', 'share', 'PitchForgeStudio');
}

export function getDefaultExportDir() {
  return path.join(os.homedir(), 'PitchForgeExports');
}

export function sanitizeKey(raw) {
  if (typeof raw !== 'string') {
    throw new Error('Depolama anahtarı geçersiz.');
  }
  const trimmed = raw.trim();
  if (!/^[a-zA-Z0-9_-]{1,128}$/.test(trimmed)) {
    throw new Error(`Geçersiz depolama anahtarı: ${trimmed}`);
  }
  return trimmed;
}

export function sanitizeSlug(raw) {
  if (typeof raw !== 'string') return 'exported-app';
  let cleaned = '';
  let prevDash = false;
  for (const ch of raw.trim()) {
    const lower = ch.toLowerCase();
    if (/^[a-z0-9_]$/.test(lower)) {
      cleaned += lower;
      prevDash = false;
    } else if (lower === '-' || /\s/.test(lower)) {
      if (cleaned.length > 0 && !prevDash) {
        cleaned += '-';
        prevDash = true;
      }
    }
  }
  const capped = cleaned.replace(/^[-_]+|[-_]+$/g, '').slice(0, 64).replace(/^[-_]+|[-_]+$/g, '');
  return capped || 'exported-app';
}

export function validateRelativePath(raw) {
  if (typeof raw !== 'string') {
    throw new Error('Dosya yolu metin olmalıdır.');
  }
  if (raw.includes('\0')) {
    throw new Error('Dosya yolu geçersiz null karakteri içeriyor.');
  }
  if (raw !== raw.trim()) {
    throw new Error(`Geçersiz dosya yolu boşluğu: ${raw}`);
  }
  const normalized = raw.replaceAll('\\', '/');
  if (!normalized) {
    throw new Error('Dosya yolu boş olamaz.');
  }
  if (normalized.startsWith('/')) {
    throw new Error(`Mutlak dosya yoluna izin verilmiyor: ${raw}`);
  }
  if (normalized.includes(':')) {
    throw new Error(`Geçersiz karakter veya sürücü öneki: ${raw}`);
  }
  const segments = normalized.split('/');
  for (const seg of segments) {
    if (!seg || seg === '.' || seg === '..') {
      throw new Error(`Güvenli olmayan dosya yolu bileşeni: ${raw}`);
    }
    if (/[<>:"|?*\x00-\x1f]/.test(seg)) {
      throw new Error(`Dosya adında geçersiz karakter: ${raw}`);
    }
    if (seg.endsWith('.') || seg.endsWith(' ')) {
      throw new Error(`Geçersiz dosya yolu son eki: ${raw}`);
    }
  }
  return path.join(...segments);
}

function isInsideDir(candidate, root) {
  const rel = path.relative(root, candidate);
  return rel !== '' && !rel.startsWith('..') && !path.isAbsolute(rel);
}

export function exportWebApp({ targetDir, projectSlug, files }) {
  if (typeof targetDir !== 'string' || !targetDir.trim() || targetDir.includes('\0')) {
    throw new Error('Hedef klasör yolu geçersiz.');
  }
  if (!files || typeof files !== 'object' || Array.isArray(files)) {
    throw new Error('Dışa aktarılacak dosya listesi geçersiz.');
  }
  const entries = Object.entries(files);
  if (entries.length === 0) {
    throw new Error('Dışa aktarılacak dosya listesi boş.');
  }

  // Validate ALL paths before touching the filesystem
  const validated = entries.map(([relPath, content]) => {
    if (typeof content !== 'string') {
      throw new Error(`Dosya içeriği metin olmalıdır: ${relPath}`);
    }
    return [validateRelativePath(relPath), content];
  });

  const slug = sanitizeSlug(projectSlug);
  const outputRoot = path.resolve(targetDir.trim(), slug);
  fs.mkdirSync(outputRoot, { recursive: true });
  const canonicalRoot = fs.realpathSync(outputRoot);

  let filesWritten = 0;
  for (const [safeRel, content] of validated) {
    const fullPath = path.resolve(canonicalRoot, safeRel);
    if (!isInsideDir(fullPath, canonicalRoot)) {
      throw new Error(`Yol geçişi engellendi: ${safeRel}`);
    }
    const parentDir = path.dirname(fullPath);
    fs.mkdirSync(parentDir, { recursive: true });
    const canonicalParent = fs.realpathSync(parentDir);
    if (canonicalParent !== canonicalRoot && !isInsideDir(canonicalParent, canonicalRoot)) {
      throw new Error(`Symlink/yol geçişi engellendi: ${safeRel}`);
    }
    fs.writeFileSync(fullPath, content, 'utf8');
    filesWritten += 1;
  }

  return { outputPath: canonicalRoot, filesWritten };
}

export function saveStudioData(key, jsonData, storageDir = getStorageDir()) {
  const safeKey = sanitizeKey(key);
  if (typeof jsonData !== 'string') {
    throw new Error('Kaydedilecek veri metin olmalıdır.');
  }
  JSON.parse(jsonData); // Ensure valid JSON
  fs.mkdirSync(storageDir, { recursive: true });
  const targetFile = path.join(storageDir, `${safeKey}.json`);
  const tmpFile = path.join(storageDir, `${safeKey}.json.tmp`);
  fs.writeFileSync(tmpFile, jsonData, 'utf8');
  fs.renameSync(tmpFile, targetFile);
}

export function loadStudioData(key, storageDir = getStorageDir()) {
  const safeKey = sanitizeKey(key);
  const targetFile = path.join(storageDir, `${safeKey}.json`);
  if (!fs.existsSync(targetFile)) {
    return null;
  }
  return fs.readFileSync(targetFile, 'utf8');
}

function openFolderInExplorer(folderPath) {
  if (typeof folderPath !== 'string' || !folderPath.trim() || folderPath.includes('\0')) {
    throw new Error('Klasör yolu boş veya geçersiz.');
  }
  const trimmed = folderPath.trim();
  if (!fs.existsSync(trimmed)) {
    throw new Error(`Klasör bulunamadı: ${trimmed}`);
  }
  const canonical = fs.realpathSync(trimmed);
  if (!fs.statSync(canonical).isDirectory()) {
    throw new Error(`Belirtilen yol bir klasör değil: ${trimmed}`);
  }

  if (process.platform === 'win32') {
    const child = spawn('explorer.exe', [canonical], { detached: true, stdio: 'ignore' });
    child.unref();
  } else if (process.platform === 'darwin') {
    const child = spawn('open', [canonical], { detached: true, stdio: 'ignore' });
    child.unref();
  } else {
    const child = spawn('xdg-open', [canonical], { detached: true, stdio: 'ignore' });
    child.unref();
  }
}

function validateApiKey(raw) {
  const key = typeof raw === 'string' ? raw.trim() : '';
  if (!key) {
    throw new Error("Gemini API anahtarı boş olamaz. Ayarlar'dan geçerli bir anahtar girin.");
  }
  if (/[\s\x00-\x1f]/.test(key)) {
    throw new Error('Gemini API anahtarı geçersiz boşluk veya kontrol karakteri içeriyor.');
  }
  return key;
}

function validateModelName(raw) {
  const model = typeof raw === 'string' && raw.trim() ? raw.trim() : 'gemini-2.5-flash';
  if (!/^[a-zA-Z0-9._-]+$/.test(model) || model.includes('..')) {
    throw new Error('Geçersiz Gemini model adı.');
  }
  return model;
}

function redactSecret(msg, secret) {
  const trimmed = typeof secret === 'string' ? secret.trim() : '';
  if (!trimmed) return String(msg);
  return String(msg).split(trimmed).join('[REDACTED]');
}

export function extractHistoryText(item) {
  const rawText = typeof item?.text === 'string' ? item.text : item?.content;
  return typeof rawText === 'string' ? rawText.trim() : '';
}

export function extractJsonObject(raw) {
  const trimmed = typeof raw === 'string' ? raw.trim() : '';
  if (!trimmed) {
    throw new Error('Gemini boş yanıt döndürdü.');
  }
  try {
    JSON.parse(trimmed);
    return trimmed;
  } catch {
    // continue
  }

  const fenceStart = trimmed.indexOf('```');
  if (fenceStart !== -1) {
    const afterFence = trimmed.slice(fenceStart + 3);
    const newlinePos = afterFence.indexOf('\n');
    const body = newlinePos !== -1 ? afterFence.slice(newlinePos + 1) : afterFence;
    const fenceEnd = body.indexOf('```');
    if (fenceEnd !== -1) {
      const candidate = body.slice(0, fenceEnd).trim();
      try {
        JSON.parse(candidate);
        return candidate;
      } catch {
        // continue
      }
    }
  }

  const start = trimmed.indexOf('{');
  const end = trimmed.lastIndexOf('}');
  if (start !== -1 && end > start) {
    const candidate = trimmed.slice(start, end + 1).trim();
    try {
      JSON.parse(candidate);
      return candidate;
    } catch {
      // continue
    }
  }

  throw new Error('Gemini yanıtından geçerli bir JSON nesnesi ayıklanamadı.');
}

/**
 * Minimal zero-dependency .env parser that returns key-value pairs
 * without mutating process.env. Never throws if the file is missing.
 */
export function parseEnvContent(content) {
  const vars = {};
  if (typeof content !== 'string') return vars;
  for (const rawLine of content.split(/\r?\n/)) {
    let line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    if (line.startsWith('export ')) line = line.slice(7).trim();
    const eqIdx = line.indexOf('=');
    if (eqIdx <= 0) continue;
    const key = line.slice(0, eqIdx).trim();
    if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(key)) continue;
    let val = line.slice(eqIdx + 1).trim();
    if (
      (val.startsWith('"') && val.endsWith('"') && val.length >= 2) ||
      (val.startsWith("'") && val.endsWith("'") && val.length >= 2)
    ) {
      val = val.slice(1, -1);
    } else {
      const commentIdx = val.indexOf(' #');
      if (commentIdx !== -1) val = val.slice(0, commentIdx).trim();
    }
    vars[key] = val;
  }
  return vars;
}

export function resolveServerGeminiKey(envFile = DEFAULT_ENV_FILE, env = process.env) {
  let fileVars = {};
  try {
    if (envFile && fs.existsSync(envFile) && fs.statSync(envFile).isFile()) {
      fileVars = parseEnvContent(fs.readFileSync(envFile, 'utf8'));
    }
  } catch {
    // Ignore unreadable .env safely without leaking details
  }
  const candidates = [
    fileVars.GEMINI_API_KEY,
    fileVars.GOOGLE_API_KEY,
    env?.GEMINI_API_KEY,
    env?.GOOGLE_API_KEY,
  ];
  for (const candidate of candidates) {
    if (typeof candidate === 'string' && candidate.trim()) {
      return candidate.trim();
    }
  }
  return '';
}

async function handleGeminiGenerate(body, envFile = DEFAULT_ENV_FILE) {
  const rawKey = typeof body?.apiKey === 'string' && body.apiKey.trim()
    ? body.apiKey
    : resolveServerGeminiKey(envFile);
  const apiKey = validateApiKey(rawKey);
  const model = validateModelName(body?.model);
  const url = `${GEMINI_API_BASE}/${model}:generateContent`;

  const history = Array.isArray(body?.history) ? body.history.slice(-12) : [];
  const contents = [];
  for (const item of history) {
    const text = extractHistoryText(item);
    if (!text) continue;
    contents.push({
      role: item.role === 'assistant' || item.role === 'model' ? 'model' : 'user',
      parts: [{ text }],
    });
  }

  const promptStr = typeof body?.prompt === 'string' ? body.prompt.trim() : '';
  const hasAudio = typeof body?.audioBase64 === 'string' && body.audioBase64.trim().length > 0;
  const userText =
    `Mevcut AppBlueprint JSON:\n${body?.currentBlueprintJson ?? '{}'}\n\nKullanıcı talebi:\n` +
    (promptStr || (hasAudio
      ? "Ekli ses kaydını Türkçe olarak yazıya dök, talebi anla ve blueprint'i buna göre güncelle."
      : ''));

  const userParts = [{ text: userText }];
  if (hasAudio) {
    const mime = typeof body?.audioMimeType === 'string' && body.audioMimeType.trim()
      ? body.audioMimeType.trim()
      : 'audio/webm';
    userParts.push({
      inlineData: {
        mimeType: mime,
        data: body.audioBase64.trim(),
      },
    });
  }
  contents.push({ role: 'user', parts: userParts });

  let resp;
  try {
    resp = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': apiKey,
      },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: SYSTEM_INSTRUCTION_TR }] },
        contents,
        generationConfig: {
          responseMimeType: 'application/json',
          temperature: 0.55,
        },
      }),
      signal: AbortSignal.timeout(90_000),
    });
  } catch (err) {
    throw new Error(redactSecret(`Gemini bağlantı hatası: ${err?.message || err}`, apiKey));
  }

  const text = await resp.text();
  if (!resp.ok) {
    let detail = `HTTP ${resp.status}`;
    try {
      const errJson = JSON.parse(text);
      if (errJson?.error?.message) detail = errJson.error.message;
    } catch {
      // ignore parse failure
    }
    throw new Error(redactSecret(`Gemini API hatası (${resp.status}): ${detail}`, apiKey));
  }

  let data;
  try {
    data = JSON.parse(text);
  } catch (err) {
    throw new Error(redactSecret(`Gemini JSON yanıt hatası: ${err?.message || err}`, apiKey));
  }

  const parts = data?.candidates?.[0]?.content?.parts;
  const rawText = Array.isArray(parts)
    ? parts.map((p) => (typeof p?.text === 'string' ? p.text : '')).join('\n')
    : '';
  if (!rawText.trim()) {
    const reason = data?.promptFeedback?.blockReason;
    if (reason) throw new Error(`Gemini isteği engellendi: ${reason}`);
    throw new Error('Gemini yanıtında metin içeriği bulunamadı.');
  }

  const parsed = JSON.parse(extractJsonObject(rawText));
  const assistantMessage =
    typeof parsed.assistantMessage === 'string'
      ? parsed.assistantMessage
      : 'Prototip başarıyla güncellendi.';
  const transcript =
    typeof parsed.transcript === 'string' && parsed.transcript.trim()
      ? parsed.transcript.trim()
      : null;
  const versionLabel =
    typeof parsed.versionLabel === 'string' && parsed.versionLabel.trim()
      ? parsed.versionLabel.trim()
      : 'AI Revizyonu';
  const changeTags = Array.isArray(parsed.changeTags)
    ? parsed.changeTags.filter((t) => typeof t === 'string' && t.trim()).map((t) => t.trim()).slice(0, 6)
    : [];

  let blueprintJson;
  if (parsed.blueprint && typeof parsed.blueprint === 'object' && !Array.isArray(parsed.blueprint)) {
    blueprintJson = JSON.stringify(parsed.blueprint);
  } else if (typeof parsed.blueprint === 'string') {
    blueprintJson = extractJsonObject(parsed.blueprint);
  } else if (typeof parsed.blueprintJson === 'string') {
    blueprintJson = extractJsonObject(parsed.blueprintJson);
  } else if (parsed.pages && parsed.theme) {
    blueprintJson = JSON.stringify(parsed);
  } else {
    throw new Error('Gemini yanıtında blueprint alanı bulunamadı.');
  }

  return { assistantMessage, transcript, versionLabel, changeTags, blueprintJson };
}

async function handleCheckGemini(body, envFile = DEFAULT_ENV_FILE) {
  const rawKey = typeof body?.apiKey === 'string' && body.apiKey.trim()
    ? body.apiKey
    : resolveServerGeminiKey(envFile);
  const apiKey = validateApiKey(rawKey);
  const model = validateModelName(body?.model);
  const url = `${GEMINI_API_BASE}/${model}:generateContent`;

  let resp;
  try {
    resp = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': apiKey,
      },
      body: JSON.stringify({
        contents: [{ role: 'user', parts: [{ text: 'Yanıt olarak yalnızca: BAGLANTI_OK' }] }],
        generationConfig: { temperature: 0.0, maxOutputTokens: 16 },
      }),
      signal: AbortSignal.timeout(20_000),
    });
  } catch (err) {
    throw new Error(redactSecret(`Gemini bağlantı testi başarısız: ${err?.message || err}`, apiKey));
  }

  const text = await resp.text();
  if (!resp.ok) {
    let detail = `HTTP ${resp.status}`;
    try {
      const errJson = JSON.parse(text);
      if (errJson?.error?.message) detail = errJson.error.message;
    } catch {
      // ignore parse failure
    }
    throw new Error(redactSecret(`Bağlantı reddedildi (${resp.status}): ${detail}`, apiKey));
  }

  return { message: `Bağlantı başarılı (${model})` };
}

function sendJson(res, status, payload, extraHeaders = {}) {
  const body = JSON.stringify(payload);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'no-referrer',
    'Cache-Control': 'no-store',
    ...extraHeaders,
  });
  res.end(body);
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let total = 0;
    const chunks = [];
    req.on('data', (chunk) => {
      total += chunk.length;
      if (total > MAX_BODY_BYTES) {
        req.destroy();
        reject(new Error('İstek gövdesi çok büyük.'));
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      try {
        const raw = Buffer.concat(chunks).toString('utf8');
        resolve(raw ? JSON.parse(raw) : {});
      } catch {
        reject(new Error('Geçersiz JSON istek gövdesi.'));
      }
    });
    req.on('error', () => reject(new Error('İstek okunamadı.')));
  });
}

function serveStaticFile(req, res, pathname, distDir) {
  let decoded;
  try {
    decoded = decodeURIComponent(pathname);
  } catch {
    res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Bad Request');
    return;
  }
  if (decoded.includes('\0')) {
    res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Bad Request');
    return;
  }

  const rootResolved = path.resolve(distDir);
  const relCandidate = decoded.replace(/^\/+/, '');
  const candidate = path.resolve(rootResolved, relCandidate || 'index.html');

  if (candidate !== rootResolved && !isInsideDir(candidate, rootResolved)) {
    res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Forbidden');
    return;
  }

  let fileToServe = candidate;
  const hasFile = fs.existsSync(candidate) && fs.statSync(candidate).isFile();
  if (!hasFile) {
    // SPA fallback to index.html
    const indexHtml = path.join(rootResolved, 'index.html');
    if (fs.existsSync(indexHtml)) {
      fileToServe = indexHtml;
    } else {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('dist/index.html bulunamadı. Önce npm.cmd run build çalıştırın.');
      return;
    }
  }

  const ext = path.extname(fileToServe).toLowerCase();
  const mime = MIME_TYPES[ext] || 'application/octet-stream';
  const cacheControl =
    ext === '.html'
      ? 'no-store'
      : decoded.startsWith('/assets/')
        ? 'public, max-age=31536000, immutable'
        : 'no-cache';

  res.writeHead(200, {
    'Content-Type': mime,
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'no-referrer',
    'Cache-Control': cacheControl,
  });

  if (req.method === 'HEAD') {
    res.end();
    return;
  }
  fs.createReadStream(fileToServe).pipe(res);
}

export function createBridgeServer({
  distDir = DEFAULT_DIST_DIR,
  storageDir = getStorageDir(),
  envFile = DEFAULT_ENV_FILE,
} = {}) {
  const server = http.createServer(async (req, res) => {
    const addr = server.address();
    const serverPort = addr && typeof addr === 'object' ? addr.port : DEFAULT_PORT;

    // DNS-rebinding guard: reject requests with non-loopback or wrong-port Host header
    if (!isAllowedHost(req.headers.host, serverPort)) {
      sendJson(res, 403, { error: 'Forbidden host' });
      return;
    }

    const method = (req.method || 'GET').toUpperCase();
    const parsedUrl = new URL(req.url || '/', `http://${HOST}:${serverPort}`);
    const pathname = parsedUrl.pathname;

    if (pathname.startsWith('/api/')) {
      const origin = req.headers.origin;
      const corsHeaders = {};
      if (origin) {
        if (!isAllowedOrigin(origin, serverPort)) {
          sendJson(res, 403, { error: 'Forbidden origin' });
          return;
        }
        corsHeaders['Access-Control-Allow-Origin'] = origin;
        corsHeaders['Vary'] = 'Origin';
        corsHeaders['Access-Control-Allow-Methods'] = 'GET, POST, OPTIONS';
        corsHeaders['Access-Control-Allow-Headers'] = 'Content-Type';
      }

      if (method === 'OPTIONS') {
        res.writeHead(204, corsHeaders);
        res.end();
        return;
      }

      try {
        if (method === 'GET' && pathname === '/api/health') {
          sendJson(res, 200, { ok: true, mode: 'local-bridge' }, corsHeaders);
          return;
        }

        if (method === 'GET' && pathname === '/api/default-export-dir') {
          sendJson(res, 200, { path: getDefaultExportDir() }, corsHeaders);
          return;
        }

        if (pathname.startsWith('/api/storage/')) {
          const rawKey = decodeURIComponent(pathname.slice('/api/storage/'.length));
          if (method === 'GET') {
            const data = loadStudioData(rawKey, storageDir);
            sendJson(res, 200, { data }, corsHeaders);
            return;
          }
          if (method === 'POST') {
            const body = await readJsonBody(req);
            saveStudioData(rawKey, body?.jsonData, storageDir);
            sendJson(res, 200, { ok: true }, corsHeaders);
            return;
          }
        }

        if (method === 'POST' && pathname === '/api/export') {
          const body = await readJsonBody(req);
          const result = exportWebApp(body || {});
          sendJson(res, 200, result, corsHeaders);
          return;
        }

        if (method === 'POST' && pathname === '/api/open-folder') {
          const body = await readJsonBody(req);
          openFolderInExplorer(body?.path);
          sendJson(res, 200, { ok: true }, corsHeaders);
          return;
        }

        if (method === 'GET' && pathname === '/api/gemini-status') {
          const hasServerKey = Boolean(resolveServerGeminiKey(envFile));
          sendJson(res, 200, { hasServerKey }, corsHeaders);
          return;
        }

        if (method === 'POST' && pathname === '/api/gemini') {
          const body = await readJsonBody(req);
          const result = await handleGeminiGenerate(body, envFile);
          sendJson(res, 200, result, corsHeaders);
          return;
        }

        if (method === 'POST' && pathname === '/api/check-gemini') {
          const body = await readJsonBody(req);
          const result = await handleCheckGemini(body, envFile);
          sendJson(res, 200, result, corsHeaders);
          return;
        }

        sendJson(res, 404, { error: 'API uç noktası bulunamadı.' }, corsHeaders);
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        sendJson(res, 400, { error: message }, corsHeaders);
      }
      return;
    }

    if (method !== 'GET' && method !== 'HEAD') {
      res.writeHead(405, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Method Not Allowed');
      return;
    }

    serveStaticFile(req, res, pathname, distDir);
  });
  return server;
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === path.resolve(__filename);
if (isMain) {
  const server = createBridgeServer();
  server.listen(DEFAULT_PORT, HOST, () => {
    console.log(`[PitchForge Bridge] Ready at http://${HOST}:${DEFAULT_PORT}`);
    console.log(`[PitchForge Bridge] Serving: ${DEFAULT_DIST_DIR}`);
    console.log(`[PitchForge Bridge] Storage: ${getStorageDir()}`);
  });
  server.on('error', (err) => {
    console.error(`[PitchForge Bridge] Failed to start: ${err.message}`);
    process.exit(1);
  });
}
