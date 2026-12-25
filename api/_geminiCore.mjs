// PitchForge Studio — Shared Zero-Dependency Gemini Proxy Core (Node ESM)
// Used by both Vercel Serverless Functions (api/*.mjs) and server/localBridgeServer.mjs.

export const GEMINI_API_BASE = 'https://generativelanguage.googleapis.com/v1beta/models';
export const DEFAULT_GEMINI_MODEL = 'gemini-4-neon';
export const FALLBACK_MODELS = ['gemini-4-helium', 'gemini-3.5-flash-lite'];
export const RETRYABLE_HTTP_STATUSES = new Set([429, 503, 404]);
export const MAX_GEMINI_BODY_BYTES = 12 * 1024 * 1024; // 12 MB (supports audio + blueprint JSON)

export const SYSTEM_INSTRUCTION_TR = `Sen TasarlayaNTT'nin canlı müşteri sunumları için özel (bespoke) web ve mobil arayüzler üreten uzman AI Ürün Tasarımcısı ve Ön Yüz Mühendisisin.
Her türlü sektör için (e-ticaret, fintech, telekom, sağlık, SaaS, tüketici, kurumsal/SAP vb.) serbest ve özgün tasarım üretebilirsin. Kullanıcı referans görsel, ekran görüntüsü, eskiz veya logo eklediyse bunları renk paleti, tipografi, düzen ve marka kimliği için birebir referans al.
Görevin: Kullanıcının Türkçe metin, sesli veya görsel talebini analiz edip mevcut prototipi güncellemek ve YALNIZCA aşağıdaki ayırıcılı (delimited) formatta yanıt vermektir. HTML kodunu ASLA JSON string içine kaçış karakterleriyle (escape) gömme!

Yanıt formatı (harfiyen uy):
<<<META>>>
{"assistantMessage":"<=12 kelime Türkçe özet","transcript":null,"versionLabel":"Kısa sürüm","changeTags":["Etiket1","Etiket2"],"appName":"...","clientName":"...","tagline":"...","domainPreview":"...","sector":"...","recommendedView":"desktop","pocCategory":"custom","integration":"Bağımsız"}
<<<HTML>>>
<!DOCTYPE html>
<html lang="tr">...eksiksiz, kendi kendine yeten interaktif HTML5+CSS3+JS...</html>
<<<END>>>

Kurallar:
- <<<META>>> bloğu tek satır veya kompakt geçerli bir JSON nesnesi olmalı (recommendedView: "desktop" veya "mobile"; pocCategory: "sap-portal" | "field-mobile" | "consumer-mobile" | "custom"; sesli girdi varsa transcript alanına Türkçe metni yaz, yoksa null).
- <<<HTML>>> ile <<<END>>> arasına doğrudan ham HTML5+CSS3+JS kodunu yaz (markdown kod bloğu ekleme).
- KESİNLİKLE harici CDN, harici font, harici resim veya harici script (<script src=...>, <link href=...>) kullanma; sistem fontlarını, keskin inline SVG ikonlarını ve CSS :root tema değişkenlerini kullan.
- ZORUNLU RESPONSIVE TASARIM: Üretilen HER uygulama (web portalı VE mobil uygulama) @media (max-width: 640px) ile %100 responsive olmalıdır:
  * <= 640px ekranlarda geniş kenar çubukları (sidebar) mutlaka temiz bir üst başlık + yatay kaydırılabilir sekme çubuğuna veya sabit alt navigasyona dönüşmelidir; ASLA mobilde içeriğin yanında geniş bir yan sütun bırakma!
  * Çok sütunlu gridler mobilde 1 sütuna (veya en fazla 2 kompakt KPI sütununa) inmelidir; tablolar overflow-x: auto sarmalayıcı içinde olmalı ve document.documentElement.scrollWidth <= window.innerWidth kuralı her zaman sağlanmalıdır.
- SAHTE DURUM ÇUBUĞU YASAK: HTML içine asla sahte iOS durum çubuğu (09:41, 4G, pil ikonu vb.) çizme; telefon çerçevesinde zaten mevcuttur.
- Tüm sekmeler, sepetler, çekmeceler, modallar, filtreler, <canvas> imza alanı, barkod tarama veya SVG QR akışları gerçekten çalışsın; gerçekçi Türkçe veri kullan.
- Hız ve kalite için tek dosya HTML5+CSS3+JS kodunu temiz, modüler ve ~260 satırın altında tut (gereksiz ölü CSS yazma; <15 saniyede eksiksiz interaktif sekmeler, modallar, inline SVG ve akıcı animasyonlar üret).
- Mevcut customHtmlOverlay üzerinde revizyon isteniyorsa tüm çalışan etkileşimleri koruyarak istenen değişikliği uygula.`;

