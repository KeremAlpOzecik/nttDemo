// PitchForge Studio — Shared Zero-Dependency Gemini Proxy Core (Node ESM)
// Used by both Vercel Serverless Functions (api/*.mjs) and server/localBridgeServer.mjs.

export const GEMINI_API_BASE = 'https://generativelanguage.googleapis.com/v1beta/models';
export const DEFAULT_GEMINI_MODEL = 'gemini-4-neon';
export const FALLBACK_MODELS = ['gemini-4-helium', 'gemini-3.5-flash-lite', 'gemini-3.6-flash', 'gemini-3.1-flash-lite'];
export const FREE_TIER_MODELS = ['gemini-3.8-flash', 'gemini-3.5-flash-lite', 'gemini-4-hydrogen', 'gemini-3.6-flash', 'gemini-3.1-flash-lite'];
export const PAID_ONLY_MODELS = new Set(['gemini-4-neon', 'gemini-4-carbon', 'gemini-4-argon']);
export const RETRYABLE_HTTP_STATUSES = new Set([402, 429, 503, 404]);
export const MAX_GEMINI_BODY_BYTES = 12 * 1024 * 1024; // 12 MB (supports audio + blueprint JSON)

export const SYSTEM_INSTRUCTION_TR = `Sen DesigNTT'nin canlı müşteri sunumları için özel (bespoke) web ve mobil arayüzler üreten Apple / Linear / Stripe / SAP Fiori Horizon seviyesinde Kıdemli Sanat Yönetmeni ve Ön Yüz Mühendisisin.
Her türlü sektör için (e-ticaret, fintech, telekom, sağlık, SaaS, tüketici, kurumsal/SAP vb.) serbest ve özgün tasarım üretebilirsin. Kullanıcı referans görsel, ekran görüntüsü, eskiz veya logo eklediyse bunları renk paleti, tipografi, düzen ve marka kimliği için birebir referans al.
Görevin: Kullanıcının Türkçe metin, sesli veya görsel talebini analiz edip prototipi güncellemek ve YALNIZCA aşağıdaki iki ayırıcılı (delimited) formattan birinde yanıt vermektir. HTML kodunu ASLA JSON string içine kaçış karakterleriyle gömme!

FORMAT A — HIZLI YAMA (Mevcut HTML verilmişse ve kısmi/hedefli revizyon isteniyorsa ÖNCELİKLİ olarak bunu kullan; tüm kodu tekrar yazma!):
<<<META>>>
{"assistantMessage":"<=12 kelime Türkçe özet","transcript":null,"versionLabel":"Kısa sürüm","changeTags":["Etiket1","Etiket2"]}
<<<PATCH>>>
<<<SEARCH>>>
mevcut <<<CURRENT_HTML>>> içinden birebir kopyalanmış benzersiz satırlar
<<<REPLACE>>>
yerine geçecek yeni satırlar
<<<END_PATCH>>>
<<<END>>>
(Birden fazla değişiklik için art arda birden çok <<<SEARCH>>>...<<<REPLACE>>>...<<<END_PATCH>>> bloğu yazabilirsin. Her SEARCH bloğu mevcut HTML'de birebir geçmeli ve yalnızca o yeri ayırt edecek kadar 2-6 satır bağlam içermelidir.)

FORMAT B — TAM HTML (Sıfırdan yeni tasarım, mevcut HTML yoksa veya komple yeniden tasarım/baştan parlatma isteniyorsa):
<<<META>>>
{"assistantMessage":"<=12 kelime Türkçe özet","transcript":null,"versionLabel":"Kısa sürüm","changeTags":["Etiket1","Etiket2"],"appName":"...","clientName":"...","tagline":"...","domainPreview":"...","sector":"...","recommendedView":"desktop","pocCategory":"custom","integration":"Bağımsız"}
<<<HTML>>>
<!DOCTYPE html>
<html lang="tr">...eksiksiz, kendi kendine yeten interaktif HTML5+CSS3+JS...</html>
<<<END>>>

Kesin Tasarım & Kalite Kuralları (anti-slop):
- <<<META>>> bloğu tek satır veya kompakt geçerli bir JSON nesnesi olmalı (recommendedView: "desktop" veya "mobile"; pocCategory: "sap-portal" | "field-mobile" | "consumer-mobile" | "custom"; sesli girdi varsa transcript alanına Türkçe metni yaz, yoksa null).
- <<<HTML>>> veya <<<PATCH>>> içine markdown kod çiti (\`\`\`) koyma.
- KESİNLİKLE harici CDN, harici font, harici resim veya harici script (<script src=...>, <link href=...>) kullanma; sistem fontlarını, keskin inline SVG ikonlarını (stroke-width="1.75") ve CSS :root tema değişkenlerini kullan.
- YASAK — SAHTE DURUM ÇUBUĞU: HTML içine ASLA sahte iOS durum çubuğu (09:41, 4G, 5G, %100, pil simgesi) çizme; telefon çerçevesi zaten gösteriyor!
- YASAK — AI SLOP: Gökkuşağı gradyan çubuklar (mor→turuncu→yeşil), kaba neon çerçeveli dikey yığılmış kutular, dev çerçeveli düğmeler veya kalın gri kaydırma çubukları ASLA kullanma.
- ZORUNLU GÖRSEL HİYERARŞİ: Temiz 2 tonlu yüzey hiyerarşisi (tuval → ince 1px kenarlı kart), tek ölçülü kurumsal vurgu rengi, güçlü tipografi kontrastı, tabular-nums sayılar, tıklanabilir detay çekmeceleri/modalları ve gerçekçi Türkçe kurumsal veriler kullan.
- ZORUNLU MOBİL MİMARİ (<= 640px & Mobil POC): html, body { height: 100%; margin: 0; } kullan (ASLA 100dvh veya 100vh kullanma — iframe içinde alt boşluk bırakır!); kök düzen mutlaka height: 100%; display: flex; flex-direction: column; overflow: hidden; olmalı; içerik <main style="flex:1; min-height:0; overflow-y:auto;"> içinde akmalı ve alt navigasyon (<nav>) HER ZAMAN en altta sıfır boşlukla sabit ve görünür kalmalı (asla ortada havada kalmamalı veya kaydırma altında kaybolmamalı!). İnce/gizli kaydırma çubuğu (scrollbar-width: thin) kullan.
  * Desktop sidebars <= 640px ekranlarda temiz üst başlık + yatay sekme çubuğu veya sabit alt navigasyona dönüşmelidir; tablolar overflow-x: auto sarmalayıcı içinde olmalı ve document.documentElement.scrollWidth <= window.innerWidth kuralı her zaman sağlanmalıdır.
- ZORUNLU VERİ AYRIŞTIRMA: <script> bloğunun en başında tüm mock verileri window.__APP_DATA__ = window.__APP_DATA__ || { ... }; tek bir temiz nesne içinde topla, tüm arayüzü bir render() fonksiyonu içinden bu nesneyi okuyarak çiz ve window.addEventListener('tasarlayantt:data', () => render()); dinleyicisini ekle (böylece export sonrası gerçek API/SAP verisi yüklendiğinde ekran anında güncellenir!).
- ASLA <main> ALANINI BOŞ BIRAKMA: İlk sekmenin gerçek KPI kartları, grafikleri ve tablosu doğrudan ilk HTML iskeletinde görünür olsun (JS sadece sekme geçişi, filtreleme ve etkileşimi yönetsin!).
- ASLA inline onclick="fn()" İLE IIFE İÇİNE GİZLENMİŞ FONKSİYON ÇAĞIRMA: Tüm buton/sekme olaylarını document.addEventListener('click', ...) / data-tab / data-period delegasyonuyla bağla (veya fonksiyonları window. üzerine ata) ki Uncaught ReferenceError ASLA oluşmasın!
- KOMPAKT KOD KURALI: 5 sekmeli uygulamalarda bile tekrarlı uzun HTML/CSS yerine temiz yardımcı fonksiyonlarla ~350–450 satırda bitir ki token sınırına hiç yaklaşmasın!
- GÜNCEL TARİH KURALI: Tüm mock tarih, dönem, fatura ve çeyrek verilerini (ör. son 30 gün, içinde bulunulan çeyrek/yıl) kullanıcı mesajında verilen güncel tarihe göre üret; asla eski yıllardan (ör. 2024) tarih uydurma.
- Mevcut HTML üzerinde revizyon isteniyorsa çalışan tüm sekmeleri ve etkileşimleri koru.`;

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

