import {
  Cloud,
  CloudOff,
  Cpu,
  PanelLeft,
  PanelLeftClose,
  Rocket,
  Settings,
  Sparkles,
} from 'lucide-react';

interface HeaderBarProps {
  clientName: string;
  projectName: string;
  sector: string;
  activeVersionLabel: string;
  activeVersionNumber: number;
  sidebarOpen: boolean;
  onToggleSidebar: () => void;
  isLiveGemini: boolean;
  firebaseStatus: 'connected' | 'local' | 'syncing';
  onOpenSettings: () => void;
  onOpenExport: () => void;
  isGenerating: boolean;
}

export function HeaderBar({
  clientName,
  projectName,
  sector,
  activeVersionLabel,
  activeVersionNumber,
  sidebarOpen,
  onToggleSidebar,
  isLiveGemini,
  firebaseStatus,
  onOpenSettings,
  onOpenExport,
  isGenerating,
}: HeaderBarProps) {
  return (
    <header className="relative z-30 h-15 shrink-0 px-3 sm:px-4 flex items-center justify-between gap-3 glass-panel border-b border-slate-800/80 border-t-0 border-x-0">
      {/* Left: Brand + Sidebar toggle + Active Client */}
      <div className="flex items-center gap-2.5 min-w-0">
        <button
          type="button"
          onClick={onToggleSidebar}
          className="h-9 w-9 shrink-0 flex items-center justify-center rounded-xl border border-slate-700/70 bg-slate-900/70 text-slate-300 hover:text-white hover:border-indigo-500/60 hover:bg-slate-800/80 transition cursor-pointer"
          title={sidebarOpen ? 'Proje panelini gizle' : 'Proje panelini aç'}
        >
          {sidebarOpen ? <PanelLeftClose className="w-4 h-4" /> : <PanelLeft className="w-4 h-4" />}
        </button>

        {/* Logo */}
        <div className="flex items-center gap-2.5 shrink-0 pr-3 border-r border-slate-800/80">
          <div className="relative h-9 w-9 rounded-xl bg-gradient-to-br from-indigo-500 via-cyan-500 to-emerald-400 p-[1.5px] shadow-lg shadow-indigo-500/20">
            <div className="h-full w-full rounded-[10.5px] bg-[#070b14] flex items-center justify-center">
              <Sparkles className="w-4 h-4 text-cyan-300" />
            </div>
          </div>
          <div className="hidden md:block leading-tight">
            <div className="font-display font-bold text-[13.5px] tracking-tight text-white">
              PitchForge <span className="text-cyan-400 font-semibold">Studio</span>
            </div>
            <div className="text-[10px] text-slate-400 tracking-wide">AI Satış &amp; Prototip</div>
          </div>
        </div>

        {/* Active project info */}
        <div className="min-w-0 flex flex-col">
          <div className="flex items-center gap-2 min-w-0">
            <h1 className="font-display font-semibold text-sm text-slate-100 truncate">
              {clientName}
            </h1>
            <span className="hidden sm:inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-medium bg-indigo-500/15 text-indigo-300 border border-indigo-500/25 shrink-0">
              v{activeVersionNumber} · {activeVersionLabel}
            </span>
          </div>
          <div className="flex items-center gap-1.5 text-[11px] text-slate-400 truncate">
            <span className="truncate">{projectName}</span>
            <span className="text-slate-600">•</span>
            <span className="text-cyan-300/80 shrink-0">{sector}</span>
          </div>
        </div>
      </div>

      {/* Right: Status Pills + Settings + Primary CTA */}
      <div className="flex items-center gap-2 shrink-0">
        {/* AI Mode Pill */}
        <button
          type="button"
          onClick={onOpenSettings}
          title="Yapay zeka ayarlarını aç"
          className={`hidden md:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-full text-[11px] font-medium border transition cursor-pointer ${
            isLiveGemini
              ? 'bg-emerald-500/12 text-emerald-300 border-emerald-500/30 hover:bg-emerald-500/20'
              : 'bg-amber-500/10 text-amber-300 border-amber-500/25 hover:bg-amber-500/20'
          }`}
        >
          <span
            className={`w-1.5 h-1.5 rounded-full ${
              isGenerating
                ? 'bg-cyan-400 animate-ping'
                : isLiveGemini
                  ? 'bg-emerald-400'
                  : 'bg-amber-400'
            }`}
          />
          <Cpu className="w-3 h-3" />
          {isLiveGemini ? 'Gemini Canlı' : 'Akıllı Demo'}
        </button>

        {/* Firebase Status Pill */}
        <button
          type="button"
          onClick={onOpenSettings}
          title="Firebase bulut senkronizasyon ayarları"
          className={`hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-full text-[11px] font-medium border transition cursor-pointer ${
            firebaseStatus === 'connected'
              ? 'bg-cyan-500/12 text-cyan-300 border-cyan-500/30 hover:bg-cyan-500/20'
              : firebaseStatus === 'syncing'
                ? 'bg-indigo-500/15 text-indigo-300 border-indigo-500/30'
                : 'bg-slate-800/70 text-slate-400 border-slate-700/60 hover:text-slate-200'
          }`}
        >
          {firebaseStatus === 'connected' || firebaseStatus === 'syncing' ? (
            <Cloud className={`w-3 h-3 ${firebaseStatus === 'syncing' ? 'animate-pulse' : ''}`} />
          ) : (
            <CloudOff className="w-3 h-3" />
          )}
          <span className="hidden lg:inline">
            {firebaseStatus === 'connected'
              ? 'Firebase Bağlı'
              : firebaseStatus === 'syncing'
                ? 'Eşitleniyor...'
                : 'Yerel Mod'}
          </span>
        </button>

        {/* Settings */}
        <button
          type="button"
          onClick={onOpenSettings}
          className="h-9 w-9 flex items-center justify-center rounded-xl border border-slate-700/70 bg-slate-900/70 text-slate-300 hover:text-white hover:border-indigo-500/60 hover:bg-slate-800/80 transition cursor-pointer"
          title="Ayarlar (API & Firebase)"
        >
          <Settings className="w-4 h-4" />
        </button>

        {/* Primary Approve & Export CTA */}
        <button
          type="button"
          onClick={onOpenExport}
          className="h-9 px-3.5 sm:px-4 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-slate-950 font-semibold text-xs flex items-center gap-2 shadow-lg shadow-emerald-500/20 transition active:scale-[0.98] cursor-pointer"
        >
          <Rocket className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Onayla &amp; Uygulamayı Üret</span>
          <span className="sm:hidden">Üret</span>
        </button>
      </div>
    </header>
  );
}
