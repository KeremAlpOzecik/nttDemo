import React, { useEffect, useState } from 'react';
import { BatteryFull, RotateCw, Signal, Wifi } from 'lucide-react';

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
    setTimeout(() => setSpinning(false), 450);
  };

  return (
    <div
      className={`flex h-full w-full flex-col overflow-hidden rounded-xl border ${
        isDark
          ? 'border-white/[0.08] bg-[#0c0c0e]'
          : 'border-zinc-300/80 bg-white'
      }`}
    >
      {/* Ultra-clean 32px browser bar */}
      <div
        className={`flex h-8 shrink-0 items-center justify-between border-b px-3 ${
          isDark
            ? 'border-white/[0.07] bg-[#111113]'
            : 'border-zinc-200 bg-zinc-50'
        }`}
      >
        <div className="flex w-16 items-center gap-1.5">
          <span className={`h-2.5 w-2.5 rounded-full ${isDark ? 'bg-zinc-700' : 'bg-zinc-300'}`} />
          <span className={`h-2.5 w-2.5 rounded-full ${isDark ? 'bg-zinc-700' : 'bg-zinc-300'}`} />
          <span className={`h-2.5 w-2.5 rounded-full ${isDark ? 'bg-zinc-700' : 'bg-zinc-300'}`} />
        </div>

        <span
          className={`truncate font-mono text-[11px] tracking-tight ${
            isDark ? 'text-zinc-500' : 'text-zinc-500'
          }`}
        >
          {domain.replace(/^https?:\/\//, '')}
        </span>

        <div className="flex w-16 items-center justify-end">
          <button
            type="button"
            onClick={handleRefresh}
            title="Yenile"
            className={`rounded p-1 transition-colors ${
              isDark
                ? 'text-zinc-500 hover:bg-white/[0.06] hover:text-zinc-200'
                : 'text-zinc-400 hover:bg-zinc-200/70 hover:text-zinc-700'
            }`}
          >
            <RotateCw className={`h-3 w-3 ${spinning ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* Viewport */}
      <div className="relative min-h-0 flex-1 overflow-hidden">{children}</div>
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
        className={`relative flex flex-col overflow-hidden rounded-[44px] border-[7px] border-zinc-800 bg-[#09090b] shadow-2xl ring-1 ring-white/[0.1] ${
          scale === 'split'
            ? 'h-[660px] max-h-full w-[320px] max-w-full shrink-0'
            : 'h-[810px] max-h-full w-[390px] max-w-full shrink-0'
        }`}
      >
        {/* Minimal side buttons */}
        <div className="pointer-events-none absolute -left-[9px] top-24 h-7 w-[2px] rounded-l bg-zinc-700" />
        <div className="pointer-events-none absolute -left-[9px] top-36 h-11 w-[2px] rounded-l bg-zinc-700" />
        <div className="pointer-events-none absolute -left-[9px] top-52 h-11 w-[2px] rounded-l bg-zinc-700" />
        <div className="pointer-events-none absolute -right-[9px] top-32 h-14 w-[2px] rounded-r bg-zinc-700" />

        {/* Status Bar + Dynamic Island */}
        <div
          className={`relative flex shrink-0 items-center justify-between px-6 pb-2 pt-2.5 text-[11px] font-semibold ${
            isDark ? 'bg-[#0c0c0e] text-zinc-100' : 'bg-white text-zinc-900'
          }`}
        >
          <span className="tabular-nums">{timeStr}</span>

          <div className="absolute left-1/2 top-2 flex h-[22px] w-[88px] -translate-x-1/2 items-center justify-end rounded-full bg-black px-2 ring-1 ring-white/10">
            <span className="h-2 w-2 rounded-full bg-zinc-900 ring-1 ring-zinc-700" />
          </div>

          <div className="flex items-center gap-1 opacity-90">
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
            isDark ? 'bg-[#0c0c0e]' : 'bg-white'
          }`}
        >
          <span
            className={`h-1 w-28 rounded-full ${
              isDark ? 'bg-white/20' : 'bg-zinc-900/20'
            }`}
          />
        </div>
      </div>
    </div>
  );
};