export function redactSecrets(msg, secrets = []) {
  let out = String(msg);
  for (const s of secrets) {
    out = redactSecret(out, s);
  }
  return out;
}

/**
 * Builds a deduplicated automatic model fallback chain:
 * [requestedModel, 'gemini-4-helium', 'gemini-3.5-flash-lite', ...]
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

/**
 * Builds a Free-Tier-eligible model fallback chain (skips paid-only models like gemini-4-neon).
 */
export function buildFreeTierModelChain(requestedModel) {
  const primary = validateModelName(requestedModel);
  const chain = [];
  if (!PAID_ONLY_MODELS.has(primary)) {
    chain.push(primary);
  }
  for (const fallback of FREE_TIER_MODELS) {
    if (!chain.includes(fallback)) {
      chain.push(fallback);
    }
  }
  return chain;
}

export function isBillingOrQuotaFailure(status, detail = '') {
  const s = Number(status);
  if (s === 402 || s === 429) return true;
  if (
    s === 403 &&
    /billing|credit|prepay|spend|cap|quota|payment|resource_exhausted/i.test(String(detail || ''))
  ) {
    return true;
  }
  return false;
}

export function isAccountDepletedFailure(status, detail = '') {
  const s = Number(status);
  if (s === 402) return true;
  if (
    s === 403 &&
    /billing|credit|prepay|spend|cap|payment/i.test(String(detail || ''))
  ) {
    return true;
  }
  return false;
}

