import type {
  AppBlueprint,
  AppPageSpec,
  ChartSpec,
  ChatMessage,
  ReferenceImage,
  ThemeTokens,
  ThinkingLevel,
} from '../types/studio';
import { DEFAULT_GEMINI_MODEL, invokeGeminiGenerateBlueprint } from './tauriBridge';

export const GEMINI_SYSTEM_PROMPT = `Sen DesigNTT'nin kıdemli Ürün Mimarı ve Arayüz Tasarımcısısın.
Her sektör (e-ticaret, fintech, telekom, sağlık, SaaS, tüketici, SAP/kurumsal) için %100 kendi içinde çalışan, etkileşimli HTML5+CSS3+JS prototipleri üretir veya revize edersin.

YANIT FORMATI (HTML'i ASLA JSON içine gömme):
<<<META>>>
{"assistantMessage":"En fazla 12 kelimelik net Türkçe özet","transcript":"","versionLabel":"2-3 kelimelik sürüm","changeTags":["Etiket1","Etiket2"],"appName":"...","clientName":"...","tagline":"...","domainPreview":"...","sector":"...","recommendedView":"desktop veya mobile","pocCategory":"sap-portal | field-mobile | consumer-mobile | custom","integration":"..."}
<<<HTML>>>
<!DOCTYPE html>
<html lang="tr">...eksiksiz, temiz, ~260 satır altı interaktif HTML5+CSS3+JS...</html>
<<<END>>>

KURALLAR:
1. ASLA dış CDN, Google Fonts, dış script, Tailwind CDN veya dış resim URL'i KULLANMA. System font stack, inline SVG ikonlar, saf CSS3 (:root --primary/--brand değişkenleri, tabular-nums) ve vanilla JS kullan.
2. TAM RESPONSIVE ZORUNLULUĞU: Her ekran @media (max-width: 640px) ile 390px mobilde kusursuz çalışmalıdır. html, body { height: 100%; margin: 0; } kullan (iframe içinde 100dvh/100vh KULLANMA — alt menüyü havada bırakır!); kök düzen height:100%; display:flex; flex-direction:column; <main style="flex:1; min-height:0; overflow-y:auto;"> olmalı. Masaüstü kenar çubukları <=640px'te üst/yatay sekme veya alt menüye dönüşmeli, çok sütunlu gridler tek sütun (veya 2 KPI) olmalı, tablolar overflow-x:auto içinde olmalı. scrollWidth <= innerWidth!
3. Telefon çerçevesi zaten saat/pil gösterdiği için HTML içine ASLA sahte iOS status bar (09:41, 4G, pil) çizme.
4. Referans görsel/ekran/logo eklendiyse renk paletini, düzeni ve marka hissini doğrudan ondan al.
5. Mevcut prototip revize ediliyorsa çalışan sekmeleri, sepet/modal/drawer/imza/QR etkileşimlerini koru. Tüm metinler doğal Türkçe olsun, konsol hatası bırakma.
6. BOŞ EKRAN VE ReferenceError YASAĞI: <main> alanını boş bırakıp her şeyi JS render() sonrasına atma; ilk sekmenin gerçek KPI kartları, grafikleri ve tablosu doğrudan ilk HTML iskeletinde görünür olsun. IIFE içine gizlenmiş fonksiyonları inline onclick="fn()" ile ASLA çağırma; tüm olayları data-tab / data-period + document.addEventListener('click', ...) delegasyonuyla bağla (veya fonksiyonları window üzerine ata). 5 sekmeli uygulamalarda bile temiz yardımcı fonksiyonlarla ~350-450 satırda bitir.`;

export interface GenerateRevisionResult {
  assistantMessage: string;
  transcript: string;
  versionLabel: string;
  changeTags: string[];
  blueprint: AppBlueprint;
  usedDemoEngine: boolean;
  usedModel?: string;
  usedTier?: 'paid' | 'free' | 'user';
  appliedMode?: 'patch' | 'full';
}

