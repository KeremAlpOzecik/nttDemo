export type RuntimeMode = 'tauri' | 'local-bridge' | 'browser';

export interface GeminiHistoryEntry {
  role: 'user' | 'model' | 'assistant' | 'system';
  text: string;
}

export interface GeminiImagePayload {
  mimeType: string;
  data: string;
  name?: string;
}

export interface GeminiBlueprintRequest {
  apiKey: string;
  model: string;
  thinkingLevel?: 'LOW' | 'MEDIUM' | 'HIGH';
  thinkingLevelOverride?: 'LOW' | 'MEDIUM' | 'HIGH';
  fromScratch?: boolean;
  prompt: string;
  currentBlueprintJson: string;
  history: GeminiHistoryEntry[];
  audioBase64?: string;
  audioMimeType?: string;
  images?: GeminiImagePayload[];
}

export interface GeminiBlueprintResponse {
  assistantMessage: string;
  transcript: string;
  versionLabel: string;
  changeTags: string[];
  blueprintJson: string;
  usedModel?: string;
  usedTier?: 'paid' | 'free' | 'user';
  appliedMode?: 'patch' | 'full';
  patchCount?: number;
}

export interface GeminiStatusResponse {
  available: boolean;
  hasServerKey: boolean;
}

export interface ExportWebAppRequest {
  targetDir: string;
  projectSlug: string;
  files: Record<string, string>;
}

export interface ExportWebAppResponse {
  outputPath: string;
  filesWritten: number;
}

export const DEFAULT_GEMINI_MODEL = 'gemini-4-neon';
const FALLBACK_MODELS = ['gemini-4-helium', 'gemini-3.5-flash-lite', 'gemini-3.6-flash', 'gemini-3.1-flash-lite'];
const STORAGE_PREFIX = 'pitchforge_studio_v1:';

let cachedMode: RuntimeMode | null = null;
let modeDetectionPromise: Promise<RuntimeMode> | null = null;
let cachedGeminiStatus: GeminiStatusResponse | null = null;
let geminiStatusPromise: Promise<GeminiStatusResponse> | null = null;

export function isTauriEnvironment(): boolean {
  return typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;
}

export function getRuntimeMode(): RuntimeMode {
  if (isTauriEnvironment()) return 'tauri';
  return cachedMode ?? 'browser';
}

export function canExportToDisk(): boolean {
  const mode = getRuntimeMode();
  return mode === 'tauri' || mode === 'local-bridge';
}

export function buildModelFallbackChain(requestedModel?: string): string[] {
  const first = (requestedModel ?? '').trim() || DEFAULT_GEMINI_MODEL;
  const seen = new Set<string>();
  const chain: string[] = [];
  for (const m of [first, ...FALLBACK_MODELS]) {
    if (m && !seen.has(m)) {
      seen.add(m);
      chain.push(m);
    }
  }
  return chain;
}

function redactSecret(text: string, secret: string): string {
  const trimmed = secret.trim();
  if (!trimmed || trimmed.length < 6) return text;
  return text.split(trimmed).join('[REDACTED]');
}

function isRetryableStatus(status: number): boolean {
  return status === 429 || status === 503 || status === 404;
}

/* ── Zero-dependency pure-JS ZIP writer (STORE + IEEE CRC32 + UTF-8) ── */
const CRC32_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[i] = c >>> 0;
  }
  return table;
})();