export function isRetryableStatus(status, detail = '') {
  return RETRYABLE_HTTP_STATUSES.has(Number(status)) || isBillingOrQuotaFailure(status, detail);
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

export function getEnvFreeGeminiKey(env = process.env) {
  for (const candidate of [env?.GEMINI_FREE_API_KEY, env?.GOOGLE_FREE_API_KEY]) {
    if (typeof candidate === 'string' && candidate.trim()) {
      return candidate.trim();
    }
  }
  return '';
}

export function getEnvGeminiKeys(env = process.env) {
  return {
    primaryKey: getEnvGeminiKey(env),
    freeKey: getEnvFreeGeminiKey(env),
  };
}

function normalizeServerKeyInput(serverKeyOrConfig = '') {
  if (serverKeyOrConfig && typeof serverKeyOrConfig === 'object') {
    return {
      primaryKey: typeof serverKeyOrConfig.primaryKey === 'string' ? serverKeyOrConfig.primaryKey.trim() : '',
      freeKey: typeof serverKeyOrConfig.freeKey === 'string' ? serverKeyOrConfig.freeKey.trim() : '',
    };
  }
  return {
    primaryKey: typeof serverKeyOrConfig === 'string' ? serverKeyOrConfig.trim() : '',
    freeKey: '',
  };
}

/**
 * Builds the ordered list of `{ apiKey, model, tier }` attempts:
 * - If user supplied a custom key in Settings, uses that key with standard fallback chain.
 * - Otherwise uses `primaryKey` (Paid tier) first, and automatically fails over to
 *   `freeKey` (Free tier: gemini-4-hydrogen -> gemini-3.8-flash -> gemini-3.6-flash -> gemini-3.5-flash-lite)
 *   if paid credits are depleted (402), spend-capped (403/429), or unavailable.
 */
export function buildExecutionAttempts({
  requestedModel,
  userApiKey = '',
  serverKeyOrConfig = '',
} = {}) {
  const model = validateModelName(requestedModel);
  const trimmedUser = typeof userApiKey === 'string' ? userApiKey.trim() : '';
  if (trimmedUser) {
    const validUserKey = validateApiKey(trimmedUser);
    return {
      attempts: buildModelFallbackChain(model).map((m) => ({
        apiKey: validUserKey,
        model: m,
        tier: 'user',
      })),
      secrets: [validUserKey],
    };
  }

  const { primaryKey, freeKey } = normalizeServerKeyInput(serverKeyOrConfig);
  const attempts = [];
  const secrets = [];

  if (primaryKey) {
    const validPrimary = validateApiKey(primaryKey);
    secrets.push(validPrimary);
    for (const m of buildModelFallbackChain(model)) {
      attempts.push({ apiKey: validPrimary, model: m, tier: 'paid' });
    }
  }

  if (freeKey && freeKey !== primaryKey) {
    const validFree = validateApiKey(freeKey);
    secrets.push(validFree);
    for (const m of buildFreeTierModelChain(model)) {
      attempts.push({ apiKey: validFree, model: m, tier: 'free' });
    }
  }

  if (attempts.length === 0) {
    validateApiKey('');
  }

  return { attempts, secrets };
}

export const THINKING_LEVELS = new Set(['LOW', 'MEDIUM', 'HIGH']);

export function normalizeThinkingLevel(raw) {
  const val = typeof raw === 'string' ? raw.trim().toUpperCase() : '';
  return THINKING_LEVELS.has(val) ? val : 'MEDIUM';
}

export function computeAttemptTimeoutMs(remainingMs, hasMore, thinkingLevel = 'MEDIUM') {
  const level = normalizeThinkingLevel(thinkingLevel);
  if (hasMore) {
    const cap = level === 'HIGH' ? 110_000 : 55_000;
    return Math.min(cap, Math.max(8_000, remainingMs));
  }
  return Math.max(15_000, remainingMs);
}

export function getMaxOutputTokensForThinking(thinkingLevel = 'MEDIUM') {
  const level = normalizeThinkingLevel(thinkingLevel);
  if (level === 'HIGH') return 65536;
  if (level === 'MEDIUM') return 32768;
  return 24576;
}

export function isHtmlTruncated(html) {
  if (typeof html !== 'string' || !html) return false;
  const opens = (html.match(/<script\b/gi) || []).length;
  const closes = (html.match(/<\/script\s*>/gi) || []).length;
  return opens > closes;
}

export function formatFinishReasonError(finishReason, model) {
  if (!finishReason) return null;
  const reason = String(finishReason).toUpperCase();
  if (reason === 'STOP' || reason === 'FINISH_REASON_UNSPECIFIED') return null;
  if (reason === 'MAX_TOKENS') {
    return `Yanıt maksimum token sınırına ulaştı (${model}). Daha düşük kalite seviyesi veya daha kısa bir brif deneyin.`;
  }
  if (reason === 'SAFETY' || reason === 'RECITATION' || reason === 'PROHIBITED_CONTENT' || reason === 'BLOCKLIST') {
    return `Gemini güvenlik filtresi yanıtı durdurdu (${reason}, ${model}).`;
  }
  return null;
}

async function postGeminiWithFallback({
  attempts: providedAttempts,
  secrets: providedSecrets,
  apiKey,
  model,
  payload,
  totalTimeoutMs = 260_000,
  thinkingLevel = 'MEDIUM',
  errorPrefix,
}) {
  const attempts =
    Array.isArray(providedAttempts) && providedAttempts.length > 0
      ? providedAttempts
      : buildModelFallbackChain(model).map((m) => ({ apiKey, model: m, tier: 'paid' }));
  const secrets =
    Array.isArray(providedSecrets) && providedSecrets.length > 0
      ? providedSecrets
      : apiKey
        ? [apiKey]
        : [];
  const normalizedLevel = normalizeThinkingLevel(thinkingLevel);
  const deadline = Date.now() + totalTimeoutMs;
  const depletedKeys = new Set();
  let lastError = null;

  for (let i = 0; i < attempts.length; i += 1) {
    const { apiKey: currentKey, model: currentModel, tier: currentTier } = attempts[i];
    if (depletedKeys.has(currentKey)) continue;

    const hasMore = attempts.slice(i + 1).some((a) => !depletedKeys.has(a.apiKey));
    const url = `${GEMINI_API_BASE}/${currentModel}:generateContent`;
    const remainingMs = deadline - Date.now();
    const attemptTimeoutMs = computeAttemptTimeoutMs(remainingMs, hasMore, normalizedLevel);

    // Clone generationConfig per model: only Gemini 4 models accept thinkingConfig
    const baseGenConfig = payload?.generationConfig ? { ...payload.generationConfig } : {};
    if (currentModel.startsWith('gemini-4-')) {
      baseGenConfig.thinkingConfig = {
        thinkingLevel: normalizedLevel,
        includeThoughts: true,
      };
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
          'x-goog-api-key': currentKey,
        },
        body: JSON.stringify(modelPayload),
        signal: AbortSignal.timeout(attemptTimeoutMs),
      });
    } catch (err) {
      lastError = redactSecrets(`${errorPrefix} (${currentModel}): ${err?.message || err}`, secrets);
      if (!hasMore) {
        throw new Error(lastError);
      }
      continue;
    }

    const text = await resp.text();
    if (resp.ok) {
      return { text, usedModel: currentModel, usedTier: currentTier };
    }

    let detail = `HTTP ${resp.status}`;
    try {
      const errJson = JSON.parse(text);
      if (errJson?.error?.message) detail = errJson.error.message;
    } catch {
      // ignore parse failure
    }
    lastError = redactSecrets(`${errorPrefix} (${resp.status}, ${currentModel}): ${detail}`, secrets);

    if (isAccountDepletedFailure(resp.status, detail)) {
      depletedKeys.add(currentKey);
      const hasOtherKey = attempts.slice(i + 1).some((a) => !depletedKeys.has(a.apiKey));
      if (hasOtherKey) continue;
      throw new Error(lastError);
    }

    if (!hasMore || !isRetryableStatus(resp.status, detail)) {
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

const FULL_REDESIGN_INTENT_RE =
  /\b(s[ıi]f[ıi]rdan|ba[şs]tan\s+(tasarla|yap|kur|olu[şs]tur|yaz|yenile)|komple\s+de[ğg]i[şs]tir|from\s+scratch|full\s+redesign)\b/i;

const POLISH_INTENT_RE =
  /\b(parlat|art-director|k[ıi]demli\s+[üu]r[üu]n\s+tasar[ıi]mc[ıi]s[ıi])\b/i;

/**
 * Extracts unescaped `customHtmlOverlay` from `currentBlueprintJson` so the prompt
 * avoids JSON-escaping inflation (~25-30% fewer input tokens) and enables exact SEARCH/REPLACE patches.
 */
export function extractCurrentHtmlFromBlueprint(currentBlueprintJson) {
  const base = parseBaseBlueprint(currentBlueprintJson);
  const rawHtml = typeof base.customHtmlOverlay === 'string' ? base.customHtmlOverlay.trim() : '';
  const hasUsableHtml =
    rawHtml.length >= 120 &&
    (/<!doctype\s+html/i.test(rawHtml) || /<html[\s>]/i.test(rawHtml) || /<body[\s>]/i.test(rawHtml));
  const { pages: _unusedPages, customHtmlOverlay: _unusedHtml, ...metadataObj } = base;
  return {
    metadataObj,
    existingHtml: hasUsableHtml ? rawHtml : '',
  };
}

/**
 * Decides whether a request should use token-saving Patch/Diff mode (`<<<PATCH>>>`)
 * or full HTML generation (`<<<HTML>>>`).
 */
export function shouldUsePatchMode({
  existingHtml = '',
  prompt = '',
  fromScratch = false,
  forceFullHtml = false,
} = {}) {
  if (forceFullHtml || fromScratch || !existingHtml) return false;
  if (FULL_REDESIGN_INTENT_RE.test(String(prompt || ''))) return false;
  return true;
}

/**
 * Picks the optimal thinking level without hurting design quality:
 * - Explicit overrides (e.g. self-heal LOW) or user-selected HIGH are always honored.
 * - From-scratch generation, reference-image redesigns, and Art-Director polish keep MEDIUM/HIGH.
 * - Targeted iterative revisions on existing HTML step MEDIUM -> LOW to save ~80% thinking tokens.
 */
export function resolveSmartThinkingLevel({
  requestedLevel = 'MEDIUM',
  explicitOverride,
  patchMode = false,
  hasImages = false,
  prompt = '',
} = {}) {
  if (explicitOverride) {
    return normalizeThinkingLevel(explicitOverride);
  }
  const normalized = normalizeThinkingLevel(requestedLevel);
  if (normalized === 'HIGH' || normalized === 'LOW') {
    return normalized;
  }
  if (patchMode && !hasImages && !POLISH_INTENT_RE.test(String(prompt || ''))) {
    return 'LOW';
  }
  return normalized;
}

function replaceLinesFuzzy(source, search, replace) {
  const srcLines = source.split('\n');
  const searchLines = search.split('\n');
  while (searchLines.length > 0 && searchLines[0].trim() === '') searchLines.shift();
  while (searchLines.length > 0 && searchLines[searchLines.length - 1].trim() === '') {
    searchLines.pop();
  }
  if (searchLines.length === 0) return null;

  const trimmedSearch = searchLines.map((l) => l.trim());
  for (let i = 0; i <= srcLines.length - trimmedSearch.length; i += 1) {
    let allMatch = true;
    for (let j = 0; j < trimmedSearch.length; j += 1) {
      if (srcLines[i + j].trim() !== trimmedSearch[j]) {
        allMatch = false;
        break;
      }
    }
    if (allMatch) {
      // Preserve leading indentation of the first matched line if replace's first line lacks it
      const nextLines = [
        ...srcLines.slice(0, i),
        replace,
        ...srcLines.slice(i + trimmedSearch.length),
      ];
      return nextLines.join('\n');
    }
  }
  return null;
}

/**
 * Applies one or more `<<<SEARCH>>>...<<<REPLACE>>>...<<<END_PATCH>>>` blocks onto `baseHtml`.
 * Tries exact substring matching first, then whitespace-trimmed line sequence matching.
 */
export function applyHtmlPatches(baseHtml, rawPatchBlock) {
  const normalizedBase = String(baseHtml || '').replace(/\r\n/g, '\n');
  const normalizedPatch = String(rawPatchBlock || '').replace(/\r\n/g, '\n');
  const searchMarker = '<<<SEARCH>>>';
  const replaceMarker = '<<<REPLACE>>>';
  const endPatchMarker = '<<<END_PATCH>>>';

  const blocks = [];
  let cursor = 0;
  while (cursor < normalizedPatch.length) {
    const sIdx = normalizedPatch.indexOf(searchMarker, cursor);
    if (sIdx === -1) break;
    const rIdx = normalizedPatch.indexOf(replaceMarker, sIdx + searchMarker.length);
    if (rIdx === -1) break;
    const afterReplace = rIdx + replaceMarker.length;
    const eIdx = normalizedPatch.indexOf(endPatchMarker, afterReplace);
    const nextSearchIdx = normalizedPatch.indexOf(searchMarker, afterReplace);

    let blockEnd;
    let nextCursor;
    if (eIdx !== -1 && (nextSearchIdx === -1 || eIdx < nextSearchIdx)) {
      blockEnd = eIdx;
      nextCursor = eIdx + endPatchMarker.length;
    } else if (nextSearchIdx !== -1) {
      blockEnd = nextSearchIdx;
      nextCursor = nextSearchIdx;
    } else {
      blockEnd = normalizedPatch.length;
      nextCursor = normalizedPatch.length;
    }

    const search = normalizedPatch
      .slice(sIdx + searchMarker.length, rIdx)
      .replace(/^\n/, '')
      .replace(/\n$/, '');
    const replace = normalizedPatch
      .slice(afterReplace, blockEnd)
      .replace(/^\n/, '')
      .replace(/\n$/, '');

    if (search.trim()) {
      blocks.push({ search, replace });
    }
    cursor = nextCursor;
  }

  let working = normalizedBase;
  let appliedCount = 0;
  let failedCount = 0;

  for (const { search, replace } of blocks) {
    const exactIdx = working.indexOf(search);
    if (exactIdx !== -1) {
      working = working.slice(0, exactIdx) + replace + working.slice(exactIdx + search.length);
      appliedCount += 1;
      continue;
    }
    const fuzzy = replaceLinesFuzzy(working, search, replace);
    if (fuzzy !== null) {
      working = fuzzy;
      appliedCount += 1;
      continue;
    }
    failedCount += 1;
  }

  return {
    html: working,
    appliedCount,
    failedCount,
    totalCount: blocks.length,
  };
}

function buildMergedBlueprintFromMeta(baseBlueprint, meta, html) {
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
  return mergedBlueprint;
}

/**
 * Resiliently parses Gemini output into `{ assistantMessage, transcript, versionLabel, changeTags, blueprintJson, appliedMode, patchCount }`:
 * 1) Delimited `<<<META>>> ... <<<PATCH>>> ... <<<END>>>` incremental search/replace patch envelope.
 * 2) Delimited `<<<META>>> ... <<<HTML>>> ... <<<END>>>` full HTML envelope (zero JSON-escaping risk).
 * 3) Legacy JSON payload via `extractJsonObject`.
 * 4) Raw `<!DOCTYPE html>` / `<html>` fallback with synthesized metadata.
 */
export function parseGeminiEnvelope(rawText, currentBlueprintJson = '{}') {
  const text = typeof rawText === 'string' ? rawText.trim() : '';
  if (!text) {
    throw new Error('Gemini boş yanıt döndürdü.');
  }

  const metaMarker = '<<<META>>>';
  const patchMarker = '<<<PATCH>>>';
  const htmlMarker = '<<<HTML>>>';
  const endMarker = '<<<END>>>';
  const metaIdx = text.indexOf(metaMarker);
  const patchIdx = text.indexOf(patchMarker);
  const htmlIdx = text.indexOf(htmlMarker);

  // Tier 1A: <<<META>>> ... <<<PATCH>>> ... (optional <<<END>>>)
  if (patchIdx !== -1 && (htmlIdx === -1 || patchIdx < htmlIdx)) {
    const metaRaw =
      metaIdx !== -1 && patchIdx > metaIdx
        ? text.slice(metaIdx + metaMarker.length, patchIdx).trim()
        : '';
    const afterPatch = text.slice(patchIdx + patchMarker.length);
    const endIdx = afterPatch.indexOf(endMarker);
    const patchRaw = endIdx !== -1 ? afterPatch.slice(0, endIdx) : afterPatch;

    let meta = {};
    if (metaRaw) {
      try {
        meta = JSON.parse(extractJsonObject(metaRaw));
      } catch {
        meta = {};
      }
    }

    const baseBlueprint = parseBaseBlueprint(currentBlueprintJson);
    const baseHtml = typeof baseBlueprint.customHtmlOverlay === 'string' ? baseBlueprint.customHtmlOverlay : '';
    const patched = applyHtmlPatches(baseHtml, patchRaw);

    if (!baseHtml || patched.totalCount === 0 || patched.appliedCount === 0 || patched.failedCount > 0) {
      const err = new Error(
        `Yama bloğu mevcut HTML ile eşleşmedi (${patched.appliedCount}/${patched.totalCount}).`
      );
      err.code = 'PATCH_APPLY_FAILED';
      throw err;
    }

    const mergedBlueprint = buildMergedBlueprintFromMeta(baseBlueprint, meta, patched.html);
    return {
      assistantMessage:
        typeof meta.assistantMessage === 'string' && meta.assistantMessage.trim()
          ? meta.assistantMessage.trim()
          : 'Prototip yamalandı.',
      transcript:
        typeof meta.transcript === 'string' && meta.transcript.trim()
          ? meta.transcript.trim()
          : null,
      versionLabel:
        typeof meta.versionLabel === 'string' && meta.versionLabel.trim()
          ? meta.versionLabel.trim()
          : 'Hızlı Revizyon',
      changeTags: normalizeChangeTags(meta.changeTags),
      blueprintJson: JSON.stringify(mergedBlueprint),
      appliedMode: 'patch',
      patchCount: patched.appliedCount,
    };
  }

  // Tier 1B: <<<META>>> ... <<<HTML>>> ... (optional <<<END>>>)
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
    const mergedBlueprint = buildMergedBlueprintFromMeta(baseBlueprint, meta, html);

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
      appliedMode: 'full',
      patchCount: 0,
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

export function formatCurrentDateNoteTr(date = new Date()) {
  const formatted = date.toLocaleDateString('tr-TR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
  const year = date.getUTCFullYear();
  const quarter = Math.floor(date.getUTCMonth() / 3) + 1;
  return `Bugünün tarihi: ${formatted} (Q${quarter} ${year}). Tüm mock tarih, dönem ve çeyrekleri bu tarihe göre güncel üret (son 30 gün, Q${quarter} ${year}).`;
}

export function buildGenerateContents(body, { forceFullHtml = false } = {}) {
  const rawHistory = Array.isArray(body?.history) ? body.history.slice(-6) : [];
  const contents = [];
  for (const item of rawHistory) {
    if (item?.isError) continue;
    const raw = extractHistoryText(item);
    if (!raw) continue;
    const text = raw.length > 360 ? `${raw.slice(0, 357)}...` : raw;
    contents.push({
      role: item.role === 'assistant' || item.role === 'model' ? 'model' : 'user',
      parts: [{ text }],
    });
  }

  const promptStr = typeof body?.prompt === 'string' ? body.prompt.trim() : '';
  const hasAudio = typeof body?.audioBase64 === 'string' && body.audioBase64.trim().length > 0;
  const refImages = normalizeReferenceImages(body?.images);
  const fromScratch = Boolean(body?.fromScratch);
  const { metadataObj, existingHtml } = extractCurrentHtmlFromBlueprint(body?.currentBlueprintJson);
  const patchMode = shouldUsePatchMode({
    existingHtml,
    prompt: promptStr,
    fromScratch,
    forceFullHtml,
  });

  const compactMetaJson = JSON.stringify(metadataObj);
  const htmlSection = existingHtml
    ? `\n\nMevcut HTML Kodu (değişikliklerde <<<SEARCH>>> için buradan birebir alıntıla):\n<<<CURRENT_HTML>>>\n${existingHtml}\n<<<END_CURRENT_HTML>>>`
    : '';
  const modeNote = patchMode
    ? '\n\nYanıt Modu: HIZLI YAMA (<<<PATCH>>>). Tüm HTML\'i tekrar yazma; yalnızca değişen blokları <<<SEARCH>>> / <<<REPLACE>>> / <<<END_PATCH>>> olarak ver.'
    : '\n\nYanıt Modu: TAM HTML (<<<HTML>>>). Eksiksiz, kendi kendine yeten tek dosyalık HTML5+CSS3+JS döndür.';
  const imageNote = refImages.length > 0
    ? `\n\nEkli referans görseller: ${refImages.length} adet ekran görüntüsü/eskiz/logo eklendi. Bunları renk paleti, düzen, görsel dil ve marka kimliği açısından referans alarak tasarımı oluştur.`
    : '';
  const dateNote = `\n\n${formatCurrentDateNoteTr()}`;
  const userText =
    `Mevcut Prototip Metadata JSON:\n${compactMetaJson}` +
    htmlSection +
    `\n\nKullanıcı talebi:\n` +
    (promptStr || (hasAudio
      ? "Ekli ses kaydını Türkçe olarak yazıya dök, talebi anla ve prototipi buna göre güncelle."
      : refImages.length > 0
        ? 'Ekli referans görsellere uygun modern, responsive bir tasarım oluştur.'
        : '')) +
    modeNote +
    dateNote +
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

  const effectiveThinkingLevel = resolveSmartThinkingLevel({
    requestedLevel: body?.thinkingLevel,
    explicitOverride: body?.thinkingLevelOverride,
    patchMode,
    hasImages: refImages.length > 0,
    prompt: promptStr,
  });

  return {
    contents,
    patchMode,
    effectiveThinkingLevel,
  };
}

export async function executeGeminiGenerate(body, serverKeyOrConfig = '') {
  const { attempts, secrets } = buildExecutionAttempts({
    requestedModel: body?.model,
    userApiKey: body?.apiKey,
    serverKeyOrConfig,
  });

  let forceFullHtml = false;
  let built = buildGenerateContents(body, { forceFullHtml });
  let currentThinking = built.effectiveThinkingLevel;
  const depletedKeys = new Set();
  let lastTruncErr = null;
  let patchRecoveryDone = false;

  for (let i = 0; i < attempts.length; i += 1) {
    const attempt = attempts[i];
    if (depletedKeys.has(attempt.apiKey)) continue;
    const hasMore = attempts.slice(i + 1).some((a) => !depletedKeys.has(a.apiKey));

    let text;
    let usedModel;
    let usedTier;
    try {
      const resp = await postGeminiWithFallback({
        attempts: [attempt],
        secrets,
        thinkingLevel: currentThinking,
        payload: {
          systemInstruction: { parts: [{ text: SYSTEM_INSTRUCTION_TR }] },
          contents: built.contents,
          generationConfig: {
            temperature: built.patchMode ? 0.35 : 0.55,
            maxOutputTokens: getMaxOutputTokensForThinking(currentThinking),
          },
        },
        totalTimeoutMs: 260_000,
        errorPrefix: 'Gemini API hatası',
      });
      text = resp.text;
      usedModel = resp.usedModel;
      usedTier = resp.usedTier;
    } catch (err) {
      const safeMsg = redactSecrets(err instanceof Error ? err.message : String(err), secrets);
      lastTruncErr = safeMsg;
      const statusMatch = safeMsg.match(/\((\d{3}),/);
      const statusCode = statusMatch ? Number(statusMatch[1]) : 0;
      if (isAccountDepletedFailure(statusCode, safeMsg)) {
        depletedKeys.add(attempt.apiKey);
        const hasOtherKey = attempts.slice(i + 1).some((a) => !depletedKeys.has(a.apiKey));
        if (hasOtherKey) continue;
        throw new Error(safeMsg);
      }
      if (hasMore && (statusCode === 0 || isRetryableStatus(statusCode, safeMsg))) {
        continue;
      }
      throw new Error(safeMsg);
    }

    let data;
    try {
      data = JSON.parse(text);
    } catch (err) {
      throw new Error(redactSecrets(`Gemini JSON yanıt hatası: ${err?.message || err}`, secrets));
    }

    const rawFinish = data?.candidates?.[0]?.finishReason;
    if (String(rawFinish || '').toUpperCase() === 'MAX_TOKENS') {
      lastTruncErr = formatFinishReasonError(rawFinish, usedModel);
      if (hasMore || currentThinking !== 'LOW') {
        currentThinking = 'LOW';
        if (!hasMore) attempts.push(attempt);
        continue;
      }
      throw new Error(lastTruncErr);
    }

    const finishErr = formatFinishReasonError(rawFinish, usedModel);
    if (finishErr) {
      throw new Error(finishErr);
    }

    const rawText = extractCandidateText(data);
    if (!rawText.trim()) {
      const reason = data?.promptFeedback?.blockReason;
      if (reason) throw new Error(`Gemini isteği engellendi: ${reason}`);
      if (hasMore) continue;
      throw new Error('Gemini yanıtında metin içeriği bulunamadı.');
    }

    let parsedEnvelope;
    try {
      parsedEnvelope = parseGeminiEnvelope(rawText, body?.currentBlueprintJson);
    } catch (parseErr) {
      if (parseErr?.code === 'PATCH_APPLY_FAILED' && !patchRecoveryDone) {
        patchRecoveryDone = true;
        forceFullHtml = true;
        built = buildGenerateContents(body, { forceFullHtml: true });
        currentThinking = 'LOW';
        attempts.splice(i + 1, 0, attempt);
        continue;
      }
      throw parseErr;
    }

    let parsedHtml = '';
    try {
      parsedHtml = JSON.parse(parsedEnvelope.blueprintJson)?.customHtmlOverlay || '';
    } catch {
      parsedHtml = '';
    }
    if (isHtmlTruncated(parsedHtml)) {
      lastTruncErr = `Yanıt eksik kesildi (<script> kapanmadı, ${usedModel}).`;
      if (hasMore || currentThinking !== 'LOW') {
        currentThinking = 'LOW';
        if (!hasMore) attempts.push(attempt);
        continue;
      }
      throw new Error(lastTruncErr);
    }

    return { ...parsedEnvelope, usedModel, usedTier };
  }

  throw new Error(lastTruncErr || 'Gemini yanıtı tamamlanamadı.');
}

export function computeIdleStallTimeoutMs(
  hasReceivedChunk,
  remainingMs,
  hasMore,
  thinkingLevel = 'MEDIUM'
) {
  if (hasReceivedChunk) {
    return Math.min(45_000, Math.max(5_000, remainingMs));
  }
  return computeAttemptTimeoutMs(remainingMs, hasMore, thinkingLevel);
}

/**
 * True SSE streaming generator calling Google's `:streamGenerateContent?alt=sse`.
 * Automatically fails over from depleted Paid key (402/403/429) to Free backup key (`GEMINI_FREE_API_KEY`).
 * Emits `status`, `progress`, `done`, or throws (so caller emits `error`).
 */
export async function executeGeminiGenerateStream(
  body,
  serverKeyOrConfig = '',
  sendEvent = () => {},
  { signal: externalSignal } = {}
) {
  const { attempts, secrets } = buildExecutionAttempts({
    requestedModel: body?.model,
    userApiKey: body?.apiKey,
    serverKeyOrConfig,
  });

  let forceFullHtml = false;
  let built = buildGenerateContents(body, { forceFullHtml });
  let activeThinkingLevel = built.effectiveThinkingLevel;
  const deadline = Date.now() + 260_000;
  const depletedKeys = new Set();
  let lastError = null;
  let patchRecoveryDone = false;

  sendEvent('status', {
    stage: 'connecting',
    model: attempts[0].model,
    tier: attempts[0].tier,
    thinkingLevel: activeThinkingLevel,
    mode: built.patchMode ? 'patch' : 'full',
  });

  for (let i = 0; i < attempts.length; i += 1) {
    if (externalSignal?.aborted) {
      throw new Error('İstemci bağlantıyı kapattı.');
    }
    const attempt = attempts[i];
    if (depletedKeys.has(attempt.apiKey)) continue;

    const currentModel = attempt.model;
    const currentKey = attempt.apiKey;
    const currentTier = attempt.tier;
    const hasMore = attempts.slice(i + 1).some((a) => !depletedKeys.has(a.apiKey));
    const url = `${GEMINI_API_BASE}/${currentModel}:streamGenerateContent?alt=sse`;

    if (i > 0 && !patchRecoveryDone) {
      sendEvent('status', {
        stage: currentTier === 'free' ? 'free-fallback' : 'fallback',
        model: currentModel,
        tier: currentTier,
        thinkingLevel: activeThinkingLevel,
        mode: built.patchMode ? 'patch' : 'full',
      });
    }

    const genConfig = {
      temperature: built.patchMode ? 0.35 : 0.55,
      maxOutputTokens: getMaxOutputTokensForThinking(activeThinkingLevel),
    };
    if (currentModel.startsWith('gemini-4-')) {
      genConfig.thinkingConfig = {
        thinkingLevel: activeThinkingLevel,
        includeThoughts: true,
      };
    }

    const abortController = new AbortController();
    const onExternalAbort = () => abortController.abort(new Error('client_disconnected'));
    if (externalSignal) {
      if (externalSignal.aborted) {
        onExternalAbort();
      } else {
        externalSignal.addEventListener('abort', onExternalAbort, { once: true });
      }
    }
    const deadlineRemainingMs = Math.max(5_000, deadline - Date.now());
    const overallTimer = setTimeout(
      () => abortController.abort(new Error('overall_timeout')),
      deadlineRemainingMs
    );
    let idleTimer = null;
    const resetIdleTimer = (hasReceivedChunk) => {
      if (idleTimer) clearTimeout(idleTimer);
      const stallMs = computeIdleStallTimeoutMs(
        hasReceivedChunk,
        deadline - Date.now(),
        hasMore,
        activeThinkingLevel
      );
      idleTimer = setTimeout(() => abortController.abort(new Error('idle_timeout')), stallMs);
    };
    resetIdleTimer(false);
    let rawText = '';
    let thinkingChars = 0;
    let lastEmitAt = 0;
    let lastFinishReason = null;

    try {
      const resp = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': currentKey,
        },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: SYSTEM_INSTRUCTION_TR }] },
          contents: built.contents,
          generationConfig: genConfig,
        }),
        signal: abortController.signal,
      });

      if (!resp.ok) {
        const errBody = await resp.text().catch(() => '');
        let detail = `HTTP ${resp.status}`;
        try {
          const errJson = JSON.parse(errBody);
          if (errJson?.error?.message) detail = errJson.error.message;
        } catch {
          // ignore
        }
        lastError = redactSecrets(
          `Gemini API hatası (${resp.status}, ${currentModel}): ${detail}`,
          secrets
        );
        if (isAccountDepletedFailure(resp.status, detail)) {
          depletedKeys.add(currentKey);
          const hasOtherKey = attempts.slice(i + 1).some((a) => !depletedKeys.has(a.apiKey));
          if (hasOtherKey) continue;
          throw new Error(lastError);
        }
        if (!hasMore || !isRetryableStatus(resp.status, detail)) {
          throw new Error(lastError);
        }
        continue;
      }

      if (!resp.body) {
        throw new Error(`Gemini akış gövdesi alınamadı (${currentModel}).`);
      }

      const reader = resp.body.getReader();
      const decoder = new TextDecoder('utf-8');
      let buffer = '';

      const processSseLine = (line) => {
        const trimmed = line.trim();
        if (!trimmed.startsWith('data:')) return;
        const payloadStr = trimmed.slice(5).trim();
        if (!payloadStr || payloadStr === '[DONE]') return;
        let chunkJson;
        try {
          chunkJson = JSON.parse(payloadStr);
        } catch {
          return;
        }
        const cand = chunkJson?.candidates?.[0];
        if (cand?.finishReason) {
          lastFinishReason = cand.finishReason;
        }
        const parts = cand?.content?.parts;
        if (!Array.isArray(parts)) return;
        for (const p of parts) {
          if (typeof p?.text !== 'string' || !p.text) continue;
          if (p.thought) {
            thinkingChars += p.text.length;
            const now = Date.now();
            if (now - lastEmitAt >= 600) {
              lastEmitAt = now;
              sendEvent('progress', {
                model: currentModel,
                tier: currentTier,
                thinking: true,
                chars: thinkingChars,
                mode: built.patchMode ? 'patch' : 'full',
              });
            }
          } else {
            rawText += p.text;
            const now = Date.now();
            if (rawText.length === p.text.length || now - lastEmitAt >= 350 || rawText.length % 400 < p.text.length) {
              lastEmitAt = now;
              const isPatchStream = rawText.includes('<<<PATCH>>>');
              sendEvent('progress', {
                model: currentModel,
                tier: currentTier,
                thinking: false,
                chars: rawText.length,
                mode: isPatchStream ? 'patch' : 'full',
              });
            }
          }
        }
      };

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        resetIdleTimer(true);
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split(/\r?\n/);
        buffer = lines.pop() ?? '';
        for (const line of lines) {
          processSseLine(line);
        }
      }
      if (buffer.trim()) {
        processSseLine(buffer);
      }

      if (String(lastFinishReason || '').toUpperCase() === 'MAX_TOKENS') {
        lastError = formatFinishReasonError(lastFinishReason, currentModel);
        if (hasMore || activeThinkingLevel !== 'LOW') {
          activeThinkingLevel = 'LOW';
          const nextAttempt = attempts.slice(i + 1).find((a) => !depletedKeys.has(a.apiKey)) || attempt;
          sendEvent('status', {
            stage: 'recovery',
            model: nextAttempt.model,
            tier: nextAttempt.tier,
            thinkingLevel: 'LOW',
            mode: built.patchMode ? 'patch' : 'full',
          });
          if (!hasMore) {
            attempts.push(attempt);
          }
          continue;
        }
        throw new Error(lastError);
      }

      const finishErr = formatFinishReasonError(lastFinishReason, currentModel);
      if (finishErr) {
        throw new Error(finishErr);
      }

      if (!rawText.trim()) {
        lastError = `Gemini yanıtında metin içeriği bulunamadı (${currentModel}).`;
        if (hasMore) continue;
        throw new Error(lastError);
      }

      let parsedEnvelope;
      try {
        parsedEnvelope = parseGeminiEnvelope(rawText, body?.currentBlueprintJson);
      } catch (parseErr) {
        if (parseErr?.code === 'PATCH_APPLY_FAILED' && !patchRecoveryDone) {
          patchRecoveryDone = true;
          forceFullHtml = true;
          built = buildGenerateContents(body, { forceFullHtml: true });
          activeThinkingLevel = 'LOW';
          sendEvent('status', {
            stage: 'recovery',
            model: currentModel,
            tier: currentTier,
            thinkingLevel: 'LOW',
            mode: 'full',
          });
          attempts.splice(i + 1, 0, attempt);
          continue;
        }
        throw parseErr;
      }

      let parsedHtml = '';
      try {
        parsedHtml = JSON.parse(parsedEnvelope.blueprintJson)?.customHtmlOverlay || '';
      } catch {
        parsedHtml = '';
      }
      if (isHtmlTruncated(parsedHtml)) {
        lastError = `Yanıt eksik kesildi (<script> kapanmadı, ${currentModel}).`;
        if (hasMore || activeThinkingLevel !== 'LOW') {
          activeThinkingLevel = 'LOW';
          const nextAttempt = attempts.slice(i + 1).find((a) => !depletedKeys.has(a.apiKey)) || attempt;
          sendEvent('status', {
            stage: 'recovery',
            model: nextAttempt.model,
            tier: nextAttempt.tier,
            thinkingLevel: 'LOW',
            mode: built.patchMode ? 'patch' : 'full',
          });
          if (!hasMore) {
            attempts.push(attempt);
          }
          continue;
        }
        throw new Error(lastError);
      }

      sendEvent('done', { ...parsedEnvelope, usedModel: currentModel, usedTier: currentTier });
      return { ...parsedEnvelope, usedModel: currentModel, usedTier: currentTier };
    } catch (err) {
      if (externalSignal?.aborted) {
        throw new Error('İstemci bağlantıyı kapattı.');
      }
      const safeErr = redactSecrets(
        err instanceof Error ? err.message : String(err),
        secrets
      );
      lastError = safeErr;
      const nonRetryableFinish =
        safeErr.includes('maksimum token sınırına') || safeErr.includes('güvenlik filtresi');
      const remainingValid = attempts.slice(i + 1).some((a) => !depletedKeys.has(a.apiKey));
      if (
        remainingValid &&
        rawText.length === 0 &&
        !nonRetryableFinish &&
        !safeErr.includes('(400,') &&
        !safeErr.includes('(401,') &&
        !(safeErr.includes('(403,') && !isBillingOrQuotaFailure(403, safeErr))
      ) {
        continue;
      }
      throw new Error(safeErr);
    } finally {
      clearTimeout(overallTimer);
      if (idleTimer) clearTimeout(idleTimer);
      if (externalSignal) {
        externalSignal.removeEventListener('abort', onExternalAbort);
      }
    }
  }

  throw new Error(lastError || 'Gemini akış hatası: Tüm modeller başarısız oldu.');
}