export interface PresetCatalogEntry {
  id: string;
  title: string;
  sector: string;
  description: string;
  blueprint: AppBlueprint;
}

function deepClone<T>(obj: T): T {
  return JSON.parse(JSON.stringify(obj)) as T;
}

export function validateAndMergeBlueprint(
  rawJson: string,
  fallback: AppBlueprint
): AppBlueprint {
  const trimmed = rawJson.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidateStr = fenced?.[1]?.trim() ?? trimmed;
  const first = candidateStr.indexOf('{');
  const last = candidateStr.lastIndexOf('}');
  const jsonSlice = first >= 0 && last > first ? candidateStr.slice(first, last + 1) : candidateStr;

  const parsed = JSON.parse(jsonSlice) as Partial<AppBlueprint>;

  const validMode =
    parsed.theme?.mode === 'light' || parsed.theme?.mode === 'dark'
      ? parsed.theme.mode
      : fallback.theme.mode;

  const validRadius =
    parsed.theme?.borderRadius === 'md' ||
    parsed.theme?.borderRadius === 'lg' ||
    parsed.theme?.borderRadius === 'xl' ||
    parsed.theme?.borderRadius === '2xl'
      ? parsed.theme.borderRadius
      : fallback.theme.borderRadius;

  const validAnim =
    parsed.animationStyle === 'smooth' ||
    parsed.animationStyle === 'snappy' ||
    parsed.animationStyle === 'executive'
      ? parsed.animationStyle
      : fallback.animationStyle;

  const pages: AppPageSpec[] =
    Array.isArray(parsed.pages) && parsed.pages.length > 0
      ? parsed.pages.filter((p): p is AppPageSpec => Boolean(p && p.id && p.title && p.navLabel))
      : fallback.pages;

  const customHtmlOverlay =
    typeof parsed.customHtmlOverlay === 'string' && parsed.customHtmlOverlay.trim().length > 40
      ? parsed.customHtmlOverlay
      : fallback.customHtmlOverlay;

  const renderMode =
    parsed.renderMode === 'sandbox' || parsed.renderMode === 'blueprint'
      ? parsed.renderMode
      : customHtmlOverlay
        ? 'sandbox'
        : fallback.renderMode ?? 'blueprint';

  const recommendedView =
    parsed.recommendedView === 'desktop' ||
    parsed.recommendedView === 'mobile' ||
    parsed.recommendedView === 'split'
      ? parsed.recommendedView
      : fallback.recommendedView;

  const pocCategory =
    parsed.pocCategory === 'sap-portal' ||
    parsed.pocCategory === 'field-mobile' ||
    parsed.pocCategory === 'consumer-mobile' ||
    parsed.pocCategory === 'custom'
      ? parsed.pocCategory
      : fallback.pocCategory;

  return {
    appName:
      typeof parsed.appName === 'string' && parsed.appName.trim()
        ? parsed.appName
        : fallback.appName,
    clientName:
      typeof parsed.clientName === 'string' && parsed.clientName.trim()
        ? parsed.clientName
        : fallback.clientName,
    tagline: typeof parsed.tagline === 'string' ? parsed.tagline : fallback.tagline,
    domainPreview:
      typeof parsed.domainPreview === 'string' && parsed.domainPreview.trim()
        ? parsed.domainPreview
        : fallback.domainPreview,
    sector: typeof parsed.sector === 'string' && parsed.sector.trim() ? parsed.sector : fallback.sector,
    theme: {
      primary: parsed.theme?.primary || fallback.theme.primary,
      secondary: parsed.theme?.secondary || fallback.theme.secondary,
      accent: parsed.theme?.accent || fallback.theme.accent,
      background: parsed.theme?.background || fallback.theme.background,
      surface: parsed.theme?.surface || fallback.theme.surface,
      text: parsed.theme?.text || fallback.theme.text,
      mode: validMode,
      borderRadius: validRadius,
    },
    pages: pages.length > 0 ? pages : fallback.pages,
    customHtmlOverlay,
    renderMode,
    recommendedView,
    pocCategory,
    integration:
      typeof parsed.integration === 'string' && parsed.integration.trim()
        ? parsed.integration
        : fallback.integration,
    animationStyle: validAnim,
    featuresSummary:
      Array.isArray(parsed.featuresSummary) && parsed.featuresSummary.length > 0
        ? parsed.featuresSummary.filter((s): s is string => typeof s === 'string')
        : fallback.featuresSummary,
  };
}

