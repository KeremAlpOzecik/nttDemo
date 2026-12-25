import { useEffect, useState } from 'react';
import { Monitor, Smartphone, X } from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import type { AppBlueprint, ViewMode } from '../types/studio';

export interface NewPocSpec {
  pocCategory: 'sap-portal' | 'field-mobile' | 'consumer-mobile';
  recommendedView: ViewMode;
  clientName: string;
  brief: string;
  accentHex: string;
  integration: string;
}

interface NewPocModalProps {
  open: boolean;
  onClose: () => void;
  onCreatePoc: (spec: NewPocSpec) => void;
}

const POC_TYPES: Array<{
  id: NewPocSpec['pocCategory'];
  label: string;
  hint: string;
  view: ViewMode;
  defaultIntegration: string;
}> = [
  {
    id: 'sap-portal',
    label: 'SAP Bayi Portalı',
    hint: 'Web',
    view: 'desktop',
    defaultIntegration: 'SAP S/4HANA (SD/MM/FI)',
  },
  {
    id: 'field-mobile',
    label: 'Saha Servis',
    hint: 'Mobil',
    view: 'mobile',
    defaultIntegration: 'SAP CS (Servis)',
  },
  {
    id: 'consumer-mobile',
    label: 'Tüketici App',
    hint: 'Mobil',
    view: 'mobile',
    defaultIntegration: 'Bağımsız / REST',
  },
];

const COLOR_SWATCHES = [
  { hex: '#0070f2', label: 'SAP Mavi' },
  { hex: '#e20015', label: 'Bosch Kırmızı' },
  { hex: '#6b21a8', label: 'Azercell Mor' },
  { hex: '#c88a4b', label: 'Karamel' },
  { hex: '#10b981', label: 'Zümrüt' },
  { hex: '#e4e4e7', label: 'Obsidyen' },
];

const INTEGRATIONS = [
  'SAP S/4HANA (SD/MM/FI)',
  'SAP CS (Servis)',
  'Bağımsız / REST',
];

function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '').trim();
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean.slice(0, 6);
  const n = Number.parseInt(full, 16);
  if (!Number.isFinite(n)) return `rgba(0, 112, 242, ${alpha})`;
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function slugifyDomain(name: string): string {
  return (
    name
      .toLocaleLowerCase('tr-TR')
      .replace(/ı/g, 'i')
      .replace(/ğ/g, 'g')
      .replace(/ü/g, 'u')
      .replace(/ş/g, 's')
      .replace(/ö/g, 'o')
      .replace(/ç/g, 'c')
      .replace(/[^a-z0-9]+/g, '') || 'musteri'
  );
}