function crc32(bytes: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    c = CRC32_TABLE[(c ^ bytes[i]!) & 0xff]! ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function buildZipBlob(files: Record<string, string>): Blob {
  const enc = new TextEncoder();
  const now = new Date();
  const dosTime =
    ((now.getHours() & 0x1f) << 11) |
    ((now.getMinutes() & 0x3f) << 5) |
    ((Math.floor(now.getSeconds() / 2) & 0x1f));
  const dosDate =
    (((Math.max(1980, now.getFullYear()) - 1980) & 0x7f) << 9) |
    (((now.getMonth() + 1) & 0x0f) << 5) |
    (now.getDate() & 0x1f);

  const chunks: Uint8Array[] = [];
  const centralEntries: Uint8Array[] = [];
  let offset = 0;

  for (const [rawPath, content] of Object.entries(files)) {
    const cleanName = rawPath.replace(/\\/g, '/').replace(/^\/+/, '');
    if (!cleanName || cleanName.includes('..')) continue;
    const nameBytes = enc.encode(cleanName);
    const dataBytes = enc.encode(content);
    const crc = crc32(dataBytes);
    const size = dataBytes.length;

    const local = new Uint8Array(30 + nameBytes.length);
    const lv = new DataView(local.buffer);
    lv.setUint32(0, 0x04034b50, true); // Local file header signature
    lv.setUint16(4, 20, true); // Version needed
    lv.setUint16(6, 0x0800, true); // UTF-8 filename flag
    lv.setUint16(8, 0, true); // Method: STORE
    lv.setUint16(10, dosTime, true);
    lv.setUint16(12, dosDate, true);
    lv.setUint32(14, crc, true);
    lv.setUint32(18, size, true);
    lv.setUint32(22, size, true);
    lv.setUint16(26, nameBytes.length, true);
    lv.setUint16(28, 0, true);
    local.set(nameBytes, 30);

    chunks.push(local, dataBytes);

    const central = new Uint8Array(46 + nameBytes.length);
    const cv = new DataView(central.buffer);
    cv.setUint32(0, 0x02014b50, true); // Central directory header
    cv.setUint16(4, 20, true); // Version made by
    cv.setUint16(6, 20, true); // Version needed
    cv.setUint16(8, 0x0800, true); // UTF-8 flag
    cv.setUint16(10, 0, true); // Method: STORE
    cv.setUint16(12, dosTime, true);
    cv.setUint16(14, dosDate, true);
    cv.setUint32(16, crc, true);
    cv.setUint32(20, size, true);
    cv.setUint32(24, size, true);
    cv.setUint16(28, nameBytes.length, true);
    cv.setUint16(30, 0, true);
    cv.setUint16(32, 0, true);
    cv.setUint16(34, 0, true);
    cv.setUint16(36, 0, true);
    cv.setUint32(38, 0, true);
    cv.setUint32(42, offset, true);
    central.set(nameBytes, 46);
    centralEntries.push(central);

    offset += local.length + dataBytes.length;
  }

  const centralOffset = offset;
  let centralSize = 0;
  for (const c of centralEntries) {
    chunks.push(c);
    centralSize += c.length;
  }

  const eocd = new Uint8Array(22);
  const ev = new DataView(eocd.buffer);
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(4, 0, true);
  ev.setUint16(6, 0, true);
  ev.setUint16(8, centralEntries.length, true);
  ev.setUint16(10, centralEntries.length, true);
  ev.setUint32(12, centralSize, true);
  ev.setUint32(16, centralOffset, true);
  ev.setUint16(20, 0, true);
  chunks.push(eocd);

  return new Blob(chunks as BlobPart[], { type: 'application/zip' });
}

export async function detectRuntimeMode(): Promise<RuntimeMode> {
  if (isTauriEnvironment()) {
    cachedMode = 'tauri';
    return 'tauri';
  }
  if (cachedMode !== null) {
    return cachedMode;
  }
  if (!modeDetectionPromise) {
    modeDetectionPromise = (async () => {
      if (typeof window === 'undefined' || typeof fetch === 'undefined') {
        cachedMode = 'browser';
        return 'browser';
      }
      try {
        const controller = new AbortController();
        const timeout = window.setTimeout(() => controller.abort(), 900);
        const res = await fetch('/api/health', {
          method: 'GET',
          headers: { Accept: 'application/json' },
          signal: controller.signal,
        });
        window.clearTimeout(timeout);
        if (res.ok) {
          const ct = res.headers.get('content-type') ?? '';
          if (ct.includes('application/json')) {
            const data = (await res.json()) as { ok?: boolean; mode?: string };
            if (data?.ok === true && data?.mode === 'local-bridge') {
              cachedMode = 'local-bridge';
              return 'local-bridge';
            }
          }
        }
      } catch {
        // Pure browser / hosted static mode
      }
      cachedMode = 'browser';
      return 'browser';
    })();
  }
  return modeDetectionPromise;
}

export async function invokeGetGeminiStatus(): Promise<GeminiStatusResponse> {
  if (isTauriEnvironment()) {
    return { available: false, hasServerKey: false };
  }
  if (cachedGeminiStatus !== null) {
    return cachedGeminiStatus;
  }
  if (!geminiStatusPromise) {
    geminiStatusPromise = (async () => {
      if (typeof window === 'undefined' || typeof fetch === 'undefined') {
        cachedGeminiStatus = { available: false, hasServerKey: false };
        return cachedGeminiStatus;
      }
      try {
        const controller = new AbortController();
        const timeout = window.setTimeout(() => controller.abort(), 1400);
        const res = await fetch('/api/gemini-status', {
          method: 'GET',
          headers: { Accept: 'application/json' },
          signal: controller.signal,
        });
        window.clearTimeout(timeout);
        if (res.ok) {
          const ct = res.headers.get('content-type') ?? '';
          if (ct.includes('application/json')) {
            const data = (await res.json()) as { hasServerKey?: unknown };
            if (typeof data?.hasServerKey === 'boolean') {
              cachedGeminiStatus = { available: true, hasServerKey: data.hasServerKey };
              return cachedGeminiStatus;
            }
          }
        }
      } catch {
        // No server Gemini proxy available
      }
      cachedGeminiStatus = { available: false, hasServerKey: false };
      return cachedGeminiStatus;
    })();
  }
  return geminiStatusPromise;
}

async function tauriInvoke<T>(cmd: string, args?: Record<string, unknown>): Promise<T> {
  const { invoke } = await import('@tauri-apps/api/core');
  return invoke<T>(cmd, args);
}

async function bridgeJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      ...(init?.headers ?? {}),
    },
  });

  if (!res.ok) {
    let message = `Sunucu hatası (${res.status})`;
    try {
      const errData = (await res.json()) as {
        error?: string | { message?: string; code?: string };
        message?: string;
      };
      if (typeof errData?.error === 'string' && errData.error.trim()) {
        message = errData.error.trim();
      } else if (
        errData?.error &&
        typeof errData.error === 'object' &&
        typeof errData.error.message === 'string' &&
        errData.error.message.trim()
      ) {
        message = errData.error.message.trim();
      } else if (typeof errData?.message === 'string' && errData.message.trim()) {
        message = errData.message.trim();
      }
    } catch {
      const text = await res.text().catch(() => '');
      if (text.trim()) message = text.slice(0, 220);
    }
    throw new Error(message);
  }

  return (await res.json()) as T;
}

