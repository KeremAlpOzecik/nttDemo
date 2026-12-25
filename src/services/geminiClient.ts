import type {
  AppBlueprint,
  AppPageSpec,
  ChartSpec,
  ChatMessage,
  KpiMetric,
  ThemeTokens,
} from '../types/studio';
import { invokeGeminiGenerateBlueprint } from './tauriBridge';

export const GEMINI_SYSTEM_PROMPT = `Sen PitchForge Studio'nun kıdemli Ürün Mimarı ve Satış Prototip Uzmanısın.
Canlı müşteri toplantısında satış ekibi sana Türkçe metin veya sesli revizyon komutları verir.
Görevin: Mevcut AppBlueprint JSON yapısını kullanıcının isteğine göre eksiksiz, tutarlı ve görsel olarak etkileyici şekilde güncellemek ve SADECE geçerli JSON döndürmektir.

DÖNDÜRÜLECEK JSON ŞEMASI:
{
  "assistantMessage": "Müşteriye veya satışçıya kısa, net, profesyonel Türkçe özet (1-2 cümle)",
  "transcript": "Ses kaydı varsa kullanıcının söylediklerinin Türkçe metni, yoksa boş string",
  "versionLabel": "2-4 kelimelik kısa sürüm etiketi (ör: 'Lacivert Tema')",
  "changeTags": ["En fazla 4 kısa etiket"],
  "blueprint": { ...TAM GÜNCELLENMİŞ AppBlueprint nesnesi... }
}

KURALLAR:
1. ASLA markdown fence veya JSON dışı açıklama ekleme.
2. mevcut blueprint'teki tüm sayfa, grafik, tablo ve KPI'ları kullanıcı sil demediği sürece koru ve sadece istenenleri güncelle/ekle.
3. Renk paleti değişikliklerinde contrast oranını yüksek tut (açık modda koyu yazı & açık yüzey, koyu modda açık yazı & koyu yüzey).
4. Tüm metinler, başlıklar, grafik etiketleri ve tablo verileri doğal ve gerçekçi Türkçe olmalıdır.
5. Geçerli enum değerleri:
   - theme.mode: "dark" | "light"
   - theme.borderRadius: "md" | "lg" | "xl" | "2xl"
   - animationStyle: "smooth" | "snappy" | "executive"
   - chart.type: "area" | "bar" | "line" | "pie" | "composed"
   - page.icon: "dashboard" | "chart" | "inventory" | "orders" | "customers" | "alerts" | "settings" | "map"
   - kpi.icon: "trending" | "package" | "wallet" | "alert" | "users" | "truck" | "factory" | "check" | "clock" | "activity"
   - kpi.trend: "up" | "down" | "neutral"
   - alert.severity: "critical" | "warning" | "info" | "success"
6. Eğer bir sayfa eklemen istenirse gerçekçi KPI, grafik, tablo ve hızlı aksiyonlarla zenginleştir.
7. Asla boş veya yarım data dizileri bırakma; her grafik en az 5-6 veri noktasına sahip olsun.`;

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

  const validMode = parsed.theme?.mode === 'light' || parsed.theme?.mode === 'dark'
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
    appName: typeof parsed.appName === 'string' && parsed.appName.trim() ? parsed.appName : fallback.appName,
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
    featuresSummary: Array.isArray(parsed.featuresSummary) && parsed.featuresSummary.length > 0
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
  let label = 'Akıllı Revizyon';

  // 1) Self-healing request
  if (q.includes('duzelt') && q.includes('hata')) {
    next.renderMode = 'blueprint';
    next.customHtmlOverlay = undefined;
    changes.push('Önizleme motorundaki olası çakışma temizlendi ve kararlı blueprint moduna dönüldü.');
    tags.push('Otomatik Onarım');
    label = 'Hata Onarımı';
  }

  // 2) Sector template switching
  if ((q.includes('klinik') || q.includes('saglik') || q.includes('hastane')) && !q.includes('ekle')) {
    const clinic = presets.find((p) => normalizeTr(p.sector + ' ' + p.title + ' ' + p.id).includes('klinik') || normalizeTr(p.id).includes('mednova'));
    if (clinic) {
      const switched = deepClone(clinic.blueprint);
      return {
        assistantMessage: `Proje şablonu **${switched.clientName}** (${switched.sector}) prototipine geçirildi. Tüm KPI, randevu ve analiz ekranları güncellendi.`,
        transcript: isVoice ? raw : '',
        versionLabel: 'Sağlık Şablonu',
        changeTags: ['Sektör Değişimi', 'Klinik KPI', 'Yeni Veri Seti'],
        blueprint: switched,
        usedDemoEngine: true,
      };
    }
  }
  if ((q.includes('lojistik') || q.includes('filo') || q.includes('kargo')) && !q.includes('ekle')) {
    const logistics = presets.find((p) => normalizeTr(p.sector + ' ' + p.title + ' ' + p.id).includes('lojistik') || normalizeTr(p.id).includes('velo'));
    if (logistics) {
      const switched = deepClone(logistics.blueprint);
      return {
        assistantMessage: `Proje şablonu **${switched.clientName}** (${switched.sector}) operasyon paneline geçirildi. Araç takip ve teslimat verileri canlıya alındı.`,
        transcript: isVoice ? raw : '',
        versionLabel: 'Lojistik Şablonu',
        changeTags: ['Sektör Değişimi', 'Filo Takibi', 'Yeni Veri Seti'],
        blueprint: switched,
        usedDemoEngine: true,
      };
    }
  }

  // 3) Mode switching (light / dark)
  if (q.includes('acik mod') || q.includes('aydinlik') || q.includes('beyaz tema') || q.includes('light mode') || q.includes('acik tema')) {
    next.theme = applyThemePreset(next.theme, {
      mode: 'light',
      background: '#f4f7fb',
      surface: '#ffffff',
      text: '#0f172a',
    });
    changes.push('Açık (aydınlık) kurumsal arayüz moduna geçildi ve kontrast dengelendi.');
    tags.push('Açık Mod');
    label = 'Açık Tema';
  } else if (q.includes('koyu mod') || q.includes('koyu tema') || q.includes('karanlik') || q.includes('dark mode') || q.includes('gece modu')) {
    next.theme = applyThemePreset(next.theme, {
      mode: 'dark',
      background: '#060a13',
      surface: '#0f172a',
      text: '#f1f5f9',
    });
    changes.push('Koyu yönetici moduna (Executive Dark) geçildi.');
    tags.push('Koyu Mod');
    label = 'Koyu Tema';
  }

  // 4) Color palettes
  if (q.includes('lacivert') || q.includes('kurumsal mavi') || q.includes('navy')) {
    const isLight = next.theme.mode === 'light';
    next.theme = applyThemePreset(next.theme, {
      primary: '#1d4ed8',
      secondary: '#0ea5e9',
      accent: '#38bdf8',
      background: isLight ? '#f1f5f9' : '#060d1f',
      surface: isLight ? '#ffffff' : '#0c1936',
    });
    changes.push('Lacivert kurumsal renk paleti (Deep Navy & Sky) uygulandı.');
    tags.push('Lacivert Tema');
    label = 'Lacivert Tema';
  } else if (q.includes('zumrut') || q.includes('yesil') || q.includes('emerald')) {
    next.theme = applyThemePreset(next.theme, {
      primary: '#10b981',
      secondary: '#14b8a6',
      accent: '#34d399',
    });
    changes.push('Zümrüt yeşili finans & büyüme paleti aktif edildi.');
    tags.push('Zümrüt Tema');
    label = 'Zümrüt Tema';
  } else if (q.includes('turuncu') || q.includes('enerji') || q.includes('amber')) {
    next.theme = applyThemePreset(next.theme, {
      primary: '#f97316',
      secondary: '#f59e0b',
      accent: '#fb923c',
    });
    changes.push('Sıcak turuncu / amber vurgu renkleri uygulandı.');
    tags.push('Turuncu Tema');
    label = 'Turuncu Tema';
  } else if (q.includes('kirmizi') || q.includes('bordo') || q.includes('crimson')) {
    next.theme = applyThemePreset(next.theme, {
      primary: '#e11d48',
      secondary: '#f43f5e',
      accent: '#fb7185',
    });
    changes.push('Güçlü bordo / kırmızı kurumsal vurgu paleti uygulandı.');
    tags.push('Bordo Tema');
    label = 'Bordo Tema';
  } else if (q.includes('mor') || q.includes('indigo') || q.includes('violet')) {
    next.theme = applyThemePreset(next.theme, {
      primary: '#7c3aed',
      secondary: '#6366f1',
      accent: '#a78bfa',
    });
    changes.push('Modern mor / indigo teknoloji paleti uygulandı.');
    tags.push('Mor Tema');
    label = 'Mor Tema';
  } else if (q.includes('altin') || q.includes('gold') || q.includes('luks')) {
    next.theme = applyThemePreset(next.theme, {
      primary: '#d97706',
      secondary: '#eab308',
      accent: '#facc15',
    });
    changes.push('Altın / premium yönetici vurgu tonları uygulandı.');
    tags.push('Altın Vurgu');
    label = 'Premium Tema';
  }

  // Update chart series colors to harmonize when theme changed
  if (tags.some((t) => t.includes('Tema') || t.includes('Vurgu'))) {
    next.pages.forEach((page) => {
      page.charts?.forEach((chart) => {
        chart.series = chart.series.map((s, idx) => ({
          ...s,
          color: idx === 0 ? next.theme.primary : idx === 1 ? next.theme.secondary : next.theme.accent,
        }));
      });
    });
  }

  // 5) Chart type mutations
  let newChartType: ChartSpec['type'] | null = null;
  if (q.includes('sutun') || q.includes('bar')) newChartType = 'bar';
  else if (q.includes('cizgi') || q.includes('line')) newChartType = 'line';
  else if (q.includes('alan') || q.includes('area')) newChartType = 'area';
  else if (q.includes('pasta') || q.includes('pie') || q.includes('donut')) newChartType = 'pie';

  if (newChartType && !(newChartType === 'pie' && q.includes('ekle'))) {
    const labelMap: Record<ChartSpec['type'], string> = {
      bar: 'Sütun Grafik',
      line: 'Çizgi Grafik',
      area: 'Alan Grafik',
      pie: 'Pasta Grafik',
      composed: 'Karma Grafik',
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
    changes.push(`Ana görselleştirmeler **${labelMap[newChartType]}** görünümüne dönüştürüldü.`);
    tags.push(labelMap[newChartType]);
    if (label === 'Akıllı Revizyon') label = labelMap[newChartType];
  }

  // Add pie chart explicitly
  if (q.includes('pasta') && q.includes('ekle')) {
    const targetPage = next.pages[0];
    if (targetPage) {
      targetPage.charts = targetPage.charts ?? [];
      const exists = targetPage.charts.some((c) => c.id === 'pie-dagilim-demo');
      if (!exists) {
        targetPage.charts.push({
          id: 'pie-dagilim-demo',
          title: 'Bölgesel Ciro Dağılımı',
          subtitle: 'Son çeyrek aktif satış payları',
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
      changes.push('Genel bakış ekranına **Bölgesel Ciro Dağılımı** pasta grafiği eklendi.');
      tags.push('Pasta Grafik Eklendi');
      label = 'Pasta Grafik';
    }
  }

  // 6) Add "Vade Takibi" / Ödeme / Çek-Senet page
  if (q.includes('vade') || q.includes('odeme') || q.includes('cek') || q.includes('senet') || q.includes('tahsilat')) {
    const hasPage = next.pages.some((p) => p.id === 'vade-takibi');
    if (!hasPage) {
      const vadePage: AppPageSpec = {
        id: 'vade-takibi',
        title: 'Vade & Tahsilat Takibi',
        navLabel: 'Vade Takibi',
        icon: 'alerts',
        kpis: [
          {
            id: 'kpi-vade-yaklasan',
            label: 'Bu Hafta Vadesi Dolan',
            value: '₺1.840.000',
            numericValue: 1840000,
            delta: '7 çek / senet',
            trend: 'neutral',
            icon: 'clock',
            sparkline: [90, 110, 140, 130, 165, 184],
          },
          {
            id: 'kpi-geciken',
            label: 'Geciken Tahsilat',
            value: '₺420.500',
            numericValue: 420500,
            delta: '-%18 geçen aya göre',
            trend: 'down',
            icon: 'alert',
            sparkline: [68, 62, 55, 49, 44, 42],
          },
          {
            id: 'kpi-tahsil-orani',
            label: 'Zamanında Tahsilat Oranı',
            value: '%93,4',
            numericValue: 93.4,
            delta: '+%4,2 artış',
            trend: 'up',
            icon: 'check',
            sparkline: [84, 86, 88, 90, 91, 93],
          },
          {
            id: 'kpi-acik-risk',
            label: 'Toplam Açık Hesap Riski',
            value: '₺4.920.000',
            numericValue: 4920000,
            delta: 'Limit dahilinde',
            trend: 'up',
            icon: 'wallet',
            sparkline: [42, 45, 44, 47, 48, 49],
          },
        ],
        charts: [
          {
            id: 'chart-vade-takvim',
            title: 'Haftalık Tahsilat Projeksiyonu',
            subtitle: 'Planlanan vs gerçekleşen ödemeler (Bin ₺)',
            type: 'bar',
            xKey: 'hafta',
            series: [
              { key: 'planlanan', label: 'Planlanan', color: next.theme.primary },
              { key: 'tahsil', label: 'Tahsil Edilen', color: next.theme.secondary },
            ],
            data: [
              { hafta: '1. Hafta', planlanan: 1450, tahsil: 1380 },
              { hafta: '2. Hafta', planlanan: 1840, tahsil: 1620 },
              { hafta: '3. Hafta', planlanan: 1290, tahsil: 1180 },
              { hafta: '4. Hafta', planlanan: 2100, tahsil: 1590 },
              { hafta: '5. Hafta', planlanan: 1680, tahsil: 940 },
            ],
            colSpan: 2,
          },
        ],
        table: {
          id: 'tbl-vadeler',
          title: 'Yaklaşan & Geciken Vadeler',
          subtitle: 'Müşteri bazlı ödeme ve belge durumu',
          searchable: true,
          columns: [
            { key: 'musteri', label: 'Cari / Bayi' },
            { key: 'belge', label: 'Belge Tipi' },
            { key: 'vade', label: 'Vade Tarihi', align: 'center' },
            { key: 'tutar', label: 'Tutar', align: 'right' },
            { key: 'durum', label: 'Durum', align: 'center', isBadge: true },
          ],
          rows: [
            { musteri: 'Yıldız Altyapı Ltd.', belge: 'Müşteri Çeki #4412', vade: '28 Ara 2026', tutar: '₺640.000', durum: 'Yaklaşıyor' },
            { musteri: 'Ege Sulama A.Ş.', belge: 'Açık Hesap', vade: '20 Ara 2026', tutar: '₺245.500', durum: 'Gecikmede' },
            { musteri: 'Marmara İnşaat', belge: 'DBS Havale', vade: '02 Oca 2027', tutar: '₺510.000', durum: 'Planlandı' },
            { musteri: 'Başkent Mühendislik', belge: 'Senet #098', vade: '18 Ara 2026', tutar: '₺175.000', durum: 'Gecikmede' },
            { musteri: 'Karadeniz Enerji', belge: 'Havale / EFT', vade: '29 Ara 2026', tutar: '₺690.000', durum: 'Tahsil Edildi' },
          ],
        },
        alerts: [
          {
            id: 'al-vade-1',
            severity: 'critical',
            title: 'Ege Sulama A.Ş. — 5 Gün Gecikme',
            description: '₺245.500 tutarındaki fatura için otomatik WhatsApp/e-posta hatırlatması hazır.',
            timestamp: '10 dk önce',
          },
          {
            id: 'al-vade-2',
            severity: 'warning',
            title: '3 Gün İçinde ₺1,15M Çek Vadesi',
            description: 'Banka takasına gönderilecek 4 adet evrak onay bekliyor.',
            timestamp: '1 saat önce',
          },
        ],
        quickAction: {
          id: 'qa-hatirlatma',
          label: 'Otomatik Tahsilat Hatırlatması',
          description: 'Seçilen müşteriye SMS veya e-posta ödeme linki gönderin.',
          buttonText: 'Hatırlatma Gönder',
          fields: [
            { name: 'musteri', label: 'Cari Adı', type: 'text', placeholder: 'Örn: Ege Sulama A.Ş.' },
            { name: 'kanal', label: 'Gönderim Kanalı', type: 'select', options: ['E-posta + PDF', 'SMS Hatırlatma', 'WhatsApp Kurumsal'] },
          ],
        },
      };
      next.pages.push(vadePage);
      if (!next.featuresSummary.includes('Vade & Tahsilat Takibi')) {
        next.featuresSummary.push('Vade & Tahsilat Takibi');
      }
    }
    changes.push('Navigasyona **Vade & Tahsilat Takibi** modülü (4 KPI, projeksiyon grafiği, cari tablo ve otomatik hatırlatma) eklendi.');
    tags.push('Vade Takibi Modülü');
    label = 'Vade Takibi';
  }

  // 7) Add Customer / Order / Dealer page
  if ((q.includes('musteri') || q.includes('siparis') || q.includes('bayi')) && q.includes('ekle')) {
    const newId = q.includes('siparis') ? 'siparis-yonetimi' : 'musteri-portfoy';
    if (!next.pages.some((p) => p.id === newId)) {
      const isOrder = newId === 'siparis-yonetimi';
      next.pages.push({
        id: newId,
        title: isOrder ? 'Sipariş & Sevkiyat Yönetimi' : 'Müşteri & Bayi Portföyü',
        navLabel: isOrder ? 'Siparişler' : 'Müşteriler',
        icon: isOrder ? 'orders' : 'customers',
        kpis: [
          {
            id: `kpi-${newId}-1`,
            label: isOrder ? 'Aktif Sipariş' : 'Aktif Müşteri',
            value: isOrder ? '128' : '342',
            delta: '+%14 bu ay',
            trend: 'up',
            icon: isOrder ? 'package' : 'users',
            sparkline: [90, 96, 102, 114, 121, 128],
          },
          {
            id: `kpi-${newId}-2`,
            label: isOrder ? 'Hazırlanan Sevkiyat' : 'VIP Segment',
            value: isOrder ? '34' : '48',
            delta: 'Zamanında',
            trend: 'up',
            icon: isOrder ? 'truck' : 'trending',
            sparkline: [22, 26, 25, 30, 31, 34],
          },
        ],
        table: {
          id: `tbl-${newId}`,
          title: isOrder ? 'Son Alınan Siparişler' : 'En Yüksek Hacimli Bayiler',
          searchable: true,
          columns: [
            { key: 'ad', label: isOrder ? 'Sipariş No' : 'Firma Adı' },
            { key: 'bolge', label: 'Bölge' },
            { key: 'tutar', label: 'Tutar', align: 'right' },
            { key: 'durum', label: 'Durum', align: 'center', isBadge: true },
          ],
          rows: [
            { ad: isOrder ? 'SIP-2026-8841' : 'Özdemir Yapı Market', bolge: 'İstanbul', tutar: '₺480.000', durum: 'Onaylandı' },
            { ad: isOrder ? 'SIP-2026-8842' : 'Kuzey Altyapı Ltd.', bolge: 'Ankara', tutar: '₺315.000', durum: 'Hazırlanıyor' },
            { ad: isOrder ? 'SIP-2026-8843' : 'Akdeniz Teknik A.Ş.', bolge: 'Antalya', tutar: '₺725.000', durum: 'Sevk Edildi' },
          ],
        },
      });
      changes.push(`Yeni **${isOrder ? 'Sipariş & Sevkiyat Yönetimi' : 'Müşteri & Bayi Portföyü'}** sayfası oluşturuldu.`);
      tags.push(isOrder ? 'Sipariş Sayfası' : 'Müşteri Sayfası');
      label = isOrder ? 'Sipariş Modülü' : 'Müşteri Modülü';
    }
  }

  // 8) Animation style
  if (q.includes('hizli animasyon') || q.includes('snappy') || q.includes('dinamik')) {
    next.animationStyle = 'snappy';
    changes.push('Geçiş animasyonları **Hızlı & Dinamik (Snappy)** moduna alındı.');
    tags.push('Snappy Animasyon');
  } else if (q.includes('yumusak') || q.includes('smooth')) {
    next.animationStyle = 'smooth';
    changes.push('Geçiş animasyonları **Akıcı (Smooth)** moduna alındı.');
    tags.push('Akıcı Animasyon');
  } else if (q.includes('kurumsal animasyon') || q.includes('executive')) {
    next.animationStyle = 'executive';
    changes.push('Geçiş animasyonları **Yönetici (Executive)** moduna alındı.');
    tags.push('Executive Animasyon');
  }

  // 9) Border radius
  if (q.includes('keskin kose') || q.includes('daha duz')) {
    next.theme.borderRadius = 'md';
    changes.push('Kart köşe yuvarlatmaları daha keskin kurumsal profile çekildi.');
    tags.push('Keskin Köşe');
  } else if (q.includes('yuvarlak') || q.includes('oval')) {
    next.theme.borderRadius = '2xl';
    changes.push('Kart köşe yuvarlatmaları daha modern ve yumuşak (2xl) yapıldı.');
    tags.push('Yumuşak Köşe');
  }

  // 10) Title / App name / Client name change ("başlığı X yap")
  const titleMatch = raw.match(/(?:başlığı|basligi|uygulama adını|uygulama adini|adını|adini)\s+["'“]?([^"'”]+?)["'”]?\s+(?:yap|olsun|olarak güncelle)/i);
  if (titleMatch?.[1]) {
    const newTitle = titleMatch[1].trim();
    if (q.includes('musteri')) {
      next.clientName = newTitle;
      changes.push(`Müşteri adı **${newTitle}** olarak güncellendi.`);
      tags.push('Müşteri Adı');
    } else {
      next.appName = newTitle;
      changes.push(`Uygulama başlığı **${newTitle}** olarak güncellendi.`);
      tags.push('Başlık Güncellendi');
    }
    label = 'Başlık Revizyonu';
  }

  // 11) KPI addition if requested
  if (q.includes('kpi') && q.includes('ekle') && next.pages[0]) {
    next.pages[0].kpis = next.pages[0].kpis ?? [];
    const kpiCount = next.pages[0].kpis.length;
    const newKpi: KpiMetric = {
      id: `kpi-custom-${kpiCount + 1}`,
      label: 'Tahmini Yıllık Tasarruf',
      value: '₺2.150.000',
      delta: '+%22 verimlilik',
      trend: 'up',
      icon: 'trending',
      sparkline: [32, 41, 48, 56, 68, 79],
    };
    next.pages[0].kpis.push(newKpi);
    changes.push('Ana panele **Tahmini Yıllık Tasarruf** KPI kartı eklendi.');
    tags.push('Yeni KPI');
    label = 'KPI Eklendi';
  }

  // 12) Fallback graceful response so any Turkish meeting request produces a meaningful revision
  if (changes.length === 0) {
    const shortSnippet = raw.length > 48 ? `${raw.slice(0, 48)}...` : raw;
    next.tagline = `${shortSnippet}`;
    next.featuresSummary = Array.from(
      new Set([...next.featuresSummary, 'Canlı Revizyon Uyarlaması'])
    ).slice(0, 6);
    changes.push(
      `Talebiniz ("${shortSnippet}") prototip alt başlığına ve özellik özetine işlendi. Daha kapsamlı serbest yapay zeka revizyonları için Ayarlar'dan Gemini API anahtarı ekleyebilirsiniz.`
    );
    tags.push('Demo Simülasyon', 'Metin Güncellemesi');
    label = 'Toplantı Notu';
  }

  return {
    assistantMessage: changes.join(' '),
    transcript: isVoice ? raw : '',
    versionLabel: label,
    changeTags: tags.slice(0, 4),
    blueprint: next,
    usedDemoEngine: true,
  };
}

export async function generateBlueprintRevision(params: {
  prompt: string;
  currentBlueprint: AppBlueprint;
  history: ChatMessage[];
  apiKey: string;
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
    model,
    presets,
    audioBase64,
    audioMimeType,
  } = params;

  const isVoice = Boolean(audioBase64);

  if (!apiKey.trim()) {
    // Realistic brief delay so the live preview shimmer feels intentional
    await new Promise((r) => setTimeout(r, 650));
    const effectivePrompt =
      prompt.trim() ||
      (isVoice
        ? 'Lacivert kurumsal tema yap ve vade takibi ekle'
        : 'Genel görünümü iyileştir');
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
      model: model || 'gemini-2.5-flash',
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
