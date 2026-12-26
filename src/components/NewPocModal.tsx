import { useEffect, useRef, useState } from 'react';
import { Columns2, ImagePlus, Monitor, Smartphone, X } from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import type { AppBlueprint, ReferenceImage, ViewMode } from '../types/studio';
import {
  extractClipboardImageFiles,
  MAX_REFERENCE_IMAGES,
  processImageFiles,
} from '../services/imageUtils';

export interface NewPocSpec {
  pocCategory: 'sap-portal' | 'field-mobile' | 'consumer-mobile' | 'custom';
  recommendedView: ViewMode;
  clientName: string;
  brief: string;
  accentHex: string;
  designStyle: string;
  integration: string;
  images: ReferenceImage[];
}

interface NewPocModalProps {
  open: boolean;
  onClose: () => void;
  onCreatePoc: (spec: NewPocSpec) => void;
}

const PLATFORMS: Array<{ id: ViewMode; label: string; icon: typeof Monitor }> = [
  { id: 'split', label: 'Web + Mobil', icon: Columns2 },
  { id: 'mobile', label: 'Mobil', icon: Smartphone },
  { id: 'desktop', label: 'Web', icon: Monitor },
];

const DESIGN_STYLES = [
  'Serbest',
  'Kurumsal Minimal',
  'SAP Fiori',
  'Koyu Fintech',
  'Sıcak Tüketici',
];

const INTEGRATIONS = [
  'Yok / Bağımsız',
  'SAP S/4HANA (SD/MM/FI)',
  'SAP CS (Servis)',
  'REST / Firebase',
];