function sanitizeJsonText(raw: string): string {
  const trimmed = raw.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenced && fenced[1]) return fenced[1].trim();
  const firstBrace = trimmed.indexOf('{');
  const lastBrace = trimmed.lastIndexOf('}');
  if (firstBrace >= 0 && lastBrace > firstBrace) {
    return trimmed.slice(firstBrace, lastBrace + 1);
  }
  return trimmed;
}

function stripHtmlFence(raw: string): string {
  const trimmed = raw.trim();
  const fenced = trimmed.match(/```(?:html)?\s*([\s\S]*?)```/i);
  if (fenced?.[1]) return fenced[1].trim();
  return trimmed;
}

function parseGeminiEnvelope(
  rawText: string,
  fallbackBlueprintJson: string,
  usedModel?: string
): GeminiBlueprintResponse {
  let fallbackObj: Record<string, unknown> = {};
  try {
    fallbackObj = JSON.parse(fallbackBlueprintJson) as Record<string, unknown>;
  } catch {
    fallbackObj = {};
  }

  // Strategy 1: <<<META>>> ... <<<HTML>>> ... <<<END>>>
  const metaMarker = '<<<META>>>';
  const htmlMarker = '<<<HTML>>>';
  const endMarker = '<<<END>>>';
  const metaIdx = rawText.indexOf(metaMarker);
  const htmlIdx = rawText.indexOf(htmlMarker);

  if (metaIdx >= 0 && htmlIdx > metaIdx) {
    const metaRaw = rawText.slice(metaIdx + metaMarker.length, htmlIdx).trim();
    const afterHtml = rawText.slice(htmlIdx + htmlMarker.length);
    const endIdx = afterHtml.indexOf(endMarker);
    const htmlRaw = stripHtmlFence(endIdx >= 0 ? afterHtml.slice(0, endIdx) : afterHtml);

    let meta: Record<string, unknown> = {};
    try {
      meta = JSON.parse(sanitizeJsonText(metaRaw)) as Record<string, unknown>;
    } catch {
      meta = {};
    }

    const mergedBlueprint = {
      ...fallbackObj,
      ...(typeof meta.appName === 'string' && meta.appName ? { appName: meta.appName } : {}),
      ...(typeof meta.clientName === 'string' && meta.clientName ? { clientName: meta.clientName } : {}),
      ...(typeof meta.tagline === 'string' ? { tagline: meta.tagline } : {}),
      ...(typeof meta.domainPreview === 'string' && meta.domainPreview
        ? { domainPreview: meta.domainPreview }
        : {}),
      ...(typeof meta.sector === 'string' && meta.sector ? { sector: meta.sector } : {}),
      ...(meta.recommendedView === 'desktop' || meta.recommendedView === 'mobile'
        ? { recommendedView: meta.recommendedView }
        : {}),
      ...(typeof meta.pocCategory === 'string' ? { pocCategory: meta.pocCategory } : {}),
      ...(typeof meta.integration === 'string' ? { integration: meta.integration } : {}),
      renderMode: 'sandbox',
      customHtmlOverlay: htmlRaw,
    };

    return {
      assistantMessage:
        typeof meta.assistantMessage === 'string' && meta.assistantMessage.trim()
          ? meta.assistantMessage.trim()
          : 'Prototip güncellendi.',
      transcript: typeof meta.transcript === 'string' ? meta.transcript.trim() : '',
      versionLabel:
        typeof meta.versionLabel === 'string' && meta.versionLabel.trim()
          ? meta.versionLabel.trim()
          : 'AI Revizyon',
      changeTags: Array.isArray(meta.changeTags)
        ? meta.changeTags.filter((x): x is string => typeof x === 'string').slice(0, 4)
        : ['Güncellendi'],
      blueprintJson: JSON.stringify(mergedBlueprint),
      usedModel,
    };
  }

  // Strategy 2: Legacy JSON response
  try {
    const cleaned = sanitizeJsonText(rawText);
    const parsed = JSON.parse(cleaned) as Record<string, unknown>;
    const rawBlueprint = parsed.blueprintJson ?? parsed.blueprint;
    const blueprintJson =
      typeof rawBlueprint === 'string'
        ? sanitizeJsonText(rawBlueprint)
        : rawBlueprint
          ? JSON.stringify(rawBlueprint)
          : fallbackBlueprintJson;

    return {
      assistantMessage:
        typeof parsed.assistantMessage === 'string' && parsed.assistantMessage.trim()
          ? parsed.assistantMessage.trim()
          : 'Prototip güncellendi.',
      transcript: typeof parsed.transcript === 'string' ? parsed.transcript.trim() : '',
      versionLabel:
        typeof parsed.versionLabel === 'string' && parsed.versionLabel.trim()
          ? parsed.versionLabel.trim()
          : 'AI Revizyon',
      changeTags: Array.isArray(parsed.changeTags)
        ? parsed.changeTags.filter((x): x is string => typeof x === 'string').slice(0, 6)
        : ['Güncellendi'],
      blueprintJson,
      usedModel,
    };
  } catch {
    // Strategy 3: Raw HTML document fallback
    const doctypeIdx = rawText.search(/<!doctype\s+html/i);
    const htmlTagIdx = rawText.search(/<html[\s>]/i);
    const startIdx = doctypeIdx >= 0 ? doctypeIdx : htmlTagIdx;
    if (startIdx >= 0) {
      const endTagIdx = rawText.toLowerCase().lastIndexOf('</html>');
      const extractedHtml =
        endTagIdx > startIdx
          ? rawText.slice(startIdx, endTagIdx + 7)
          : stripHtmlFence(rawText.slice(startIdx));
      return {
        assistantMessage: 'Prototip güncellendi.',
        transcript: '',
        versionLabel: 'AI HTML',
        changeTags: ['Güncellendi'],
        blueprintJson: JSON.stringify({
          ...fallbackObj,
          renderMode: 'sandbox',
          customHtmlOverlay: extractedHtml,
        }),
        usedModel,
      };
    }
    throw new Error('Gemini yanıtından geçerli bir prototip ayıklanamadı.');
  }
}

