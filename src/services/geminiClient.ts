import type {
  AppBlueprint,
  AppPageSpec,
  ChartSpec,
  ChatMessage,
  KpiMetric,
  ThemeTokens,
} from '../types/studio';
import { DEFAULT_GEMINI_MODEL, invokeGeminiGenerateBlueprint } from './tauriBridge';

export const GEMINI_SYSTEM_PROMPT = `Sen PitchForge Studio'nun kıdemli Ürün Mimarı ve UI/UX uzmanısın.
Görevin: Mevcut AppBlueprint JSON yapısını Türkçe metin veya sesli komuta göre eksiksiz güncellemek ve SADECE geçerli JSON döndürmektir.

DÖNDÜRÜLECEK JSON:
{
  "assistantMessage": "En fazla 15 kelimelik, tek cümlelik, dolgusuz net Türkçe özet.",
  "transcript": "Ses kaydı varsa Türkçe döküm, yoksa boş string",
  "versionLabel": "2-3 kelimelik kısa etiket (ör: 'Lacivert Tema')",
  "changeTags": ["En fazla 3 kısa etiket"],
  "blueprint": { ...TAM GÜNCELLENMİŞ AppBlueprint... }
}

KURALLAR:
1. ASLA markdown fence veya JSON dışı metin ekleme.
2. Mevcut sayfa, grafik, tablo ve KPI'ları kullanıcı sil demediği sürece koru.
3. Renklerde yüksek kontrast sağla (açık mod: koyu yazı/açık yüzey, koyu mod: açık yazı/koyu yüzey).
4. Tüm etiketler ve veriler kısa, doğal, gerçekçi Türkçe olsun. Gereksiz pazarlama/dolgu cümlesi yazma.
5. Geçerli enumlar:
   - theme.mode: "dark" | "light"
   - theme.borderRadius: "md" | "lg" | "xl" | "2xl"
   - animationStyle: "smooth" | "snappy" | "executive"
   - chart.type: "area" | "bar" | "line" | "pie" | "composed"
   - page.icon: "dashboard" | "chart" | "inventory" | "orders" | "customers" | "alerts" | "settings" | "map"
   - kpi.icon: "trending" | "package" | "wallet" | "alert" | "users" | "truck" | "factory" | "check" | "clock" | "activity"
   - kpi.trend: "up" | "down" | "neutral"
   - alert.severity: "critical" | "warning" | "info" | "success"
6. Her grafikte en az 5-6 gerçekçi veri noktası olsun.`;