function normalizeTr(text: string): string {
  return text
    .toLocaleLowerCase('tr-TR')
    .replace(/ı/g, 'i')
    .replace(/ğ/g, 'g')
    .replace(/ü/g, 'u')
    .replace(/ş/g, 's')
    .replace(/ö/g, 'o')
    .replace(/ç/g, 'c');
}

function injectHtmlOverrideStyle(html: string, cssRule: string): string {
  const marker = '/* pf-override */';
  const styleBlock = `<style data-pf-override="1">${marker}${cssRule}</style>`;
  if (html.includes('</head>')) {
    return html.replace('</head>', `${styleBlock}</head>`);
  }
  return `${styleBlock}${html}`;
}

function injectTopBanner(html: string, message: string, bg: string, fg: string): string {
  const banner = `<div data-pf-banner="1" style="position:sticky;top:0;z-index:9999;background:${bg};color:${fg};padding:8px 14px;font-size:12px;font-weight:600;display:flex;align-items:center;justify-content:space-between;gap:8px;font-family:system-ui,-apple-system,sans-serif;box-shadow:0 1px 0 rgba(0,0,0,0.08)"><span>${message}</span><button onclick="this.parentElement.remove()" style="background:transparent;border:0;color:${fg};opacity:.8;cursor:pointer;font-size:14px;line-height:1">×</button></div>`;
  if (/<body[^>]*>/i.test(html)) {
    return html.replace(/<body([^>]*)>/i, `<body$1>${banner}`);
  }
  return `${banner}${html}`;
}

function replaceCssVar(html: string, varNames: string[], value: string): string {
  let out = html;
  for (const name of varNames) {
    const re = new RegExp(`(--${name}\\s*:\\s*)([^;}\\n]+)`, 'g');
    out = out.replace(re, `$1${value}`);
  }
  return out;
}

function applyThemePreset(theme: ThemeTokens, colors: Partial<ThemeTokens>): ThemeTokens {
  return { ...theme, ...colors };
}