function formatServerErrorPayload(errData: unknown, fallback: string): string {
  if (!errData || typeof errData !== 'object') return fallback;
  const obj = errData as {
    error?: string | { message?: string; code?: string };
    message?: string;
  };
  if (typeof obj.error === 'string' && obj.error.trim()) return obj.error.trim();
  if (
    obj.error &&
    typeof obj.error === 'object' &&
    typeof obj.error.message === 'string' &&
    obj.error.message.trim()
  ) {
    return obj.error.message.trim();
  }
  if (typeof obj.message === 'string' && obj.message.trim()) return obj.message.trim();
  return fallback;
}

async function consumeGeminiSseStream(
  payload: Record<string, unknown>,
  onProgress?: (statusText: string) => void
): Promise<GeminiBlueprintResponse | null> {
  const res = await fetch('/api/gemini-stream', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'text/event-stream',
    },
    body: JSON.stringify(payload),
  });

  if (res.status === 404) {
    return null;
  }

  if (!res.ok) {
    let message = `Sunucu hatası (${res.status})`;
    try {
      const errData = (await res.json()) as unknown;
      message = formatServerErrorPayload(errData, message);
    } catch {
      const text = await res.text().catch(() => '');
      if (text.trim()) message = text.slice(0, 220);
    }
    throw new Error(message);
  }

  if (!res.body) {
    return null;
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder('utf-8');
  let buffer = '';
  let resolvedDone: GeminiBlueprintResponse | null = null;
  let streamError: string | null = null;

  const processEventBlock = (block: string) => {
    const lines = block.split(/\r?\n/);
    let eventName = 'message';
    const dataLines: string[] = [];

    for (const line of lines) {
      if (!line || line.startsWith(':')) continue;
      if (line.startsWith('event:')) {
        eventName = line.slice(6).trim();
      } else if (line.startsWith('data:')) {
        dataLines.push(line.slice(5).trimStart());
      }
    }

    if (dataLines.length === 0) return;
    const rawData = dataLines.join('\n');
    let parsed: Record<string, unknown>;
    try {
      parsed = JSON.parse(rawData) as Record<string, unknown>;
    } catch {
      if (eventName === 'error') streamError = rawData.slice(0, 220);
      return;
    }

    if (eventName === 'status') {
      const model = typeof parsed.model === 'string' ? parsed.model : 'Gemini';
      const stage = typeof parsed.stage === 'string' ? parsed.stage : 'connecting';
      const mode = parsed.mode === 'patch' ? 'yama' : '';
      if (stage === 'free-fallback') {
        onProgress?.(`Ücretsiz modele geçildi (${model})...`);
      } else if (stage === 'recovery') {
        onProgress?.(`Tam sürüm üretiliyor (${model})...`);
      } else if (mode) {
        onProgress?.(`${model} hızlı yama...`);
      } else {
        onProgress?.(`${model} bağlanıyor...`);
      }
    } else if (eventName === 'progress') {
      const model = typeof parsed.model === 'string' ? parsed.model : 'Gemini';
      const thinking = Boolean(parsed.thinking);
      const chars = typeof parsed.chars === 'number' ? parsed.chars : 0;
      const isPatch = parsed.mode === 'patch';
      if (thinking) {
        onProgress?.(`Düşünüyor (${model})...`);
      } else if (isPatch) {
        onProgress?.(`Yama uygulanıyor · ${(chars / 1024).toFixed(1)} KB`);
      } else {
        onProgress?.(`Kod yazılıyor · ${(chars / 1024).toFixed(1)} KB`);
      }
    } else if (eventName === 'done') {
      resolvedDone = parsed as unknown as GeminiBlueprintResponse;
    } else if (eventName === 'error') {
      streamError = formatServerErrorPayload(parsed, 'Akış sırasında bir hata oluştu.');
    }
  };

  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });

    let sepIdx: number;
    while ((sepIdx = buffer.search(/\r?\n\r?\n/)) >= 0) {
      const rawSep = buffer.slice(sepIdx).match(/^\r?\n\r?\n/)?.[0] ?? '\n\n';
      const block = buffer.slice(0, sepIdx);
      buffer = buffer.slice(sepIdx + rawSep.length);
      if (block.trim()) processEventBlock(block);
    }
  }

  buffer += decoder.decode();
  if (buffer.trim()) {
    processEventBlock(buffer);
  }

  if (streamError) {
    throw new Error(streamError);
  }

  if (!resolvedDone) {
    throw new Error('Akış beklenmedik şekilde sonlandı. Tekrar deneyin.');
  }

  return resolvedDone;
}

