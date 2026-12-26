import { RotateCcw, X } from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import type { DesignOverrides } from '../types/studio';

interface DesignPanelProps {
  open: boolean;
  onClose: () => void;
  overrides: DesignOverrides;
  onChange: (next: DesignOverrides) => void;
  onReset: () => void;
  fullWidth?: boolean;
}

const SWATCHES = ['#0070f2', '#e20015', '#7c3aed', '#10b981', '#c88a4b', '#fafafa'];

const THEME_MODES: Array<{ id: NonNullable<DesignOverrides['themeMode']>; label: string }> = [
  { id: 'default', label: 'Varsayılan' },
  { id: 'dark', label: 'Koyu' },
  { id: 'light', label: 'Açık' },
];

const FONTS: Array<{ id: NonNullable<DesignOverrides['fontFamily']>; label: string }> = [
  { id: 'system', label: 'Sistem' },
  { id: 'sans', label: 'Sans' },
  { id: 'serif', label: 'Serif' },
  { id: 'mono', label: 'Mono' },
];

export function DesignPanel({
  open,
  onClose,
  overrides,
  onChange,
  onReset,
  fullWidth = false,
}: DesignPanelProps) {
  const activeColor = overrides.primary || '#0070f2';
  const activeMode = overrides.themeMode || 'default';
  const activeRadius = overrides.radiusPx ?? 12;
  const activeFont = overrides.fontFamily || 'system';

  const panelBody = (
    <div className={`${fullWidth ? 'w-full' : 'w-[256px]'} h-full flex flex-col`}>
      {/* Header */}
      <div className="px-3.5 py-2.5 border-b border-white/[0.06] flex items-center justify-between">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
          Tasarım (Canlı)
        </span>
        {!fullWidth && (
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-md text-zinc-500 hover:text-zinc-200 hover:bg-white/[0.06] transition cursor-pointer"
            title="Kapat"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

            <div className="flex-1 overflow-y-auto p-3.5 space-y-5">
              {/* Primary Color */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="text-[11px] font-medium text-zinc-400">Ana Renk</label>
                  <span className="text-[10.5px] font-mono text-zinc-500 uppercase">
                    {activeColor}
                  </span>
                </div>
                <div className="flex items-center gap-2 mb-2.5">
                  <input
                    type="color"
                    value={/^#[0-9a-fA-F]{6}$/.test(activeColor) ? activeColor : '#0070f2'}
                    onChange={(e) => onChange({ ...overrides, primary: e.target.value })}
                    className="h-8 w-10 rounded-md bg-transparent border border-white/[0.12] cursor-pointer p-0.5"
                    title="Özel renk seç"
                  />
                  <input
                    type="text"
                    value={overrides.primary ?? ''}
                    onChange={(e) => {
                      const val = e.target.value;
                      onChange({ ...overrides, primary: val || undefined });
                    }}
                    placeholder="#0070f2"
                    className="flex-1 h-8 px-2.5 rounded-md bg-[#141417] border border-white/[0.08] text-xs font-mono text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:border-white/30"
                  />
                </div>
                <div className="flex items-center gap-1.5">
                  {SWATCHES.map((hex) => {
                    const active = overrides.primary?.toLowerCase() === hex.toLowerCase();
                    return (
                      <button
                        key={hex}
                        type="button"
                        onClick={() => onChange({ ...overrides, primary: hex })}
                        className={`h-6 flex-1 rounded-md border transition cursor-pointer ${
                          active ? 'border-white scale-105' : 'border-white/15 hover:border-white/40'
                        }`}
                        style={{ backgroundColor: hex }}
                        title={hex}
                      />
                    );
                  })}
                </div>
              </div>

              {/* Appearance Mode */}
              <div>
                <label className="block text-[11px] font-medium text-zinc-400 mb-2">
                  Görünüm Modu
                </label>
                <div className="grid grid-cols-3 gap-1 p-0.5 rounded-lg bg-[#141417] border border-white/[0.08]">
                  {THEME_MODES.map((m) => {
                    const active = activeMode === m.id;
                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => onChange({ ...overrides, themeMode: m.id })}
                        className={`py-1.5 rounded-md text-[11px] font-medium transition cursor-pointer ${
                          active
                            ? 'bg-white/[0.12] text-zinc-100'
                            : 'text-zinc-500 hover:text-zinc-300'
                        }`}
                      >
                        {m.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Corner Radius */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="text-[11px] font-medium text-zinc-400">Köşe Yuvarlaklığı</label>
                  <span className="text-[10.5px] font-mono text-zinc-400 tabular-nums">
                    {overrides.radiusPx !== null && overrides.radiusPx !== undefined
                      ? `${overrides.radiusPx}px`
                      : 'Oto'}
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={24}
                  step={1}
                  value={activeRadius}
                  onChange={(e) => onChange({ ...overrides, radiusPx: Number(e.target.value) })}
                  className="w-full accent-zinc-100 cursor-pointer"
                />
                <div className="flex justify-between text-[9.5px] text-zinc-600 font-mono mt-0.5">
                  <span>0px</span>
                  <span>12px</span>
                  <span>24px</span>
                </div>
              </div>

              {/* Font Family */}
              <div>
                <label className="block text-[11px] font-medium text-zinc-400 mb-2">
                  Yazı Tipi
                </label>
                <div className="grid grid-cols-2 gap-1.5">
                  {FONTS.map((f) => {
                    const active = activeFont === f.id;
                    return (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => onChange({ ...overrides, fontFamily: f.id })}
                        className={`py-1.5 px-2.5 rounded-lg border text-[11.5px] font-medium transition cursor-pointer ${
                          active
                            ? 'bg-white/[0.1] border-white/[0.25] text-zinc-100'
                            : 'bg-[#141417] border-white/[0.08] text-zinc-400 hover:text-zinc-200'
                        }`}
                      >
                        {f.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

      {/* Reset Footer */}
      <div className="p-3 border-t border-white/[0.06]">
        <button
          type="button"
          onClick={onReset}
          className="w-full h-9 md:h-8 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.08] text-xs font-medium text-zinc-300 hover:text-zinc-100 flex items-center justify-center gap-1.5 transition cursor-pointer"
        >
          <RotateCcw className="w-3 h-3" />
          Sıfırla
        </button>
      </div>
    </div>
  );

  if (fullWidth) {
    return (
      <aside className="w-full h-full overflow-hidden bg-[#0b0b0e] flex flex-col">
        {panelBody}
      </aside>
    );
  }

  return (
    <AnimatePresence initial={false}>
      {open && (
        <motion.aside
          initial={{ width: 0, opacity: 0 }}
          animate={{ width: 256, opacity: 1 }}
          exit={{ width: 0, opacity: 0 }}
          transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
          className="shrink-0 h-full overflow-hidden bg-[#0b0b0e] border-l border-white/[0.08] flex flex-col"
        >
          {panelBody}
        </motion.aside>
      )}
    </AnimatePresence>
  );
}