function runSmartDemoSimulation(
  prompt: string,
  currentBlueprint: AppBlueprint,
  _presets: PresetCatalogEntry[],
  isVoice: boolean
): GenerateRevisionResult {
  const next = deepClone(currentBlueprint);
  const raw = prompt.trim();
  const q = normalizeTr(raw);
  const changes: string[] = [];
  const tags: string[] = [];
  let label = 'Revizyon';
  let html = next.customHtmlOverlay;

  // Dark / Light mode (mutates both theme tokens and sandbox HTML :root vars)
  if (
    q.includes('koyu mod') ||
    q.includes('koyu tema') ||
    q.includes('koyu espresso') ||
    q.includes('karanlik') ||
    q.includes('dark mode')
  ) {
    const isCoffee = q.includes('espresso') || next.pocCategory === 'consumer-mobile';
    const bg = isCoffee ? '#140f0d' : '#09090b';
    const surface = isCoffee ? '#1f1714' : '#141417';
    const fg = '#fafafa';
    const muted = '#a1a1aa';
    const border = 'rgba(255,255,255,0.1)';
    next.theme = applyThemePreset(next.theme, {
      mode: 'dark',
      background: bg,
      surface,
      text: fg,
    });
    if (html) {
      html = replaceCssVar(html, ['bg', 'canvas', 'cream'], bg);
      html = replaceCssVar(html, ['surface', 'card', 'card-bg'], surface);
      html = replaceCssVar(html, ['text', 'ink', 'fg'], fg);
      html = replaceCssVar(html, ['muted', 'subtle'], muted);
      html = replaceCssVar(html, ['border', 'line'], border);
      html = injectHtmlOverrideStyle(
        html,
        `html,body{background:${bg}!important;color:${fg}!important;}header,nav,.card,.panel,.sheet,.modal-card{background-color:${surface}!important;color:${fg}!important;border-color:${border}!important;}`
      );
    }
    changes.push(isCoffee ? 'Koyu espresso temaya geçildi.' : 'Koyu tema uygulandı.');
    tags.push('Koyu Tema');
    label = isCoffee ? 'Koyu Espresso' : 'Koyu Tema';
  } else if (
    q.includes('acik mod') ||
    q.includes('aydinlik') ||
    q.includes('beyaz tema') ||
    q.includes('light mode') ||
    q.includes('acik tema')
  ) {
    next.theme = applyThemePreset(next.theme, {
      mode: 'light',
      background: '#f8fafc',
      surface: '#ffffff',
      text: '#09090b',
    });
    if (html) {
      html = replaceCssVar(html, ['bg', 'canvas'], '#f8fafc');
      html = replaceCssVar(html, ['surface', 'card', 'card-bg'], '#ffffff');
      html = replaceCssVar(html, ['text', 'ink', 'fg'], '#09090b');
      html = replaceCssVar(html, ['muted', 'subtle'], '#64748b');
      html = replaceCssVar(html, ['border', 'line'], '#e2e8f0');
      html = injectHtmlOverrideStyle(
        html,
        `html,body{background:#f8fafc!important;color:#09090b!important;}`
      );
    }
    changes.push('Açık moda geçildi.');
    tags.push('Açık Mod');
    label = 'Açık Mod';
  }

  // Corporate Color Swaps
  let chosenAccent: { hex: string; name: string; label: string } | null = null;
  if (q.includes('azercell') || q.includes('mor') || q.includes('purple') || q.includes('violet')) {
    chosenAccent = { hex: '#6b21a8', name: 'Azercell mor', label: 'Mor Tema' };
  } else if (q.includes('lacivert') || q.includes('mavi') || q.includes('navy') || q.includes('sap')) {
    chosenAccent = { hex: '#1d4ed8', name: 'Lacivert', label: 'Lacivert Tema' };
  } else if (q.includes('yesil') || q.includes('zumrut') || q.includes('emerald')) {
    chosenAccent = { hex: '#059669', name: 'Zümrüt yeşil', label: 'Zümrüt Tema' };
  } else if (q.includes('kirmizi') || q.includes('bosch') || q.includes('bordo')) {
    chosenAccent = { hex: '#e20015', name: 'Kırmızı', label: 'Kırmızı Tema' };
  } else if (q.includes('turuncu') || q.includes('karamel') || q.includes('amber')) {
    chosenAccent = { hex: '#c88a4b', name: 'Karamel', label: 'Karamel Tema' };
  }

  if (chosenAccent) {
    next.theme = applyThemePreset(next.theme, {
      primary: chosenAccent.hex,
      accent: chosenAccent.hex,
    });
    if (html) {
      html = replaceCssVar(html, ['primary', 'accent', 'brand', 'sap-blue', 'red'], chosenAccent.hex);
      html = injectHtmlOverrideStyle(
        html,
        `:root{--primary:${chosenAccent.hex}!important;--accent:${chosenAccent.hex}!important;--brand:${chosenAccent.hex}!important;--sap-blue:${chosenAccent.hex}!important;--red:${chosenAccent.hex}!important;}`
      );
      if (q.includes('azercell')) {
        html = html.replace(/Bosch Servis|Bosch \/ BSH/g, 'Azercell Saha');
        next.clientName = 'Azercell';
      }
    }
    changes.push(`${chosenAccent.name} vurgu rengi uygulandı.`);
    tags.push(chosenAccent.label);
    label = chosenAccent.label;
  }

  // Discount mutation for SAP portal
  const discountMatch = raw.match(/%\s*(\d{1,2})/);
  if ((q.includes('iskonto') || q.includes('indirim')) && discountMatch?.[1]) {
    const pct = discountMatch[1];
    if (html) {
      html = html
        .replace(/%\s*12(\s*bayi|\s*iskonto)?/gi, `%${pct}$1`)
        .replace(/0\.12(\s*\*\s*sub)/g, `${(Number(pct) / 100).toFixed(2)}$1`);
      html = injectTopBanner(html, `Bayi İskonto Oranı Güncellendi: %${pct}`, next.theme.primary || '#0070f2', '#ffffff');
    }
    changes.push(`Bayi iskontosu %${pct} yapıldı.`);
    tags.push(`%${pct} İskonto`);
    label = `%${pct} İskonto`;
  }

  // Domain-specific banner / feature injections
  if (q.includes('bloke') && (q.includes('uyari') || q.includes('onay') || q.includes('ekle'))) {
    if (html) {
      html = injectTopBanner(
        html,
        'SAP FI Bloke Onayı: SO-4500089390 · ₺485.000 limit aşımı bekliyor',
        '#b91c1c',
        '#ffffff'
      );
    }
    changes.push('Bloke onay uyarısı eklendi.');
    tags.push('Bloke Uyarı');
    label = 'Bloke Onayı';
  }

  if (q.includes('fotograf') || q.includes('kanit') || q.includes('foto')) {
    if (html) {
      html = injectTopBanner(
        html,
        '📷 Fotoğraf Kanıtı Modülü Aktif — Servis öncesi/sonrası 2 kare zorunlu',
        next.theme.primary || '#111827',
        '#ffffff'
      );
    }
    changes.push('Fotoğraf kanıtı adımı eklendi.');
    tags.push('Fotoğraf');
    label = 'Fotoğraf Kanıtı';
  }

  if (q.includes('kampanya') || q.includes('yaz')) {
    if (html) {
      html = injectTopBanner(
        html,
        '☀ Yaz Kampanyası: Tüm Cold Brew & Chiller ürünlerinde 2. ürün %50',
        '#92400e',
        '#fffbeb'
      );
    }
    changes.push('Yaz kampanyası bandı eklendi.');
    tags.push('Kampanya');
    label = 'Yaz Kampanyası';
  }

  if (q.includes('yeni urun') || q.includes('urun ekle')) {
    if (html) {
      html = injectTopBanner(
        html,
        '✦ Yeni Sezon: Buzlu Karamel Matcha (₺165) menüye eklendi',
        '#065f46',
        '#ecfdf5'
      );
    }
    changes.push('Yeni sezon ürünü eklendi.');
    tags.push('Yeni Ürün');
    label = 'Yeni Ürün';
  }

  // Fallback for blueprint-mode charts if present
  if (!html) {
    let newChartType: ChartSpec['type'] | null = null;
    if (q.includes('sutun') || q.includes('bar')) newChartType = 'bar';
    else if (q.includes('cizgi') || q.includes('line')) newChartType = 'line';
    else if (q.includes('alan') || q.includes('area')) newChartType = 'area';
    if (newChartType) {
      next.pages.forEach((p) => p.charts?.forEach((c) => (c.type = newChartType!)));
      changes.push('Grafik tipi güncellendi.');
      label = 'Grafik Tipi';
    }
  }

  if (html) {
    next.customHtmlOverlay = html;
    next.renderMode = 'sandbox';
  }

  if (changes.length === 0) {
    if (html) {
      const note = raw.length > 52 ? `${raw.slice(0, 52)}…` : raw;
      next.customHtmlOverlay = injectTopBanner(
        html,
        `Demo Revizyon: ${note}`,
        next.theme.primary || '#18181b',
        '#ffffff'
      );
      changes.push('Demo notu işlendi; serbest üretim için Gemini bağlayın.');
      label = 'Not';
    } else {
      changes.push('Demo modda; sınırsız revizyon için Gemini bağlayın.');
    }
  }

  return {
    assistantMessage: changes.slice(0, 2).join(' '),
    transcript: isVoice ? raw : '',
    versionLabel: label,
    changeTags: tags.slice(0, 3),
    blueprint: next,
    usedDemoEngine: true,
  };
}