export async function invokeGeminiGenerateBlueprint(
  request: GeminiBlueprintRequest,
  systemInstruction: string,
  onProgress?: (statusText: string) => void
): Promise<GeminiBlueprintResponse> {
  const mode = await detectRuntimeMode();
  const thinkingLevel = request.thinkingLevel || 'MEDIUM';

  if (mode === 'tauri') {
    onProgress?.(`${request.model || DEFAULT_GEMINI_MODEL} çalışıyor...`);
    try {
      return await tauriInvoke<GeminiBlueprintResponse>('gemini_generate_blueprint', {
        request: {
          ...request,
          model: request.model || DEFAULT_GEMINI_MODEL,
          thinkingLevel,
        },
      });
    } catch (err) {
      throw new Error(err instanceof Error ? err.message : String(err));
    }
  }

  const status = await invokeGetGeminiStatus();
  if (mode === 'local-bridge' || (status.available && (status.hasServerKey || request.apiKey.trim()))) {
    const serverPayload = {
      ...request,
      model: request.model || DEFAULT_GEMINI_MODEL,
      thinkingLevel,
    };
    const streamed = await consumeGeminiSseStream(serverPayload, onProgress);
    if (streamed) {
      return streamed;
    }
    onProgress?.(`${serverPayload.model} yanıt bekleniyor...`);
    return bridgeJson<GeminiBlueprintResponse>('/api/gemini', {
      method: 'POST',
      body: JSON.stringify(serverPayload),
    });
  }

  // Tier 3: Pure browser direct fetch with thinking-part filter + fallback chain
  const apiKey = request.apiKey.trim();
  if (!apiKey) {
    throw new Error('Geçerli bir Gemini API anahtarı girin.');
  }

  const parts: Array<Record<string, unknown>> = [];

  if (request.audioBase64 && request.audioMimeType) {
    parts.push({
      inlineData: {
        mimeType: request.audioMimeType,
        data: request.audioBase64,
      },
    });
  }

  const validImages = (request.images ?? [])
    .filter((img) => img && img.data && img.mimeType?.startsWith('image/'))
    .slice(0, 3);
  for (const img of validImages) {
    parts.push({
      inlineData: {
        mimeType: img.mimeType,
        data: img.data,
      },
    });
  }

  const historyText = request.history
    .slice(-8)
    .map((h) => `${h.role === 'user' ? 'Kullanıcı' : 'Asistan'}: ${h.text}`)
    .join('\n');

  parts.push({
    text: [
      historyText ? `SON KONUŞMA:\n${historyText}\n` : '',
      `MEVCUT BLUEPRINT:\n${request.currentBlueprintJson}\n`,
      validImages.length > 0
        ? `EKLENEN REFERANS GÖRSELLER: ${validImages.length} adet ekran görüntüsü/taslak/logo eklendi. Görsel dili, renkleri ve düzeni bunlardan ilham alarak oluştur.`
        : '',
      request.audioBase64
        ? `SESLİ TALİMAT (transcript alanına yaz ve uygula). Ek not: "${request.prompt || '(yok)'}"`
        : `TALİMAT:\n${request.prompt}`,
    ]
      .filter(Boolean)
      .join('\n'),
  });

  const models = buildModelFallbackChain(request.model);
  let lastError = 'Gemini API yanıt vermedi.';

  for (let i = 0; i < models.length; i++) {
    const model = models[i]!;
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      model
    )}:generateContent`;

    const maxOutputTokens =
      thinkingLevel === 'HIGH' ? 65536 : thinkingLevel === 'LOW' ? 24576 : 32768;
    const generationConfig: Record<string, unknown> = {
      temperature: 0.55,
      maxOutputTokens,
    };
    if (model.startsWith('gemini-4-')) {
      generationConfig.thinkingConfig = { thinkingLevel };
    }
    onProgress?.(`${model} bağlanıyor...`);

    const res = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': apiKey,
      },
      body: JSON.stringify({
        systemInstruction: {
          parts: [{ text: systemInstruction }],
        },
        contents: [
          {
            role: 'user',
            parts,
          },
        ],
        generationConfig,
      }),
    });

    if (res.ok) {
      const data = (await res.json()) as {
        candidates?: Array<{
          content?: { parts?: Array<{ text?: string; thought?: boolean }> };
        }>;
      };
      const candidateText =
        data.candidates?.[0]?.content?.parts
          ?.filter((p) => !p?.thought && typeof p?.text === 'string')
          .map((p) => p.text ?? '')
          .join('\n') ?? '';
      if (!candidateText.trim()) {
        throw new Error('Gemini API boş yanıt döndürdü.');
      }
      return parseGeminiEnvelope(candidateText, request.currentBlueprintJson, model);
    }

    const errText = redactSecret(await res.text().catch(() => ''), apiKey);
    lastError = `Gemini API hatası (${res.status}): ${errText.slice(0, 220) || res.statusText}`;

    if (!isRetryableStatus(res.status) || i === models.length - 1) {
      throw new Error(lastError);
    }
  }

  throw new Error(lastError);
}

export async function invokeCheckGeminiConnection(apiKey: string, model: string): Promise<string> {
  const mode = await detectRuntimeMode();
  const requestedModel = (model || '').trim() || DEFAULT_GEMINI_MODEL;

  if (mode === 'tauri') {
    return tauriInvoke<string>('check_gemini_connection', { apiKey, model: requestedModel });
  }

  const status = await invokeGetGeminiStatus();
  if (mode === 'local-bridge' || (status.available && (status.hasServerKey || apiKey.trim()))) {
    const res = await bridgeJson<{ message: string }>('/api/check-gemini', {
      method: 'POST',
      body: JSON.stringify({ apiKey: apiKey.trim(), model: requestedModel }),
    });
    return res.message;
  }

  const trimmedKey = apiKey.trim();
  if (!trimmedKey) {
    throw new Error('Geçerli bir Gemini API anahtarı girin.');
  }

  const models = buildModelFallbackChain(requestedModel);
  let lastError = 'Bağlantı başarısız.';

  for (let i = 0; i < models.length; i++) {
    const targetModel = models[i]!;
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      targetModel
    )}:generateContent`;

    const res = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': trimmedKey,
      },
      body: JSON.stringify({
        contents: [{ role: 'user', parts: [{ text: 'Sadece "OK" yaz.' }] }],
        generationConfig: { maxOutputTokens: 8, temperature: 0 },
      }),
    });

    if (res.ok) {
      return `Bağlantı başarılı — ${targetModel} hazır.`;
    }

    const errBody = redactSecret(await res.text().catch(() => ''), trimmedKey);
    lastError = `Bağlantı başarısız (${res.status}): ${errBody.slice(0, 180) || res.statusText}`;

    if (!isRetryableStatus(res.status) || i === models.length - 1) {
      throw new Error(lastError);
    }
  }

  throw new Error(lastError);
}