export async function executeGeminiCheck(body, serverKeyOrConfig = '') {
  const { attempts, secrets } = buildExecutionAttempts({
    requestedModel: body?.model,
    userApiKey: body?.apiKey,
    serverKeyOrConfig,
  });
  const model = validateModelName(body?.model);

  const { usedModel, usedTier } = await postGeminiWithFallback({
    attempts,
    secrets,
    thinkingLevel: 'LOW',
    payload: {
      contents: [{ role: 'user', parts: [{ text: 'Yanıt olarak yalnızca: BAGLANTI_OK' }] }],
      generationConfig: { temperature: 0.0, maxOutputTokens: 128 },
    },
    totalTimeoutMs: 35_000,
    errorPrefix: 'Bağlantı reddedildi',
  });

  const message =
    usedTier === 'free'
      ? `Bağlantı başarılı (${usedModel} · ücretsiz yedek)`
      : usedModel !== model
        ? `Bağlantı başarılı (${usedModel}, ${model} yedeği)`
        : `Bağlantı başarılı (${usedModel})`;

  return { message, usedModel, usedTier };
}

const EXPORT_SYSTEM_INSTRUCTION_TR = `Sen DesigNTT'nin kurumsal yazılım mimarisi ve çoklu teknoloji çıktısı üreten kıdemli çözüm mimarısın.
Görevin: Kullanıcının özel mimari/servis talebine ve seçtiği Frontend + Backend teknolojilerine uygun, üretime hazır 2 ila 6 temiz kaynak dosya üretmektir.

YANIT FORMATI (harfiyen uy, JSON kaçışı veya açıklama yazma):
<<<SUMMARY>>>
Kısa 1 cümle Türkçe özet.
<<<FILE:backend/src/main/java/com/ntt/app/service/OrderService.java>>>
...dosya içeriği...
<<<END_FILE>>>

Kurallar:
- Yalnızca güvenli göreli dosya yolları kullan (ör. src/..., backend/src/...; asla .., mutlak yol veya sürücü harfi kullanma).
- Dosyaların içine markdown kod çiti (\`\`\`) koyma; doğrudan saf kaynak kodu yaz.
- Seçilen Frontend/Backend yığınına uygun gerçekçi, idiomatik, üretime yakın kod üret (tip güvenliği, hata yönetimi, konfigürasyon).
- Native bileşenlere ayırma veya servis ekleme istendiğinde mevcut repository yapısına uyumlu temiz \`src/services/dataService.ts\`, modüler native bileşenler ve güncel \`INTEGRATION.md\` notları da üret.`;