export async function generateBlueprintRevision(params: {
  prompt: string;
  currentBlueprint: AppBlueprint;
  history: ChatMessage[];
  apiKey: string;
  hasServerKey?: boolean;
  model: string;
  thinkingLevel?: ThinkingLevel;
  thinkingLevelOverride?: ThinkingLevel;
  presets: PresetCatalogEntry[];
  audioBase64?: string;
  audioMimeType?: string;
  images?: ReferenceImage[];
  fromScratch?: boolean;
  onProgress?: (statusText: string) => void;
}): Promise<GenerateRevisionResult> {
  const {
    prompt,
    currentBlueprint,
    history,
    apiKey,
    hasServerKey = false,
    model,
    thinkingLevel = 'MEDIUM',
    thinkingLevelOverride,
    presets,
    audioBase64,
    audioMimeType,
    images,
    fromScratch = false,
    onProgress,
  } = params;
  const effectiveThinkingLevel = thinkingLevelOverride ?? thinkingLevel;

  const isVoice = Boolean(audioBase64);
  const canUseGemini = Boolean(apiKey.trim() || hasServerKey);

  if (!canUseGemini) {
    await new Promise((r) => setTimeout(r, 380));
    const effectivePrompt =
      prompt.trim() || (isVoice ? 'Koyu tema yap' : 'Görünümü iyileştir');
    return runSmartDemoSimulation(effectivePrompt, currentBlueprint, presets, isVoice);
  }

  const mappedHistory = history
    .filter((m) => (m.role === 'user' || m.role === 'assistant') && !m.isError)
    .slice(-6)
    .map((m) => ({
      role: m.role === 'user' ? ('user' as const) : ('model' as const),
      text: (m.transcript || m.content).slice(0, 360),
    }));

  const blueprintForPrompt = fromScratch
    ? {
        appName: currentBlueprint.appName,
        clientName: currentBlueprint.clientName,
        sector: currentBlueprint.sector,
        domainPreview: currentBlueprint.domainPreview,
        recommendedView: currentBlueprint.recommendedView,
        pocCategory: currentBlueprint.pocCategory,
        integration: currentBlueprint.integration,
        theme: currentBlueprint.theme,
      }
    : currentBlueprint;

  const response = await invokeGeminiGenerateBlueprint(
    {
      apiKey: apiKey.trim(),
      model: model || DEFAULT_GEMINI_MODEL,
      thinkingLevel: effectiveThinkingLevel,
      thinkingLevelOverride,
      fromScratch,
      prompt: prompt.trim(),
      currentBlueprintJson: JSON.stringify(blueprintForPrompt),
      history: fromScratch ? [] : mappedHistory,
      audioBase64,
      audioMimeType,
      images: images?.slice(0, 3).map((img) => ({
        mimeType: img.mimeType,
        data: img.base64,
        name: img.name,
      })),
    },
    GEMINI_SYSTEM_PROMPT,
    onProgress
  );

  const nextBlueprint = validateAndMergeBlueprint(response.blueprintJson, currentBlueprint);

  return {
    assistantMessage: response.assistantMessage,
    transcript: response.transcript,
    versionLabel: response.versionLabel,
    changeTags: response.changeTags,
    blueprint: nextBlueprint,
    usedDemoEngine: false,
    usedModel: response.usedModel,
    usedTier: response.usedTier,
    appliedMode: response.appliedMode,
  };
}