export interface AiExportFilesRequest {
  apiKey: string;
  model: string;
  appName: string;
  clientName: string;
  integration?: string;
  frontend: string;
  backend: string;
  customPrompt: string;
  existingFiles: string[];
}

export interface AiExportFilesResponse {
  summary: string;
  files: Record<string, string>;
  usedModel?: string;
}

function isSafeExportRelPath(p: string): boolean {
  const clean = p.replace(/\\/g, '/').trim();
  if (!clean || clean.startsWith('/') || clean.includes('..') || clean.includes('\0')) return false;
  if (/^[a-zA-Z]:/.test(clean)) return false;
  return true;
}

function parseExportFilesEnvelopeLocal(rawText: string): { summary: string; files: Record<string, string> } {
  const summaryMatch = rawText.match(/<<<SUMMARY>>>([\s\S]*?)(?=<<<FILE:|$)/i);
  const summary = summaryMatch?.[1]?.trim() || 'Özel mimari dosyaları eklendi.';
  const files: Record<string, string> = {};
  const fileRe = /<<<FILE:([^>]+)>>>\r?\n?([\s\S]*?)(?:<<<END_FILE>>>|(?=<<<FILE:)|$)/gi;
  let match: RegExpExecArray | null;
  while ((match = fileRe.exec(rawText)) !== null) {
    const filePath = (match[1] ?? '').trim().replace(/\\/g, '/').replace(/^\/+/, '');
    if (!isSafeExportRelPath(filePath)) continue;
    let body = (match[2] ?? '').replace(/\r\n/g, '\n');
    const fenced = body.match(/^\s*```[a-zA-Z0-9_-]*\n([\s\S]*?)\n```\s*$/);
    if (fenced?.[1] !== undefined) body = fenced[1];
    files[filePath] = body.trimEnd() + '\n';
  }
  return { summary, files };
}