const QUICK_SWATCHES = ['#0070f2', '#e20015', '#7c3aed', '#10b981', '#c88a4b', '#fafafa'];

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
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`;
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
      .replace(/[^a-z0-9]+/g, '') || 'proje'
  );
}

export function NewPocModal({ open, onClose, onCreatePoc }: NewPocModalProps) {
  const [clientName, setClientName] = useState('');
  const [brief, setBrief] = useState('');
  const [accentHex, setAccentHex] = useState('#0070f2');
  const [platform, setPlatform] = useState<ViewMode>('split');
  const [designStyle, setDesignStyle] = useState('Serbest');
  const [integration, setIntegration] = useState('Yok / Bağımsız');
  const [images, setImages] = useState<ReferenceImage[]>([]);
  const [isDragging, setIsDragging] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    const onWindowPaste = (e: ClipboardEvent) => {
      const files = extractClipboardImageFiles(e);
      if (files.length > 0) {
        e.preventDefault();
        void processImageFiles(files, images.length).then((added) => {
          if (added.length > 0) {
            setImages((prev) => [...prev, ...added].slice(0, MAX_REFERENCE_IMAGES));
          }
        });
      }
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('paste', onWindowPaste);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('paste', onWindowPaste);
    };
  }, [open, onClose, images.length]);

  const addImages = async (files: FileList | File[]) => {
    const added = await processImageFiles(files, images.length);
    if (added.length > 0) {
      setImages((prev) => [...prev, ...added].slice(0, MAX_REFERENCE_IMAGES));
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const pocCategory: NewPocSpec['pocCategory'] =
      integration === 'SAP CS (Servis)'
        ? 'field-mobile'
        : integration.startsWith('SAP S/4HANA')
          ? 'sap-portal'
          : designStyle === 'Sıcak Tüketici'
            ? 'consumer-mobile'
            : 'custom';

    onCreatePoc({
      pocCategory,
      recommendedView: platform,
      clientName: clientName.trim() || 'Yeni Tasarım',
      brief:
        brief.trim() ||
        'Modern, etkileşimli, tam responsive web ve mobil uygulama prototipi',
      accentHex: /^#[0-9a-fA-F]{3,8}$/.test(accentHex.trim()) ? accentHex.trim() : '#0070f2',
      designStyle,
      integration,
      images,
    });

    setClientName('');
    setBrief('');
    setImages([]);
    onClose();
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/75 backdrop-blur-xs"
          onClick={onClose}
        >
          <motion.form
            onSubmit={handleSubmit}
            initial={{ opacity: 0, scale: 0.98, y: 6 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.98, y: 6 }}
            transition={{ duration: 0.16 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl max-h-[92dvh] sm:max-h-[90vh] flex flex-col rounded-t-2xl sm:rounded-xl bg-[#111113] border border-white/[0.1] shadow-2xl shadow-black/80 overflow-hidden"
          >
            {/* Header */}
            <div className="shrink-0 px-5 py-3.5 border-b border-white/[0.08] flex items-center justify-between">
              <h2 className="text-sm font-semibold text-zinc-100">Yeni Tasarım / POC</h2>
              <button
                type="button"
                onClick={onClose}
                className="p-1 rounded-md text-zinc-500 hover:text-zinc-200 hover:bg-white/[0.06] transition cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-4">
              {/* Brand / Project Name */}
              <div>
                <label className="block text-[11px] font-medium text-zinc-400 mb-1.5">
                  Marka / Proje Adı
                </label>
                <input
                  type="text"
                  autoFocus
                  value={clientName}
                  onChange={(e) => setClientName(e.target.value)}
                  placeholder="Örn: Trendyol Pazaryeri, FinBank Mobil, Azercell, Anadolu Med..."
                  className="w-full px-3 py-2 rounded-lg bg-[#09090b] border border-white/[0.1] text-xs text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:border-white/30"
                />
              </div>

              {/* Freeform 4-row Detailed Design Brief */}
              <div>
                <label className="block text-[11px] font-medium text-zinc-400 mb-1.5">
                  Detaylı Tasarım Brifi / Prompt
                </label>
                <textarea
                  rows={4}
                  value={brief}
                  onChange={(e) => setBrief(e.target.value)}
                  placeholder="İstediğiniz herhangi bir web veya mobil uygulamayı özgürce anlatın: ekranlar, kullanıcı akışı, renk hissi, tablolar, sepet, kartlar, onay süreçleri..."
                  className="w-full px-3 py-2.5 rounded-lg bg-[#09090b] border border-white/[0.1] text-xs leading-relaxed text-zinc-100 placeholder:text-zinc-600 resize-y focus:outline-none focus:border-white/30"
                />
              </div>

              {/* Reference Image / Screenshot / Logo Dropzone */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-[11px] font-medium text-zinc-400">
                    Referans Görsel / Örnek Ekran / Logo
                  </label>
                  <span className="text-[10.5px] text-zinc-600 font-mono">
                    {images.length}/{MAX_REFERENCE_IMAGES} · Ctrl+V
                  </span>
                </div>

                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  multiple
                  className="hidden"
                  onChange={(e) => {
                    if (e.target.files?.length) void addImages(e.target.files);
                    e.target.value = '';
                  }}
                />

                <div
                  onClick={() => images.length < MAX_REFERENCE_IMAGES && fileInputRef.current?.click()}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setIsDragging(true);
                  }}
                  onDragLeave={() => setIsDragging(false)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setIsDragging(false);
                    if (e.dataTransfer.files?.length) void addImages(e.dataTransfer.files);
                  }}
                  className={`rounded-lg border border-dashed p-3 transition cursor-pointer ${
                    isDragging
                      ? 'border-white/45 bg-white/[0.06]'
                      : 'border-white/[0.14] bg-[#09090b] hover:border-white/[0.28]'
                  }`}
                >
                  {images.length === 0 ? (
                    <div className="py-2 flex flex-col items-center justify-center text-center gap-1">
                      <ImagePlus className="w-4 h-4 text-zinc-500" />
                      <div className="text-[11.5px] text-zinc-400">
                        Tıklayın, sürükleyip bırakın veya <span className="text-zinc-200 font-mono">Ctrl+V</span> ile yapıştırın
                      </div>
                      <div className="text-[10px] text-zinc-600">
                        Ekran görüntüsü, taslak veya logo (maks. 3 adet)
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-center gap-2.5 flex-wrap">
                      {images.map((img) => (
                        <div
                          key={img.id}
                          onClick={(e) => e.stopPropagation()}
                          className="relative group w-16 h-16 rounded-lg overflow-hidden border border-white/[0.14] bg-zinc-900"
                        >
                          <img src={img.dataUrl} alt={img.name} className="w-full h-full object-cover" />
                          <button
                            type="button"
                            onClick={() =>
                              setImages((prev) => prev.filter((item) => item.id !== img.id))
                            }
                            className="absolute top-1 right-1 h-4 w-4 rounded-full bg-black/80 text-white flex items-center justify-center cursor-pointer"
                            title="Kaldır"
                          >
                            <X className="w-2.5 h-2.5" />
                          </button>
                        </div>
                      ))}
                      {images.length < MAX_REFERENCE_IMAGES && (
                        <div className="w-16 h-16 rounded-lg border border-dashed border-white/[0.15] flex items-center justify-center text-zinc-500 hover:text-zinc-200">
                          <ImagePlus className="w-4 h-4" />
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>

              {/* Custom Color Picker + HEX + Quick Swatches */}
              <div>
                <label className="block text-[11px] font-medium text-zinc-400 mb-1.5">
                  Ana Renk
                </label>
                <div className="flex items-center gap-2 flex-wrap">
                  <input
                    type="color"
                    value={/^#[0-9a-fA-F]{6}$/.test(accentHex) ? accentHex : '#0070f2'}
                    onChange={(e) => setAccentHex(e.target.value)}
                    className="h-8 w-10 rounded-md bg-transparent border border-white/[0.12] cursor-pointer p-0.5 shrink-0"
                  />
                  <input
                    type="text"
                    value={accentHex}
                    onChange={(e) => setAccentHex(e.target.value)}
                    className="w-24 h-8 px-2.5 rounded-md bg-[#09090b] border border-white/[0.1] text-xs font-mono text-zinc-100 focus:outline-none focus:border-white/30"
                  />
                  <div className="flex items-center gap-1.5 flex-1 min-w-[160px]">
                    {QUICK_SWATCHES.map((hex) => (
                      <button
                        key={hex}
                        type="button"
                        onClick={() => setAccentHex(hex)}
                        className={`h-6 flex-1 rounded-md border transition cursor-pointer ${
                          accentHex.toLowerCase() === hex.toLowerCase()
                            ? 'border-white scale-105'
                            : 'border-white/15 hover:border-white/40'
                        }`}
                        style={{ backgroundColor: hex }}
                        title={hex}
                      />
                    ))}
                  </div>
                </div>
              </div>

              {/* Platform / Design Style / Integration — zero auto-overwrites */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] font-medium text-zinc-400 mb-1.5">
                    Platform
                  </label>
                  <div className="grid grid-cols-3 gap-1 p-0.5 rounded-lg bg-[#09090b] border border-white/[0.1]">
                    {PLATFORMS.map((p) => {
                      const active = platform === p.id;
                      const Icon = p.icon;
                      return (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => setPlatform(p.id)}
                          title={p.label}
                          className={`h-7 rounded-md flex items-center justify-center gap-1 text-[10px] font-medium transition cursor-pointer ${
                            active
                              ? 'bg-white/[0.12] text-zinc-100'
                              : 'text-zinc-500 hover:text-zinc-300'
                          }`}
                        >
                          <Icon className="w-3 h-3" />
                        </button>
                      );
                    })}
                  </div>
                  <div className="text-[10px] text-zinc-600 mt-1">
                    {PLATFORMS.find((p) => p.id === platform)?.label}
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-medium text-zinc-400 mb-1.5">
                    Tasarım Dili
                  </label>
                  <select
                    value={designStyle}
                    onChange={(e) => setDesignStyle(e.target.value)}
                    className="w-full h-8 px-2.5 rounded-lg bg-[#09090b] border border-white/[0.1] text-xs text-zinc-100 focus:outline-none focus:border-white/30"
                  >
                    {DESIGN_STYLES.map((st) => (
                      <option key={st} value={st} className="bg-zinc-900">
                        {st}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-medium text-zinc-400 mb-1.5">
                    Entegrasyon
                  </label>
                  <select
                    value={integration}
                    onChange={(e) => setIntegration(e.target.value)}
                    className="w-full h-8 px-2.5 rounded-lg bg-[#09090b] border border-white/[0.1] text-xs text-zinc-100 focus:outline-none focus:border-white/30"
                  >
                    {INTEGRATIONS.map((intg) => (
                      <option key={intg} value={intg} className="bg-zinc-900">
                        {intg}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>

            {/* Footer */}
            <div className="shrink-0 px-5 py-3 border-t border-white/[0.08] flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={onClose}
                className="h-8 px-3 rounded-lg text-xs font-medium text-zinc-400 hover:text-zinc-200 hover:bg-white/[0.05] transition cursor-pointer"
              >
                Vazgeç
              </button>
              <button
                type="submit"
                className="h-8 px-4 rounded-lg bg-white hover:bg-zinc-200 text-zinc-950 text-xs font-semibold transition cursor-pointer"
              >
                Tasarla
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
  cloned.appName = spec.clientName;
  cloned.tagline = spec.brief;
  cloned.recommendedView = spec.recommendedView;
  cloned.pocCategory = spec.pocCategory;
  cloned.integration = spec.integration;

  const slug = slugifyDomain(spec.clientName);
  const sub =
    spec.recommendedView === 'mobile'
      ? 'app'
      : spec.integration.startsWith('SAP')
        ? 'portal'
        : 'web';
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