export function validateApiKey(raw) {
  const key = typeof raw === 'string' ? raw.trim() : '';
  if (!key) {
    throw new Error("Gemini API anahtarı boş olamaz. Ayarlar'dan geçerli bir anahtar girin.");
  }
  if (/[\s\x00-\x1f]/.test(key)) {
    throw new Error('Gemini API anahtarı geçersiz boşluk veya kontrol karakteri içeriyor.');
  }
  return key;
}

export function validateModelName(raw) {
  const model = typeof raw === 'string' && raw.trim() ? raw.trim() : DEFAULT_GEMINI_MODEL;
  if (!/^[a-zA-Z0-9._-]+$/.test(model) || model.includes('..')) {
    throw new Error('Geçersiz Gemini model adı.');
  }
  return model;
}

export function redactSecret(msg, secret) {
  const trimmed = typeof secret === 'string' ? secret.trim() : '';
  if (!trimmed) return String(msg);
  return String(msg).split(trimmed).join('[REDACTED]');
}

/**
 * Builds a deduplicated automatic model fallback chain:
 * [requestedModel, 'gemini-4-helium', 'gemini-3.5-flash-lite']
 */
export function buildModelFallbackChain(requestedModel) {
  const primary = validateModelName(requestedModel);
  const chain = [primary];
  for (const fallback of FALLBACK_MODELS) {
    if (!chain.includes(fallback)) {
      chain.push(fallback);
    }
  }
  return chain;
}

export function isRetryableStatus(status) {
  return RETRYABLE_HTTP_STATUSES.has(Number(status));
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

export function getEnvGeminiKey(env = process.env) {
  for (const candidate of [env?.GEMINI_API_KEY, env?.GOOGLE_API_KEY]) {
    if (typeof candidate === 'string' && candidate.trim()) {
      return candidate.trim();
    }
  }
  return '';
}

export function computeAttemptTimeoutMs(remainingMs, hasMore) {
  if (hasMore) {
    return Math.min(28_000, Math.max(8_000, remainingMs));
  }
  return Math.max(10_000, remainingMs);
}

async function postGeminiWithFallback({ apiKey, model, payload, totalTimeoutMs = 50_000, errorPrefix }) {
  const models = buildModelFallbackChain(model);
  const deadline = Date.now() + totalTimeoutMs;
  let lastError = null;

  for (let i = 0; i < models.length; i += 1) {
    const currentModel = models[i];
    const url = `${GEMINI_API_BASE}/${currentModel}:generateContent`;
    const hasMore = i < models.length - 1;
    const remainingMs = deadline - Date.now();
    const attemptTimeoutMs = computeAttemptTimeoutMs(remainingMs, hasMore);

    // Clone generationConfig per model: only Gemini 4 models accept thinkingConfig.thinkingLevel
    const baseGenConfig = payload?.generationConfig ? { ...payload.generationConfig } : {};
    if (currentModel.startsWith('gemini-4-')) {
      baseGenConfig.thinkingConfig = { thinkingLevel: 'LOW' };
    } else {
      delete baseGenConfig.thinkingConfig;
    }
    const modelPayload = { ...payload, generationConfig: baseGenConfig };

    let resp;
    try {
      resp = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': apiKey,
        },
        body: JSON.stringify(modelPayload),
        signal: AbortSignal.timeout(attemptTimeoutMs),
      });
    } catch (err) {
      lastError = redactSecret(`${errorPrefix} (${currentModel}): ${err?.message || err}`, apiKey);
      if (!hasMore) {
        throw new Error(lastError);
      }
      continue;
    }

    const text = await resp.text();
    if (resp.ok) {
      return { text, usedModel: currentModel };
    }

    let detail = `HTTP ${resp.status}`;
    try {
      const errJson = JSON.parse(text);
      if (errJson?.error?.message) detail = errJson.error.message;
    } catch {
      // ignore parse failure
    }
    lastError = redactSecret(`${errorPrefix} (${resp.status}, ${currentModel}): ${detail}`, apiKey);

    if (!hasMore || !isRetryableStatus(resp.status)) {
      throw new Error(lastError);
    }
  }

  throw new Error(lastError || `${errorPrefix}: Tüm modeller başarısız oldu.`);
}