export async function invokeAiExportFiles(req: AiExportFilesRequest): Promise<AiExportFilesResponse> {
  const mode = await detectRuntimeMode();
  const status = await invokeGetGeminiStatus();
  const requestedModel = (req.model || '').trim() || DEFAULT_GEMINI_MODEL;

  if (mode === 'local-bridge' || (status.available && (status.hasServerKey || req.apiKey.trim()))) {
    return bridgeJson<AiExportFilesResponse>('/api/export-ai', {
      method: 'POST',
      body: JSON.stringify({ ...req, model: requestedModel }),
    });
  }

  const apiKey = req.apiKey.trim();
  if (!apiKey) {
    throw new Error('Özel AI çıktısı için Gemini API anahtarı gerekli.');
  }

  const prompt = [
    `PROJE: ${req.clientName} (${req.appName})`,
    `ENTEGRASYON: ${req.integration || 'Bağımsız / REST'}`,
    `SEÇİLEN STACK: Frontend=${req.frontend}, Backend=${req.backend}`,
    `MEVCUT DOSYALAR:\n${req.existingFiles.slice(0, 40).join('\n')}`,
    `ÖZEL İSTEK: ${req.customPrompt}`,
    '',
    '2-6 arası üretime hazır, temiz dosya üret. Tam olarak şu ayraçları kullan:',
    '<<<SUMMARY>>>',
    'Kısa 1 cümle Türkçe özet.',
    '<<<FILE:yol/dosya.ext>>>',
    '...kod...',
    '<<<END_FILE>>>',
  ].join('\n');

  const models = buildModelFallbackChain(requestedModel);
  let lastError = 'AI çıktı üretimi başarısız.';

  for (let i = 0; i < models.length; i++) {
    const model = models[i]!;
    const generationConfig: Record<string, unknown> = {
      temperature: 0.35,
      maxOutputTokens: 12288,
    };
    if (model.startsWith('gemini-4-')) {
      generationConfig.thinkingConfig = { thinkingLevel: 'LOW' };
    }

    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
        body: JSON.stringify({
          contents: [{ role: 'user', parts: [{ text: prompt }] }],
          generationConfig,
        }),
      }
    );

    if (res.ok) {
      const data = (await res.json()) as {
        candidates?: Array<{ content?: { parts?: Array<{ text?: string; thought?: boolean }> } }>;
      };
      const rawText =
        data.candidates?.[0]?.content?.parts
          ?.filter((p) => !p?.thought && typeof p?.text === 'string')
          .map((p) => p.text ?? '')
          .join('\n') ?? '';
      const parsed = parseExportFilesEnvelopeLocal(rawText);
      if (Object.keys(parsed.files).length === 0) {
        throw new Error('AI geçerli bir dosya bloğu döndürmedi.');
      }
      return { ...parsed, usedModel: model };
    }

    const errText = redactSecret(await res.text().catch(() => ''), apiKey);
    lastError = `AI hatası (${res.status}): ${errText.slice(0, 180) || res.statusText}`;
    if (!isRetryableStatus(res.status) || i === models.length - 1) {
      throw new Error(lastError);
    }
  }

  throw new Error(lastError);
}

