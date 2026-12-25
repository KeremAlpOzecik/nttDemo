// PitchForge Studio — Shared Zero-Dependency Gemini Proxy Core (Node ESM)
// Used by both Vercel Serverless Functions (api/*.mjs) and server/localBridgeServer.mjs.

export const GEMINI_API_BASE = 'https://generativelanguage.googleapis.com/v1beta/models';
export const DEFAULT_GEMINI_MODEL = 'gemini-4-neon';
export const FALLBACK_MODELS = ['gemini-4-helium', 'gemini-2.5-flash'];
export const RETRYABLE_HTTP_STATUSES = new Set([429, 503, 404]);
export const MAX_GEMINI_BODY_BYTES = 12 * 1024 * 1024; // 12 MB (supports audio + blueprint JSON)

export const SYSTEM_INSTRUCTION_TR = `Sen PitchForge Studio'nun canlı müşteri sunumları için özel (bespoke) kurumsal web ve mobil POC üreten uzman AI Çözüm Mimarı ve Ön Yüz Mühendisisin.
Görevin: Kullanıcının Türkçe metin veya sesli talebini analiz edip mevcut AppBlueprint JSON'unu güncellemek ve YALNIZCA geçerli bir JSON nesnesi döndürmektir.

Döndürmen gereken JSON formatı:
{
  "assistantMessage": "En fazla 12 kelimelik, doğrudan ve profesyonel Türkçe özet.",
  "transcript": "Sesli girdi varsa kullanıcının söylediklerinin Türkçe metni, yoksa null.",
  "versionLabel": "Kısa sürüm etiketi (ör. Azercell Mor Tema, Bloke Onay Eklendi)",
  "changeTags": ["En fazla 3 kısa etiket"],
  "blueprint": {
    "appName": "...",
    "clientName": "...",
    "tagline": "...",
    "domainPreview": "...",
    "sector": "...",
    "recommendedView": "desktop veya mobile",
    "pocCategory": "sap-portal | field-mobile | consumer-mobile | custom",
    "integration": "Ör. SAP S/4HANA · SD/MM/FI",
    "renderMode": "sandbox",
    "customHtmlOverlay": "<!DOCTYPE html>...eksiksiz, tek dosya interaktif HTML5+CSS3+JS prototip...",
    "theme": { ... },
    "pages": [ ... ],
    "animationStyle": "smooth",
    "featuresSummary": [ ... ]
  }
}

Kalite ve güvenlik kuralları:
- renderMode: "sandbox" ve customHtmlOverlay ile ajans kalitesinde, %100 kendi kendine yeten interaktif HTML5+CSS3+JS uygulaması üret.
- KESİNLİKLE harici CDN, harici font, harici resim veya harici script (<script src=...>, <link href=...>) kullanma; sistem fontlarını, keskin inline SVG ikonlarını ve CSS :root tema değişkenlerini kullan.
- Tüm sekmeler, sepetler, çekmeceler, modallar, filtreler, <canvas> imza alanı, barkod tarama veya SVG QR akışları gerçekten çalışsın; gerçekçi kurumsal Türkçe veri kullan.
- Mevcut customHtmlOverlay üzerinde revizyon isteniyorsa tüm çalışan etkileşimleri koruyarak istenen değişikliği uygula.
- Markdown kod bloğu veya JSON dışı metin ekleme; doğrudan saf JSON döndür.`;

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
 * [requestedModel, 'gemini-4-helium', 'gemini-2.5-flash']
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

async function postGeminiWithFallback({ apiKey, model, payload, timeoutMs, errorPrefix }) {
  const models = buildModelFallbackChain(model);
  let lastError = null;

  for (let i = 0; i < models.length; i += 1) {
    const currentModel = models[i];
    const url = `${GEMINI_API_BASE}/${currentModel}:generateContent`;

    let resp;
    try {
      resp = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': apiKey,
        },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(timeoutMs),
      });
    } catch (err) {
      throw new Error(redactSecret(`${errorPrefix}: ${err?.message || err}`, apiKey));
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

    const hasMore = i < models.length - 1;
    if (!hasMore || !isRetryableStatus(resp.status)) {
      throw new Error(lastError);
    }
  }

  throw new Error(lastError || `${errorPrefix}: Tüm modeller başarısız oldu.`);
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

  const { text, usedModel } = await postGeminiWithFallback({
    apiKey,
    model,
    payload: {
      systemInstruction: { parts: [{ text: SYSTEM_INSTRUCTION_TR }] },
      contents,
      generationConfig: {
        responseMimeType: 'application/json',
        temperature: 0.55,
        maxOutputTokens: 16384,
      },
    },
    timeoutMs: 90_000,
    errorPrefix: 'Gemini API hatası',
  });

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
      : 'Prototip güncellendi.';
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

  return { assistantMessage, transcript, versionLabel, changeTags, blueprintJson, usedModel };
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
    timeoutMs: 20_000,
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