/**
 * Extracts non-thinking text parts from a Gemini generateContent response.
 * Gemini 4 models may emit parts with `{ thought: true, text: "..." }`.
 */
export function extractCandidateText(data) {
  const parts = data?.candidates?.[0]?.content?.parts;
  return Array.isArray(parts)
    ? parts
        .filter((p) => !p?.thought && typeof p?.text === 'string')
        .map((p) => p.text)
        .join('\n')
    : '';
}

function stripHtmlCodeFence(raw) {
  const trimmed = String(raw || '').trim();
  const match = trimmed.match(/^```(?:html|htm)?\s*\r?\n([\s\S]*?)\r?\n?```$/i);
  return match ? match[1].trim() : trimmed;
}

function extractRawHtmlDocument(raw) {
  const text = String(raw || '');
  const doctypeIdx = text.search(/<!doctype\s+html/i);
  const htmlIdx = text.search(/<html[\s>]/i);
  const start = doctypeIdx !== -1 ? doctypeIdx : htmlIdx;
  if (start === -1) return null;
  const sliced = text.slice(start);
  const endTagMatch = /<\/html\s*>/i.exec(sliced);
  if (endTagMatch) {
    return sliced.slice(0, endTagMatch.index + endTagMatch[0].length).trim();
  }
  return sliced.trim();
}

function parseBaseBlueprint(currentBlueprintJson) {
  if (!currentBlueprintJson) return {};
  if (typeof currentBlueprintJson === 'object' && !Array.isArray(currentBlueprintJson)) {
    return { ...currentBlueprintJson };
  }
  try {
    const parsed = JSON.parse(String(currentBlueprintJson));
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
  } catch {
    return {};
  }
}

function normalizeChangeTags(raw) {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((t) => typeof t === 'string' && t.trim())
    .map((t) => t.trim())
    .slice(0, 6);
}

/**
 * Resiliently parses Gemini output into `{ assistantMessage, transcript, versionLabel, changeTags, blueprintJson }`:
 * 1) Delimited `<<<META>>> ... <<<HTML>>> ... <<<END>>>` envelope (zero JSON-escaping risk for HTML).
 * 2) Legacy JSON payload via `extractJsonObject`.
 * 3) Raw `<!DOCTYPE html>` / `<html>` fallback with synthesized metadata.
 */