export async function invokeExportWebApp(
  request: ExportWebAppRequest
): Promise<ExportWebAppResponse> {
  const mode = await detectRuntimeMode();

  if (mode === 'tauri') {
    return tauriInvoke<ExportWebAppResponse>('export_web_app', { request });
  }

  if (mode === 'local-bridge') {
    return bridgeJson<ExportWebAppResponse>('/api/export', {
      method: 'POST',
      body: JSON.stringify(request),
    });
  }

  // Tier 3: Real extractable ZIP download in browser/cloud mode
  const fileCount = Object.keys(request.files).length;
  const zipBlob = buildZipBlob(request.files);
  const zipName = `${request.projectSlug}-web-app.zip`;
  const url = URL.createObjectURL(zipBlob);
  const a = document.createElement('a');
  a.href = url;
  a.download = zipName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1500);

  return {
    outputPath: zipName,
    filesWritten: fileCount,
  };
}

export async function invokeOpenFolderInExplorer(path: string): Promise<void> {
  const mode = await detectRuntimeMode();

  if (mode === 'tauri') {
    await tauriInvoke<void>('open_folder_in_explorer', { path });
    return;
  }

  if (mode === 'local-bridge') {
    await bridgeJson<{ ok: boolean }>('/api/open-folder', {
      method: 'POST',
      body: JSON.stringify({ path }),
    });
    return;
  }
}

export async function invokeSaveStudioData(key: string, jsonData: string): Promise<void> {
  const mode = await detectRuntimeMode();

  if (mode === 'tauri') {
    try {
      await tauriInvoke<void>('save_studio_data', { key, jsonData });
      return;
    } catch {
      // Fall through
    }
  } else if (mode === 'local-bridge') {
    try {
      await bridgeJson<{ ok: boolean }>(`/api/storage/${encodeURIComponent(key)}`, {
        method: 'POST',
        body: JSON.stringify({ jsonData }),
      });
      return;
    } catch {
      // Fall through
    }
  }

  try {
    window.localStorage.setItem(STORAGE_PREFIX + key, jsonData);
  } catch {
    // Ignore quota errors
  }
}

export async function invokeLoadStudioData(key: string): Promise<string | null> {
  const mode = await detectRuntimeMode();

  if (mode === 'tauri') {
    try {
      const value = await tauriInvoke<string | null>('load_studio_data', { key });
      if (value !== null && value !== undefined) return value;
    } catch {
      // Fall through
    }
  } else if (mode === 'local-bridge') {
    try {
      const res = await bridgeJson<{ data: string | null }>(
        `/api/storage/${encodeURIComponent(key)}`,
        { method: 'GET' }
      );
      if (res?.data !== null && res?.data !== undefined) return res.data;
    } catch {
      // Fall through
    }
  }

  try {
    return window.localStorage.getItem(STORAGE_PREFIX + key);
  } catch {
    return null;
  }
}

export async function invokeGetDefaultExportDir(): Promise<string> {
  const mode = await detectRuntimeMode();

  if (mode === 'tauri') {
    try {
      return await tauriInvoke<string>('get_default_export_dir');
    } catch {
      // Fall through
    }
  } else if (mode === 'local-bridge') {
    try {
      const res = await bridgeJson<{ path: string }>('/api/default-export-dir', {
        method: 'GET',
      });
      if (res?.path) return res.path;
    } catch {
      // Fall through
    }
  }

  return 'C:\\PitchForgeExports';
}