export interface GenerateRevisionResult {
  assistantMessage: string;
  transcript: string;
  versionLabel: string;
  changeTags: string[];
  blueprint: AppBlueprint;
  usedDemoEngine: boolean;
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
    customHtmlOverlay: parsed.customHtmlOverlay,
    renderMode: parsed.renderMode === 'sandbox' ? 'sandbox' : 'blueprint',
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

function applyThemePreset(theme: ThemeTokens, colors: Partial<ThemeTokens>): ThemeTokens {
  return { ...theme, ...colors };
}

function runSmartDemoSimulation(
  prompt: string,
  currentBlueprint: AppBlueprint,
  presets: PresetCatalogEntry[],
  isVoice: boolean
): GenerateRevisionResult {
  const next = deepClone(currentBlueprint);
  const raw = prompt.trim();
  const q = normalizeTr(raw);
  const changes: string[] = [];
  const tags: string[] = [];
  let label = 'Revizyon';

  if (q.includes('duzelt') && q.includes('hata')) {
    next.renderMode = 'blueprint';
    next.customHtmlOverlay = undefined;
    changes.push('Önizleme hatası giderildi.');
    tags.push('Onarım');
    label = 'Onarım';
  }

  if ((q.includes('klinik') || q.includes('saglik') || q.includes('hastane')) && !q.includes('ekle')) {
    const clinic = presets.find(
      (p) =>
        normalizeTr(p.sector + ' ' + p.title + ' ' + p.id).includes('klinik') ||
        normalizeTr(p.id).includes('mednova')
    );
    if (clinic) {
      const switched = deepClone(clinic.blueprint);
      return {
        assistantMessage: `${switched.clientName} şablonuna geçildi.`,
        transcript: isVoice ? raw : '',
        versionLabel: 'Sağlık Şablonu',
        changeTags: ['Sağlık'],
        blueprint: switched,
        usedDemoEngine: true,
      };
    }
  }
  if ((q.includes('lojistik') || q.includes('filo') || q.includes('kargo')) && !q.includes('ekle')) {
    const logistics = presets.find(
      (p) =>
        normalizeTr(p.sector + ' ' + p.title + ' ' + p.id).includes('lojistik') ||
        normalizeTr(p.id).includes('velo')
    );
    if (logistics) {
      const switched = deepClone(logistics.blueprint);
      return {
        assistantMessage: `${switched.clientName} şablonuna geçildi.`,
        transcript: isVoice ? raw : '',
        versionLabel: 'Lojistik Şablonu',
        changeTags: ['Lojistik'],
        blueprint: switched,
        usedDemoEngine: true,
      };
    }
  }

  if (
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
    changes.push('Açık moda geçildi.');
    tags.push('Açık Mod');
    label = 'Açık Mod';
  } else if (
    q.includes('koyu mod') ||
    q.includes('koyu tema') ||
    q.includes('karanlik') ||
    q.includes('dark mode') ||
    q.includes('gece modu')
  ) {
    next.theme = applyThemePreset(next.theme, {
      mode: 'dark',
      background: '#09090b',
      surface: '#111113',
      text: '#fafafa',
    });
    changes.push('Koyu moda geçildi.');
    tags.push('Koyu Mod');
    label = 'Koyu Mod';
  }

  if (q.includes('lacivert') || q.includes('kurumsal mavi') || q.includes('navy')) {
    const isLight = next.theme.mode === 'light';
    next.theme = applyThemePreset(next.theme, {
      primary: '#2563eb',
      secondary: '#0284c7',
      accent: '#38bdf8',
      background: isLight ? '#f8fafc' : '#080e1d',
      surface: isLight ? '#ffffff' : '#0f172a',
    });
    changes.push('Lacivert tema uygulandı.');
    tags.push('Lacivert');
    label = 'Lacivert Tema';
  } else if (q.includes('zumrut') || q.includes('yesil') || q.includes('emerald')) {
    next.theme = applyThemePreset(next.theme, {
      primary: '#10b981',
      secondary: '#0d9488',
      accent: '#34d399',
    });
    changes.push('Zümrüt tema uygulandı.');
    tags.push('Zümrüt');
    label = 'Zümrüt Tema';
  } else if (q.includes('turuncu') || q.includes('enerji') || q.includes('amber')) {
    next.theme = applyThemePreset(next.theme, {
      primary: '#f97316',
      secondary: '#f59e0b',
      accent: '#fb923c',
    });
    changes.push('Turuncu tema uygulandı.');
    tags.push('Turuncu');
    label = 'Turuncu Tema';
  } else if (q.includes('kirmizi') || q.includes('bordo') || q.includes('crimson')) {
    next.theme = applyThemePreset(next.theme, {
      primary: '#e11d48',
      secondary: '#f43f5e',
      accent: '#fb7185',
    });
    changes.push('Bordo tema uygulandı.');
    tags.push('Bordo');
    label = 'Bordo Tema';
  } else if (q.includes('mor') || q.includes('indigo') || q.includes('violet')) {
    next.theme = applyThemePreset(next.theme, {
      primary: '#7c3aed',
      secondary: '#6366f1',
      accent: '#a78bfa',
    });
    changes.push('Mor tema uygulandı.');
    tags.push('Mor');
    label = 'Mor Tema';
  } else if (q.includes('altin') || q.includes('gold') || q.includes('luks')) {
    next.theme = applyThemePreset(next.theme, {
      primary: '#d97706',
      secondary: '#eab308',
      accent: '#facc15',
    });
    changes.push('Altın vurgu uygulandı.');
    tags.push('Altın');
    label = 'Altın Tema';
  }

  if (tags.length > 0 && next.pages.length > 0) {
    next.pages.forEach((page) => {
      page.charts?.forEach((chart) => {
        chart.series = chart.series.map((s, idx) => ({
          ...s,
          color: idx === 0 ? next.theme.primary : idx === 1 ? next.theme.secondary : next.theme.accent,
        }));
      });
    });
  }

  let newChartType: ChartSpec['type'] | null = null;
  if (q.includes('sutun') || q.includes('bar')) newChartType = 'bar';
  else if (q.includes('cizgi') || q.includes('line')) newChartType = 'line';
  else if (q.includes('alan') || q.includes('area')) newChartType = 'area';
  else if (q.includes('pasta') || q.includes('pie') || q.includes('donut')) newChartType = 'pie';

  if (newChartType && !(newChartType === 'pie' && q.includes('ekle'))) {
    const labelMap: Record<ChartSpec['type'], string> = {
      bar: 'Sütun grafik',
      line: 'Çizgi grafik',
      area: 'Alan grafik',
      pie: 'Pasta grafik',
      composed: 'Karma grafik',
    };
    next.pages.forEach((page) => {
      page.charts?.forEach((chart, idx) => {
        if (newChartType === 'pie' && idx > 0) {
          chart.type = 'pie';
        } else if (newChartType !== 'pie') {
          chart.type = newChartType!;
        }
      });
    });
    if (newChartType === 'pie' && next.pages[0]?.charts?.[0]) {
      next.pages[0].charts[0].type = 'pie';
    }
    changes.push(`Grafikler ${labelMap[newChartType].toLocaleLowerCase('tr-TR')} yapıldı.`);
    tags.push(labelMap[newChartType]);
    if (label === 'Revizyon') label = labelMap[newChartType];
  }

  if (q.includes('pasta') && q.includes('ekle')) {
    const targetPage = next.pages[0];
    if (targetPage) {
      targetPage.charts = targetPage.charts ?? [];
      if (!targetPage.charts.some((c) => c.id === 'pie-dagilim-demo')) {
        targetPage.charts.push({
          id: 'pie-dagilim-demo',
          title: 'Bölgesel Dağılım',
          subtitle: 'Son çeyrek',
          type: 'pie',
          xKey: 'region',
          series: [{ key: 'value', label: 'Pay (%)', color: next.theme.primary }],
          data: [
            { region: 'Marmara', value: 42 },
            { region: 'İç Anadolu', value: 24 },
            { region: 'Ege', value: 18 },
            { region: 'Akdeniz', value: 16 },
          ],
          colSpan: 1,
        });
      }
      changes.push('Pasta grafik eklendi.');
      tags.push('Pasta Grafik');
      label = 'Pasta Grafik';
    }
  }

  if (q.includes('vade') || q.includes('odeme') || q.includes('cek') || q.includes('senet') || q.includes('tahsilat')) {
    const hasPage = next.pages.some((p) => p.id === 'vade-takibi' || p.id === 'receivables');
    if (!hasPage) {
      const vadePage: AppPageSpec = {
        id: 'vade-takibi',
        title: 'Vade & Tahsilat',
        navLabel: 'Vade',
        icon: 'alerts',
        kpis: [
          {
            id: 'kpi-vade-yaklasan',
            label: 'Bu Hafta Vade',
            value: '₺1,84M',
            delta: '7 evrak',
            trend: 'neutral',
            icon: 'clock',
            sparkline: [90, 110, 140, 130, 165, 184],
          },
          {
            id: 'kpi-geciken',
            label: 'Geciken Alacak',
            value: '₺420K',
            delta: '-18%',
            trend: 'down',
            icon: 'alert',
            sparkline: [68, 62, 55, 49, 44, 42],
          },
          {
            id: 'kpi-tahsil-orani',
            label: 'Tahsilat Oranı',
            value: '%93,4',
            delta: '+4,2%',
            trend: 'up',
            icon: 'check',
            sparkline: [84, 86, 88, 90, 91, 93],
          },
          {
            id: 'kpi-acik-risk',
            label: 'Açık Hesap',
            value: '₺4,92M',
            delta: 'Limit içi',
            trend: 'up',
            icon: 'wallet',
            sparkline: [42, 45, 44, 47, 48, 49],
          },
        ],
        charts: [
          {
            id: 'chart-vade-takvim',
            title: 'Haftalık Tahsilat (Bin ₺)',
            type: 'bar',
            xKey: 'hafta',
            series: [
              { key: 'planlanan', label: 'Planlanan', color: next.theme.primary },
              { key: 'tahsil', label: 'Tahsil', color: next.theme.secondary },
            ],
            data: [
              { hafta: '1. Hf', planlanan: 1450, tahsil: 1380 },
              { hafta: '2. Hf', planlanan: 1840, tahsil: 1620 },
              { hafta: '3. Hf', planlanan: 1290, tahsil: 1180 },
              { hafta: '4. Hf', planlanan: 2100, tahsil: 1590 },
              { hafta: '5. Hf', planlanan: 1680, tahsil: 940 },
            ],
            colSpan: 2,
          },
        ],
        table: {
          id: 'tbl-vadeler',
          title: 'Vade Listesi',
          searchable: true,
          columns: [
            { key: 'musteri', label: 'Cari' },
            { key: 'belge', label: 'Belge' },
            { key: 'vade', label: 'Vade', align: 'center' },
            { key: 'tutar', label: 'Tutar', align: 'right' },
            { key: 'durum', label: 'Durum', align: 'center', isBadge: true },
          ],
          rows: [
            { musteri: 'Yıldız Altyapı', belge: 'Çek #4412', vade: '28 Ara', tutar: '₺640.000', durum: 'Beklemede' },
            { musteri: 'Ege Sulama A.Ş.', belge: 'Açık Hesap', vade: '20 Ara', tutar: '₺245.500', durum: 'Gecikti' },
            { musteri: 'Marmara İnşaat', belge: 'DBS', vade: '02 Oca', tutar: '₺510.000', durum: 'Planlandı' },
            { musteri: 'Başkent Müh.', belge: 'Senet #098', vade: '18 Ara', tutar: '₺175.000', durum: 'Gecikti' },
          ],
        },
      };
      next.pages.push(vadePage);
    }
    changes.push('Vade takibi sayfası hazır.');
    tags.push('Vade');
    label = 'Vade Takibi';
  }

  if ((q.includes('musteri') || q.includes('siparis') || q.includes('bayi')) && q.includes('ekle')) {
    const newId = q.includes('siparis') ? 'siparis-yonetimi' : 'musteri-portfoy';
    if (!next.pages.some((p) => p.id === newId)) {
      const isOrder = newId === 'siparis-yonetimi';
      next.pages.push({
        id: newId,
        title: isOrder ? 'Siparişler' : 'Müşteriler',
        navLabel: isOrder ? 'Sipariş' : 'Müşteri',
        icon: isOrder ? 'orders' : 'customers',
        kpis: [
          {
            id: `kpi-${newId}-1`,
            label: isOrder ? 'Aktif Sipariş' : 'Aktif Müşteri',
            value: isOrder ? '128' : '342',
            delta: '+14%',
            trend: 'up',
            icon: isOrder ? 'package' : 'users',
            sparkline: [90, 96, 102, 114, 121, 128],
          },
          {
            id: `kpi-${newId}-2`,
            label: isOrder ? 'Sevkiyat' : 'VIP Bayi',
            value: isOrder ? '34' : '48',
            delta: 'Aktif',
            trend: 'up',
            icon: isOrder ? 'truck' : 'trending',
            sparkline: [22, 26, 25, 30, 31, 34],
          },
        ],
        table: {
          id: `tbl-${newId}`,
          title: isOrder ? 'Son Siparişler' : 'Bayi Portföyü',
          searchable: true,
          columns: [
            { key: 'ad', label: isOrder ? 'Sipariş No' : 'Firma' },
            { key: 'bolge', label: 'Bölge' },
            { key: 'tutar', label: 'Tutar', align: 'right' },
            { key: 'durum', label: 'Durum', align: 'center', isBadge: true },
          ],
          rows: [
            { ad: isOrder ? 'SIP-8841' : 'Özdemir Yapı', bolge: 'İstanbul', tutar: '₺480K', durum: 'Onaylandı' },
            { ad: isOrder ? 'SIP-8842' : 'Kuzey Altyapı', bolge: 'Ankara', tutar: '₺315K', durum: 'Hazırlanıyor' },
            { ad: isOrder ? 'SIP-8843' : 'Akdeniz Teknik', bolge: 'Antalya', tutar: '₺725K', durum: 'Sevk Edildi' },
          ],
        },
      });
    }
    changes.push(q.includes('siparis') ? 'Sipariş sayfası eklendi.' : 'Müşteri sayfası eklendi.');
    label = q.includes('siparis') ? 'Sipariş Modülü' : 'Müşteri Modülü';
  }

  if (q.includes('hizli animasyon') || q.includes('snappy') || q.includes('dinamik')) {
    next.animationStyle = 'snappy';
    changes.push('Hızlı animasyon açıldı.');
    label = 'Snappy Mod';
  } else if (q.includes('yumusak') || q.includes('smooth')) {
    next.animationStyle = 'smooth';
    changes.push('Akıcı animasyon açıldı.');
  } else if (q.includes('kurumsal animasyon') || q.includes('executive')) {
    next.animationStyle = 'executive';
    changes.push('Executive animasyon açıldı.');
  }

  if (q.includes('keskin kose') || q.includes('daha duz')) {
    next.theme.borderRadius = 'md';
    changes.push('Keskin köşe uygulandı.');
  } else if (q.includes('yuvarlak') || q.includes('oval')) {
    next.theme.borderRadius = '2xl';
    changes.push('Oval köşe uygulandı.');
  }

  const titleMatch = raw.match(
    /(?:başlığı|basligi|uygulama adını|uygulama adini|adını|adini)\s+["'“]?([^"'”]+?)["'”]?\s+(?:yap|olsun|olarak güncelle)/i
  );
  if (titleMatch?.[1]) {
    const newTitle = titleMatch[1].trim();
    if (q.includes('musteri')) {
      next.clientName = newTitle;
      changes.push(`Müşteri adı "${newTitle}" yapıldı.`);
    } else {
      next.appName = newTitle;
      changes.push(`Başlık "${newTitle}" yapıldı.`);
    }
    label = 'Başlık';
  }

  if (q.includes('kpi') && q.includes('ekle') && next.pages[0]) {
    next.pages[0].kpis = next.pages[0].kpis ?? [];
    const kpiCount = next.pages[0].kpis.length;
    const newKpi: KpiMetric = {
      id: `kpi-custom-${kpiCount + 1}`,
      label: 'Yıllık Tasarruf',
      value: '₺2,15M',
      delta: '+22%',
      trend: 'up',
      icon: 'trending',
      sparkline: [32, 41, 48, 56, 68, 79],
    };
    next.pages[0].kpis.push(newKpi);
    changes.push('KPI kartı eklendi.');
    label = 'Yeni KPI';
  }

  if (changes.length === 0) {
    const shortSnippet = raw.length > 36 ? `${raw.slice(0, 36)}…` : raw;
    next.tagline = shortSnippet;
    changes.push('Demo notu işlendi; serbest AI için Gemini bağlayın.');
    tags.push('Demo');
    label = 'Not';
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
  presets: PresetCatalogEntry[];
  audioBase64?: string;
  audioMimeType?: string;
}): Promise<GenerateRevisionResult> {
  const {
    prompt,
    currentBlueprint,
    history,
    apiKey,
    hasServerKey = false,
    model,
    presets,
    audioBase64,
    audioMimeType,
  } = params;

  const isVoice = Boolean(audioBase64);
  const canUseGemini = Boolean(apiKey.trim() || hasServerKey);

  if (!canUseGemini) {
    await new Promise((r) => setTimeout(r, 420));
    const effectivePrompt =
      prompt.trim() || (isVoice ? 'Lacivert tema yap ve vade takibi ekle' : 'Genel görünümü iyileştir');
    return runSmartDemoSimulation(effectivePrompt, currentBlueprint, presets, isVoice);
  }

  const mappedHistory = history
    .filter((m) => m.role === 'user' || m.role === 'assistant')
    .slice(-10)
    .map((m) => ({
      role: m.role === 'user' ? ('user' as const) : ('model' as const),
      text: m.transcript || m.content,
    }));

  const response = await invokeGeminiGenerateBlueprint(
    {
      apiKey: apiKey.trim(),
      model: model || DEFAULT_GEMINI_MODEL,
      prompt: prompt.trim(),
      currentBlueprintJson: JSON.stringify(currentBlueprint),
      history: mappedHistory,
      audioBase64,
      audioMimeType,
    },
    GEMINI_SYSTEM_PROMPT
  );

  const nextBlueprint = validateAndMergeBlueprint(response.blueprintJson, currentBlueprint);

  return {
    assistantMessage: response.assistantMessage,
    transcript: response.transcript,
    versionLabel: response.versionLabel,
    changeTags: response.changeTags,
    blueprint: nextBlueprint,
    usedDemoEngine: false,
  };
}