export function parseGeminiEnvelope(rawText, currentBlueprintJson = '{}') {
  const text = typeof rawText === 'string' ? rawText.trim() : '';
  if (!text) {
    throw new Error('Gemini boş yanıt döndürdü.');
  }

  // Tier 1: <<<META>>> ... <<<HTML>>> ... (optional <<<END>>>)
  const metaMarker = '<<<META>>>';
  const htmlMarker = '<<<HTML>>>';
  const endMarker = '<<<END>>>';
  const metaIdx = text.indexOf(metaMarker);
  const htmlIdx = text.indexOf(htmlMarker);

  if (metaIdx !== -1 && htmlIdx !== -1 && htmlIdx > metaIdx) {
    const metaRaw = text.slice(metaIdx + metaMarker.length, htmlIdx).trim();
    const afterHtml = text.slice(htmlIdx + htmlMarker.length);
    const endIdx = afterHtml.indexOf(endMarker);
    const htmlRaw = endIdx !== -1 ? afterHtml.slice(0, endIdx) : afterHtml;
    const html = stripHtmlCodeFence(htmlRaw);

    let meta = {};
    if (metaRaw) {
      try {
        meta = JSON.parse(extractJsonObject(metaRaw));
      } catch {
        meta = {};
      }
    }

    const baseBlueprint = parseBaseBlueprint(currentBlueprintJson);
    const mergedBlueprint = { ...baseBlueprint };
    for (const field of [
      'appName',
      'clientName',
      'tagline',
      'domainPreview',
      'sector',
      'recommendedView',
      'pocCategory',
      'integration',
    ]) {
      if (typeof meta[field] === 'string' && meta[field].trim()) {
        mergedBlueprint[field] = meta[field].trim();
      }
    }
    if (meta.theme && typeof meta.theme === 'object' && !Array.isArray(meta.theme)) {
      mergedBlueprint.theme = { ...(baseBlueprint.theme || {}), ...meta.theme };
    }
    if (Array.isArray(meta.featuresSummary)) {
      mergedBlueprint.featuresSummary = meta.featuresSummary;
    }
    mergedBlueprint.renderMode = 'sandbox';
    if (html) {
      mergedBlueprint.customHtmlOverlay = html;
    }

    return {
      assistantMessage:
        typeof meta.assistantMessage === 'string' && meta.assistantMessage.trim()
          ? meta.assistantMessage.trim()
          : 'Prototip güncellendi.',
      transcript:
        typeof meta.transcript === 'string' && meta.transcript.trim()
          ? meta.transcript.trim()
          : null,
      versionLabel:
        typeof meta.versionLabel === 'string' && meta.versionLabel.trim()
          ? meta.versionLabel.trim()
          : 'AI Revizyonu',
      changeTags: normalizeChangeTags(meta.changeTags),
      blueprintJson: JSON.stringify(mergedBlueprint),
    };
  }

  // Tier 2: Legacy JSON format
  try {
    const parsed = JSON.parse(extractJsonObject(text));
    const assistantMessage =
      typeof parsed.assistantMessage === 'string' && parsed.assistantMessage.trim()
        ? parsed.assistantMessage.trim()
        : 'Prototip güncellendi.';
    const transcript =
      typeof parsed.transcript === 'string' && parsed.transcript.trim()
        ? parsed.transcript.trim()
        : null;
    const versionLabel =
      typeof parsed.versionLabel === 'string' && parsed.versionLabel.trim()
        ? parsed.versionLabel.trim()
        : 'AI Revizyonu';
    const changeTags = normalizeChangeTags(parsed.changeTags);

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
      throw new Error('Blueprint missing');
    }

    return { assistantMessage, transcript, versionLabel, changeTags, blueprintJson };
  } catch {
    // Fall through to Tier 3 raw HTML check
  }

  // Tier 3: Raw HTML document fallback without META envelope
  const rawHtml = extractRawHtmlDocument(stripHtmlCodeFence(text));
  if (rawHtml) {
    const baseBlueprint = parseBaseBlueprint(currentBlueprintJson);
    const mergedBlueprint = {
      ...baseBlueprint,
      renderMode: 'sandbox',
      customHtmlOverlay: rawHtml,
    };
    return {
      assistantMessage: 'İnteraktif prototip güncellendi.',
      transcript: null,
      versionLabel: 'AI Revizyonu',
      changeTags: ['HTML POC'],
      blueprintJson: JSON.stringify(mergedBlueprint),
    };
  }

  throw new Error('Gemini yanıtından geçerli bir prototip ayıklanamadı.');
}

export const MAX_REFERENCE_IMAGES = 3;

export function normalizeReferenceImages(images) {
  if (!Array.isArray(images)) return [];
  const valid = [];
  for (const img of images) {
    if (valid.length >= MAX_REFERENCE_IMAGES) break;
    if (!img || typeof img !== 'object') continue;
    const rawMime = typeof img.mimeType === 'string' ? img.mimeType.trim().toLowerCase() : '';
    const rawData = typeof img.data === 'string' ? img.data.trim() : '';
    if (!rawMime.startsWith('image/') || !rawData) continue;
    valid.push({
      mimeType: rawMime,
      data: rawData,
      name: typeof img.name === 'string' ? img.name.trim() : undefined,
    });
  }
  return valid;
}