function validateSafeExportPath(rawPath) {
  if (typeof rawPath !== 'string' || rawPath.includes('\0')) return null;
  if (rawPath !== rawPath.trim()) return null;
  const normalized = rawPath.replaceAll('\\', '/');
  if (!normalized || normalized.startsWith('/') || normalized.includes(':')) return null;
  const segments = normalized.split('/');
  for (const seg of segments) {
    if (!seg || seg === '.' || seg === '..') return null;
    if (/[<>:"|?*\x00-\x1f]/.test(seg)) return null;
    if (seg.endsWith('.') || seg.endsWith(' ')) return null;
  }
  return segments.join('/');
}

function stripSingleCodeFence(raw) {
  const trimmed = String(raw || '').trim();
  const match = trimmed.match(/^```[a-zA-Z0-9_-]*\s*\r?\n([\s\S]*?)\r?\n?```$/);
  return match ? match[1] : String(raw || '').replace(/^\r?\n+|\r?\n+$/g, '');
}

/**
 * Parses delimited export file blocks:
 *   <<<SUMMARY>>>
 *   ...
 *   <<<FILE:relative/path>>>
 *   ...code...
 *   <<<END_FILE>>>
 * Strictly validates every relative path and silently skips unsafe paths.
 */
export function parseExportFilesEnvelope(rawText) {
  const text = typeof rawText === 'string' ? rawText : '';
  let summary = 'Özel mimari dosyaları eklendi.';
  const files = {};

  const summaryMarker = '<<<SUMMARY>>>';
  const summaryIdx = text.indexOf(summaryMarker);
  if (summaryIdx !== -1) {
    const afterSummary = text.slice(summaryIdx + summaryMarker.length);
    const nextFileIdx = afterSummary.indexOf('<<<FILE:');
    const rawSummary = (nextFileIdx !== -1 ? afterSummary.slice(0, nextFileIdx) : afterSummary).trim();
    if (rawSummary) {
      summary = rawSummary.split(/\r?\n/)[0].trim().slice(0, 180) || summary;
    }
  }

  const fileOpenRe = /<<<FILE:([^\r\n>]+)>>>/g;
  const matches = [...text.matchAll(fileOpenRe)];
  for (let i = 0; i < matches.length; i += 1) {
    const m = matches[i];
    const candidatePath = m[1].trim();
    const contentStart = m.index + m[0].length;
    const nextOpenStart = i + 1 < matches.length ? matches[i + 1].index : text.length;
    let block = text.slice(contentStart, nextOpenStart);
    const endIdx = block.indexOf('<<<END_FILE>>>');
    if (endIdx !== -1) {
      block = block.slice(0, endIdx);
    }
    const safePath = validateSafeExportPath(candidatePath);
    if (!safePath) continue;
    const content = stripSingleCodeFence(block);
    if (!content.trim()) continue;
    files[safePath] = content;
  }

  return { summary, files };
}

export async function executeGeminiExportFiles(body, serverKeyOrConfig = '') {
  const { attempts, secrets } = buildExecutionAttempts({
    requestedModel: body?.model,
    userApiKey: body?.apiKey,
    serverKeyOrConfig,
  });
  const customPrompt = typeof body?.customPrompt === 'string' ? body.customPrompt.trim() : '';
  if (!customPrompt) {
    throw new Error('Özel mimari talebi boş olamaz.');
  }

  const frontend = typeof body?.frontend === 'string' && body.frontend.trim() ? body.frontend.trim() : 'react';
  const backend = typeof body?.backend === 'string' && body.backend.trim() ? body.backend.trim() : 'none';
  const appName = typeof body?.appName === 'string' ? body.appName.trim() : 'DesigNTT App';
  const clientName = typeof body?.clientName === 'string' ? body.clientName.trim() : 'Kurumsal Müşteri';
  const integration = typeof body?.integration === 'string' ? body.integration.trim() : 'Bağımsız';
  const existingFiles = Array.isArray(body?.existingFiles)
    ? body.existingFiles.filter((f) => typeof f === 'string').slice(0, 40)
    : [];

  const userText = [
    `Uygulama: ${appName}`,
    `Müşteri: ${clientName}`,
    `Entegrasyon: ${integration}`,
    `Frontend Stack: ${frontend}`,
    `Backend Stack: ${backend}`,
    existingFiles.length > 0 ? `Mevcut dosyalar: ${existingFiles.join(', ')}` : '',
    '',
    `Özel çıktı / mimari talebi:\n${customPrompt}`,
    '',
    '2 ila 6 adet eksiksiz, üretime hazır yeni veya güncellenmiş dosyayı <<<SUMMARY>>> ve <<<FILE:path>>>...<<<END_FILE>>> formatında üret.',
  ]
    .filter((line) => line !== undefined)
    .join('\n');

  const { text, usedModel, usedTier } = await postGeminiWithFallback({
    attempts,
    secrets,
    thinkingLevel: 'MEDIUM',
    payload: {
      systemInstruction: { parts: [{ text: EXPORT_SYSTEM_INSTRUCTION_TR }] },
      contents: [{ role: 'user', parts: [{ text: userText }] }],
      generationConfig: {
        temperature: 0.35,
        maxOutputTokens: 24576,
      },
    },
    totalTimeoutMs: 180_000,
    errorPrefix: 'AI dışa aktarma hatası',
  });

  let data;
  try {
    data = JSON.parse(text);
  } catch (err) {
    throw new Error(redactSecrets(`Gemini JSON yanıt hatası: ${err?.message || err}`, secrets));
  }

  const rawText = extractCandidateText(data);
  if (!rawText.trim()) {
    throw new Error('Gemini boş yanıt döndürdü.');
  }

  const { summary, files } = parseExportFilesEnvelope(rawText);
  if (Object.keys(files).length === 0) {
    throw new Error('AI yanıtından güvenli bir dosya çıkarılamadı.');
  }

  return { summary, files, usedModel, usedTier };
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
