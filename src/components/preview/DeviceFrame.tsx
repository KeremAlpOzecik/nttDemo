import React, { useEffect, useState } from 'react';
import { BatteryFull, Lock, RotateCw, Signal, Wifi } from 'lucide-react';

interface DesktopFrameProps {
  domain: string;
  children: React.ReactNode;
  onRefresh?: () => void;
  isDark?: boolean;
}

export const DesktopFrame: React.FC<DesktopFrameProps> = ({
  domain,
  children,
  onRefresh,
  isDark = true,
}) => {
  const [spinning, setSpinning] = useState(false);

  const handleRefresh = () => {
    setSpinning(true);
    onRefresh?.();
    setTimeout(() => setSpinning(false), 500);
  };

  return (
    <div
      className={`flex h-full w-full flex-col overflow-hidden rounded-2xl border shadow-2xl ${
        isDark
          ? 'border-white/15 bg-slate-950 shadow-black/50'
          : 'border-slate-300/90 bg-white shadow-slate-900/15'
      }`}
    >
      {/* Browser Chrome */}
      <div
        className={`flex shrink-0 items-center gap-3 border-b px-4 py-2.5 ${
          isDark
            ? 'border-white/10 bg-slate-900/95'
            : 'border-slate-200 bg-slate-100/95'
        }`}
      >
        <div className="flex items-center gap-1.5">
          <span className="h-3 w-3 rounded-full bg-rose-500/90 shadow-inner" />
          <span className="h-3 w-3 rounded-full bg-amber-400/90 shadow-inner" />
          <span className="h-3 w-3 rounded-full bg-emerald-500/90 shadow-inner" />
        </div>

        <button
          type="button"
          onClick={handleRefresh}
          title="Önizlemeyi Yenile"
          className={`rounded-md p-1 transition-colors ${
            isDark
              ? 'text-slate-400 hover:bg-white/10 hover:text-slate-100'
              : 'text-slate-500 hover:bg-slate-200 hover:text-slate-800'
          }`}
        >
          <RotateCw className={`h-3.5 w-3.5 ${spinning ? 'animate-spin' : ''}`} />
        </button>

        <div
          className={`mx-auto flex max-w-md flex-1 items-center justify-center gap-1.5 rounded-lg border px-3 py-1 text-xs ${
            isDark
              ? 'border-white/10 bg-slate-950/70 text-slate-300'
              : 'border-slate-200 bg-white text-slate-600'
          }`}
        >
          <Lock className="h-3 w-3 shrink-0 text-emerald-500" />
          <span className="truncate font-mono text-[11px]">
            https://{domain.replace(/^https?:\/\//, '')}
          </span>
        </div>

        <div className="hidden items-center gap-1.5 sm:flex">
          <span className="inline-flex h-2 w-2 rounded-full bg-emerald-500" />
          <span className={`text-[10px] font-medium ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
            Canlı
          </span>
        </div>
      </div>

      {/* Viewport */}
      <div className="relative min-h-0 flex-1 overflow-auto">{children}</div>
    </div>
  );
};

interface MobileFrameProps {
  children: React.ReactNode;
  isDark?: boolean;
  scale?: 'normal' | 'split';
}

export const MobileFrame: React.FC<MobileFrameProps> = ({
  children,
  isDark = true,
  scale = 'normal',
}) => {
  const [timeStr, setTimeStr] = useState(() =>
    new Date().toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' })
  );

  useEffect(() => {
    const id = setInterval(() => {
      setTimeStr(new Date().toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' }));
    }, 30_000);
    return () => clearInterval(id);
  }, []);

  return (
    <div className="flex h-full w-full items-center justify-center p-2">
      <div
        className={`relative flex flex-col overflow-hidden rounded-[44px] border-[7px] border-[#27272A] bg-[#0B0F19] shadow-[0_30px_80px_-15px_rgba(0,0,0,0.75)] ring-1 ring-white/20 ${
          scale === 'split'
            ? 'h-[620px] max-h-full w-[308px] shrink-0'
            : 'h-[680px] max-h-full w-[340px] shrink-0'
        }`}
      >
        {/* Side titanium buttons */}
        <div className="pointer-events-none absolute -left-[9px] top-24 h-7 w-[3px] rounded-l bg-zinc-600" />
        <div className="pointer-events-none absolute -left-[9px] top-36 h-12 w-[3px] rounded-l bg-zinc-600" />
        <div className="pointer-events-none absolute -left-[9px] top-52 h-12 w-[3px] rounded-l bg-zinc-600" />
        <div className="pointer-events-none absolute -right-[9px] top-32 h-16 w-[3px] rounded-r bg-zinc-600" />

        {/* Status Bar + Dynamic Island */}
        <div
          className={`relative flex shrink-0 items-center justify-between px-6 pb-2 pt-2.5 text-[11px] font-semibold ${
            isDark ? 'bg-[#070D19] text-white' : 'bg-white text-slate-900'
          }`}
        >
          <span className="tabular-nums">{timeStr}</span>

          {/* Dynamic Island */}
          <div className="absolute left-1/2 top-2 flex h-[22px] w-[88px] -translate-x-1/2 items-center justify-end rounded-full bg-black px-2 ring-1 ring-white/10">
            <span className="h-2.5 w-2.5 rounded-full bg-zinc-900 ring-1 ring-sky-500/40" />
          </div>

          <div className="flex items-center gap-1">
            <Signal className="h-3 w-3" />
            <Wifi className="h-3 w-3" />
            <BatteryFull className="h-3.5 w-3.5" />
          </div>
        </div>

        {/* App Viewport */}
        <div className="relative min-h-0 flex-1 overflow-hidden">{children}</div>

        {/* Home Indicator */}
        <div
          className={`flex shrink-0 items-center justify-center pb-2 pt-1.5 ${
            isDark ? 'bg-[#0B1220]' : 'bg-white'
          }`}
        >
          <span
            className={`h-1 w-28 rounded-full ${
              isDark ? 'bg-white/30' : 'bg-slate-900/25'
            }`}
          />
        </div>
      </div>
    </div>
  );
};