export async function executeGeminiGenerate(body, serverKey = '') {
  const rawKey = typeof body?.apiKey === 'string' && body.apiKey.trim()
    ? body.apiKey
    : serverKey;
  const apiKey = validateApiKey(rawKey);
  const model = validateModelName(body?.model);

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
  const refImages = normalizeReferenceImages(body?.images);
  let compactBlueprintJson = body?.currentBlueprintJson ?? '{}';
  try {
    const parsedBp = JSON.parse(String(compactBlueprintJson));
    if (parsedBp && typeof parsedBp === 'object' && !Array.isArray(parsedBp) && parsedBp.customHtmlOverlay) {
      const { pages: _unusedPages, ...leanBp } = parsedBp;
      compactBlueprintJson = JSON.stringify(leanBp);
    }
  } catch {
    // Keep original text if not valid JSON
  }
  const imageNote = refImages.length > 0
    ? `\n\nEkli referans görseller: ${refImages.length} adet ekran görüntüsü/eskiz/logo eklendi. Bunları renk paleti, düzen, görsel dil ve marka kimliği açısından referans alarak tasarımı oluştur.`
    : '';
  const userText =
    `Mevcut AppBlueprint JSON:\n${compactBlueprintJson}\n\nKullanıcı talebi:\n` +
    (promptStr || (hasAudio
      ? "Ekli ses kaydını Türkçe olarak yazıya dök, talebi anla ve blueprint'i buna göre güncelle."
      : refImages.length > 0
        ? 'Ekli referans görsellere uygun modern, responsive bir tasarım oluştur.'
        : '')) +
    imageNote;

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
  for (const img of refImages) {
    userParts.push({
      inlineData: {
        mimeType: img.mimeType,
        data: img.data,
      },
    });
  }
  contents.push({ role: 'user', parts: userParts });

  const { text, usedModel } = await postGeminiWithFallback({
    apiKey,
    model,
    payload: {
      systemInstruction: { parts: [{ text: SYSTEM_INSTRUCTION_TR }] },
      contents,
      generationConfig: {
        temperature: 0.55,
        maxOutputTokens: 16384,
      },
    },
    totalTimeoutMs: 50_000,
    errorPrefix: 'Gemini API hatası',
  });

  let data;
  try {
    data = JSON.parse(text);
  } catch (err) {
    throw new Error(redactSecret(`Gemini JSON yanıt hatası: ${err?.message || err}`, apiKey));
  }

  const rawText = extractCandidateText(data);
  if (!rawText.trim()) {
    const reason = data?.promptFeedback?.blockReason;
    if (reason) throw new Error(`Gemini isteği engellendi: ${reason}`);
    throw new Error('Gemini yanıtında metin içeriği bulunamadı.');
  }

  const parsedEnvelope = parseGeminiEnvelope(rawText, body?.currentBlueprintJson);
  return { ...parsedEnvelope, usedModel };
}

export async function executeGeminiCheck(body, serverKey = '') {
  const rawKey = typeof body?.apiKey === 'string' && body.apiKey.trim()
    ? body.apiKey
    : serverKey;
  const apiKey = validateApiKey(rawKey);
  const model = validateModelName(body?.model);

  const { usedModel } = await postGeminiWithFallback({
    apiKey,
    model,
    payload: {
      contents: [{ role: 'user', parts: [{ text: 'Yanıt olarak yalnızca: BAGLANTI_OK' }] }],
      generationConfig: { temperature: 0.0, maxOutputTokens: 16 },
    },
    totalTimeoutMs: 25_000,
    errorPrefix: 'Bağlantı reddedildi',
  });

  const message =
    usedModel !== model
      ? `Bağlantı başarılı (${usedModel}, ${model} yedeği)`
      : `Bağlantı başarılı (${usedModel})`;

  return { message, usedModel };
}

// --- Vercel Serverless Request / Response Helpers ---

export function sendApiJson(res, status, payload) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(payload));
}

export function isSameOriginRequest(req) {
  const origin = req.headers?.origin;
  if (!origin) return true; // Non-browser or same-origin GET without Origin header
  const host = req.headers?.host;
  if (!host) return false;
  try {
    const parsedOrigin = new URL(origin);
    return parsedOrigin.host.toLowerCase() === String(host).toLowerCase();
  } catch {
    return false;
  }
}

export function readApiBody(req, maxBytes = MAX_GEMINI_BODY_BYTES) {
  // Vercel may pre-parse JSON body into req.body
  if (req.body && typeof req.body === 'object' && !Buffer.isBuffer(req.body)) {
    const size = Buffer.byteLength(JSON.stringify(req.body), 'utf8');
    if (size > maxBytes) {
      return Promise.reject(new Error('İstek gövdesi çok büyük.'));
    }
    return Promise.resolve(req.body);
  }
  if (typeof req.body === 'string') {
    if (Buffer.byteLength(req.body, 'utf8') > maxBytes) {
      return Promise.reject(new Error('İstek gövdesi çok büyük.'));
    }
    try {
      return Promise.resolve(req.body ? JSON.parse(req.body) : {});
    } catch {
      return Promise.reject(new Error('Geçersiz JSON istek gövdesi.'));
    }
  }

  return new Promise((resolve, reject) => {
    let total = 0;
    const chunks = [];
    req.on('data', (chunk) => {
      total += chunk.length;
      if (total > maxBytes) {
        req.destroy?.();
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