export function NewPocModal({ open, onClose, onCreatePoc }: NewPocModalProps) {
  const [pocCategory, setPocCategory] = useState<NewPocSpec['pocCategory']>('sap-portal');
  const [clientName, setClientName] = useState('');
  const [brief, setBrief] = useState('');
  const [accentHex, setAccentHex] = useState('#0070f2');
  const [integration, setIntegration] = useState('SAP S/4HANA (SD/MM/FI)');
  const [integrationTouched, setIntegrationTouched] = useState(false);

  useEffect(() => {
    if (open) {
      setIntegration('SAP S/4HANA (SD/MM/FI)');
      setIntegrationTouched(false);
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const handleSelectType = (type: (typeof POC_TYPES)[number]) => {
    setPocCategory(type.id);
    if (!integrationTouched) {
      setIntegration(type.defaultIntegration);
    }
    if (type.id === 'field-mobile' && accentHex === '#0070f2') setAccentHex('#e20015');
    if (type.id === 'consumer-mobile' && (accentHex === '#0070f2' || accentHex === '#e20015')) {
      setAccentHex('#c88a4b');
    }
    if (type.id === 'sap-portal' && (accentHex === '#e20015' || accentHex === '#c88a4b')) {
      setAccentHex('#0070f2');
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const chosen = POC_TYPES.find((t) => t.id === pocCategory) ?? POC_TYPES[0]!;
    onCreatePoc({
      pocCategory,
      recommendedView: chosen.view,
      clientName: clientName.trim() || 'Yeni Müşteri',
      brief:
        brief.trim() ||
        (pocCategory === 'sap-portal'
          ? 'B2B sipariş, ATP stok ve cari kredi limit yönetimi'
          : pocCategory === 'field-mobile'
            ? 'Saha iş emri, seri no tarama, yedek parça ve dijital imza'
            : 'Sadakat puanı, kategori menüsü, özelleştirme ve QR teslim'),
      accentHex,
      integration,
    });
    setClientName('');
    setBrief('');
    onClose();
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-xs"
          onClick={onClose}
        >
          <motion.form
            onSubmit={handleSubmit}
            initial={{ opacity: 0, scale: 0.98, y: 6 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.98, y: 6 }}
            transition={{ duration: 0.16 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg rounded-xl bg-[#111113] border border-white/[0.1] shadow-2xl shadow-black/80 overflow-hidden"
          >
            {/* Header */}
            <div className="px-5 py-3.5 border-b border-white/[0.08] flex items-center justify-between">
              <h2 className="text-sm font-semibold text-zinc-100">Yeni POC</h2>
              <button
                type="button"
                onClick={onClose}
                className="p-1 rounded-md text-zinc-500 hover:text-zinc-200 hover:bg-white/[0.06] transition cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4">
              {/* POC Type */}
              <div>
                <label className="block text-[11px] font-medium text-zinc-400 mb-2">Tip</label>
                <div className="grid grid-cols-3 gap-2">
                  {POC_TYPES.map((t) => {
                    const active = pocCategory === t.id;
                    const Icon = t.view === 'desktop' ? Monitor : Smartphone;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => handleSelectType(t)}
                        className={`px-2.5 py-2.5 rounded-lg border text-left transition cursor-pointer ${
                          active
                            ? 'bg-white/[0.1] border-white/[0.28] text-zinc-100'
                            : 'bg-[#09090b] border-white/[0.08] text-zinc-400 hover:text-zinc-200 hover:border-white/[0.16]'
                        }`}
                      >
                        <div className="flex items-center justify-between mb-1">
                          <Icon className="w-3.5 h-3.5 opacity-80" />
                          <span className="text-[10px] font-mono text-zinc-500">{t.hint}</span>
                        </div>
                        <div className="text-[11.5px] font-medium leading-tight">{t.label}</div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Client Name */}
              <div>
                <label className="block text-[11px] font-medium text-zinc-400 mb-1.5">
                  Müşteri
                </label>
                <input
                  type="text"
                  autoFocus
                  value={clientName}
                  onChange={(e) => setClientName(e.target.value)}
                  placeholder="Azercell, Arçelik, Bosch..."
                  className="w-full px-3 py-2 rounded-lg bg-[#09090b] border border-white/[0.1] text-xs text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:border-white/30"
                />
              </div>

              {/* Brief */}
              <div>
                <label className="block text-[11px] font-medium text-zinc-400 mb-1.5">
                  Talep (1 satır)
                </label>
                <input
                  type="text"
                  value={brief}
                  onChange={(e) => setBrief(e.target.value)}
                  placeholder="Örn: Bayi kredi limiti, hızlı sipariş sepeti ve sevkiyat takibi"
                  className="w-full px-3 py-2 rounded-lg bg-[#09090b] border border-white/[0.1] text-xs text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:border-white/30"
                />
              </div>

              {/* Corporate Accent Color */}
              <div>
                <label className="block text-[11px] font-medium text-zinc-400 mb-2">
                  Kurumsal Renk
                </label>
                <div className="flex items-center gap-2 flex-wrap">
                  {COLOR_SWATCHES.map((sw) => {
                    const active = accentHex.toLowerCase() === sw.hex.toLowerCase();
                    return (
                      <button
                        key={sw.hex}
                        type="button"
                        onClick={() => setAccentHex(sw.hex)}
                        title={sw.label}
                        className={`h-7 px-2 rounded-md border flex items-center gap-1.5 text-[11px] transition cursor-pointer ${
                          active
                            ? 'bg-white/[0.1] border-white/[0.45] text-zinc-100'
                            : 'bg-[#09090b] border-white/[0.08] text-zinc-400 hover:border-white/[0.2]'
                        }`}
                      >
                        <span
                          className="w-3 h-3 rounded-full shrink-0 border border-white/15"
                          style={{ backgroundColor: sw.hex }}
                        />
                        <span>{sw.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Integration */}
              <div>
                <label className="block text-[11px] font-medium text-zinc-400 mb-1.5">
                  Entegrasyon
                </label>
                <select
                  value={integration}
                  onFocus={() => setIntegrationTouched(true)}
                  onChange={(e) => {
                    setIntegrationTouched(true);
                    setIntegration(e.target.value);
                  }}
                  className="w-full px-3 py-2 rounded-lg bg-[#09090b] border border-white/[0.1] text-xs text-zinc-100 focus:outline-none focus:border-white/30"
                >
                  {INTEGRATIONS.map((intg) => (
                    <option key={intg} value={intg} className="bg-zinc-900">
                      {intg}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Footer */}
            <div className="px-5 py-3 border-t border-white/[0.08] flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={onClose}
                className="h-8 px-3 rounded-lg text-xs font-medium text-zinc-400 hover:text-zinc-200 hover:bg-white/[0.05] transition cursor-pointer"
              >
                Vazgeç
              </button>
              <button
                type="submit"
                className="h-8 px-3.5 rounded-lg bg-white hover:bg-zinc-200 text-zinc-950 text-xs font-semibold transition cursor-pointer"
              >
                POC Oluştur
              </button>
            </div>
          </motion.form>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export function buildThemedPocBlueprint(
  baseBlueprint: AppBlueprint,
  spec: NewPocSpec
): AppBlueprint {
  const cloned = JSON.parse(JSON.stringify(baseBlueprint)) as AppBlueprint;
  cloned.clientName = spec.clientName;
  cloned.appName = `${spec.clientName} ${
    spec.pocCategory === 'sap-portal'
      ? 'Bayi Portalı'
      : spec.pocCategory === 'field-mobile'
        ? 'Saha Servis'
        : 'Mobil'
  }`;
  cloned.tagline = spec.brief;
  cloned.recommendedView = spec.recommendedView;
  cloned.pocCategory = spec.pocCategory;
  cloned.integration = spec.integration;
  const slug = slugifyDomain(spec.clientName);
  const sub =
    spec.pocCategory === 'sap-portal'
      ? 'portal'
      : spec.pocCategory === 'field-mobile'
        ? 'saha'
        : 'app';
  const nextDomain = `${sub}.${slug}.com.tr`;
  const primarySoft = hexToRgba(spec.accentHex, 0.12);

  cloned.domainPreview = nextDomain;
  cloned.theme.primary = spec.accentHex;
  cloned.theme.accent = spec.accentHex;

  if (cloned.customHtmlOverlay) {
    let html = cloned.customHtmlOverlay;
    html = html
      .replace(/Anadolu Endüstri A\.Ş\./g, spec.clientName)
      .replace(/Anadolu Endüstri/g, spec.clientName)
      .replace(/Anadolu Boru A\.Ş\./g, spec.clientName)
      .replace(/Anadolu Boru/g, spec.clientName)
      .replace(/Bosch \/ BSH/g, spec.clientName)
      .replace(/Bosch Servis/g, `${spec.clientName} Servis`)
      .replace(/Gloria Jean's/g, spec.clientName)
      .replace(
        /saha\.bshservis\.com\.tr|bayi\.anadoluendustri\.com\.tr|bayi\.anadoluboru\.com\.tr|app\.gloriajeans\.com\.tr/g,
        nextDomain
      )
      .replace(/(--(?:primary|brand|sap-blue|red)\s*:\s*)#[0-9a-fA-F]{3,8}/g, `$1${spec.accentHex}`)
      .replace(/(--(?:primary|brand)-soft\s*:\s*)rgba\([^)]+\)/g, `$1${primarySoft}`)
      .replace(/SAP S\/4HANA\s*·\s*SD\/MM\/FI/g, spec.integration);
    cloned.customHtmlOverlay = html;
  }

  return cloned;
}
