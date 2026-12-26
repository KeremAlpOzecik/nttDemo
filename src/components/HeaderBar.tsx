import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  ChevronDown,
  Code2,
  Loader2,
  Maximize2,
  Minimize2,
  Monitor,
  PanelLeft,
  PanelLeftClose,
  Plus,
  Settings,
  SlidersHorizontal,
  Smartphone,
  Sparkles,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import type { ProjectSession, RevisionVersion, ThinkingLevel, ViewMode } from '../types/studio';
import { DEFAULT_GEMINI_MODEL, invokeCheckGeminiConnection } from '../services/tauriBridge';

interface HeaderBarProps {
  clientName: string;
  projects: ProjectSession[];
  activeProjectId: string;
  onSelectProject: (projectId: string) => void;
  onOpenNewPoc: () => void;
  versions: RevisionVersion[];
  activeVersion: RevisionVersion;
  onSelectVersion: (versionId: string) => void;
  viewMode: ViewMode;
  onViewModeChange: (mode: ViewMode) => void;
  sidebarOpen: boolean;
  onToggleSidebar: () => void;
  designPanelOpen: boolean;
  onToggleDesignPanel: () => void;
  showCode: boolean;
  onToggleCode: () => void;
  isLiveGemini: boolean;
  hasServerKey: boolean;
  geminiApiKey: string;
  geminiModel: string;
  thinkingLevel: ThinkingLevel;
  onUpdateGemini: (apiKey: string, model: string, thinkingLevel: ThinkingLevel) => void;
  onPolishDesign: () => void;
  isFullscreen: boolean;
  onToggleFullscreen: () => void;
  firebaseConnected: boolean;
  onOpenSettings: () => void;
  onOpenExport: () => void;
  isGenerating: boolean;
}

const VIEW_MODES: Array<{ id: ViewMode; label: string }> = [
  { id: 'desktop', label: 'Web' },
  { id: 'mobile', label: 'Mobil' },
  { id: 'split', label: 'Yan Yana' },
];

const MODELS = [
  { id: 'gemini-4-neon', label: 'Gemini 4 Neon (Önerilen)' },
  { id: 'gemini-4-helium', label: 'Gemini 4 Helium (Hızlı Yedek)' },
  { id: 'gemini-4-hydrogen', label: 'Gemini 4 Hydrogen' },
  { id: 'gemini-4-carbon', label: 'Gemini 4 Carbon' },
  { id: 'gemini-3.5-flash-lite', label: 'Gemini 3.5 Flash Lite' },
];

const THINKING_LEVELS: Array<{ id: ThinkingLevel; label: string }> = [
  { id: 'LOW', label: 'Hızlı' },
  { id: 'MEDIUM', label: 'Dengeli' },
  { id: 'HIGH', label: 'Yüksek' },
];

export function HeaderBar({
  clientName,
  projects,
  activeProjectId,
  onSelectProject,
  onOpenNewPoc,
  versions,
  activeVersion,
  onSelectVersion,
  viewMode,
  onViewModeChange,
  sidebarOpen,
  onToggleSidebar,
  designPanelOpen,
  onToggleDesignPanel,
  showCode,
  onToggleCode,
  isLiveGemini,
  hasServerKey,
  geminiApiKey,
  geminiModel,
  thinkingLevel,
  onUpdateGemini,
  onPolishDesign,
  isFullscreen,
  onToggleFullscreen,
  firebaseConnected,
  onOpenSettings,
  onOpenExport,
  isGenerating,
}: HeaderBarProps) {
  const [pocMenuOpen, setPocMenuOpen] = useState(false);
  const [versionMenuOpen, setVersionMenuOpen] = useState(false);
  const [geminiPopoverOpen, setGeminiPopoverOpen] = useState(false);
  const [keyDraft, setKeyDraft] = useState(geminiApiKey);
  const [modelDraft, setModelDraft] = useState(geminiModel || DEFAULT_GEMINI_MODEL);
  const [thinkingDraft, setThinkingDraft] = useState<ThinkingLevel>(thinkingLevel || 'MEDIUM');
  const [testing, setTesting] = useState(false);
  const [testState, setTestState] = useState<{ ok: boolean; text: string } | null>(null);

  const pocRef = useRef<HTMLDivElement | null>(null);
  const versionRef = useRef<HTMLDivElement | null>(null);
  const geminiRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setKeyDraft(geminiApiKey);
  }, [geminiApiKey]);

  useEffect(() => {
    setModelDraft(geminiModel || DEFAULT_GEMINI_MODEL);
  }, [geminiModel]);

  useEffect(() => {
    setThinkingDraft(thinkingLevel || 'MEDIUM');
  }, [thinkingLevel]);

  useEffect(() => {
    const onPointerDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (pocRef.current && !pocRef.current.contains(target)) setPocMenuOpen(false);
      if (versionRef.current && !versionRef.current.contains(target)) setVersionMenuOpen(false);
      if (geminiRef.current && !geminiRef.current.contains(target)) setGeminiPopoverOpen(false);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setPocMenuOpen(false);
        setVersionMenuOpen(false);
        setGeminiPopoverOpen(false);
      }
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  const handleConnectGemini = async () => {
    setTesting(true);
    setTestState(null);
    const trimmedKey = keyDraft.trim();
    try {
      await invokeCheckGeminiConnection(trimmedKey, modelDraft);
      onUpdateGemini(trimmedKey, modelDraft, thinkingDraft);
      setTestState({ ok: true, text: 'Bağlandı' });
      window.setTimeout(() => {
        setGeminiPopoverOpen(false);
        setTestState(null);
      }, 650);
    } catch (err) {
      setTestState({
        ok: false,
        text: err instanceof Error ? err.message : 'Bağlantı başarısız',
      });
    } finally {
      setTesting(false);
    }
  };

  return (
    <header className="relative z-40 h-12 shrink-0 px-2.5 sm:px-3 flex items-center justify-between gap-2 bg-[#09090b] border-b border-white/[0.08] overflow-visible">
      {/* Left: min-w-0 flex-1 prevents pushing right-side Üret button off screen */}
      <div className="flex items-center gap-1.5 min-w-0 flex-1">
        <button
          type="button"
          onClick={onToggleSidebar}
          className="h-7 w-7 shrink-0 flex items-center justify-center rounded-md text-zinc-400 hover:text-zinc-100 hover:bg-white/[0.06] transition cursor-pointer"
          title={sidebarOpen ? 'Projeleri gizle' : 'Projeleri göster'}
        >
          {sidebarOpen ? (
            <PanelLeftClose className="w-3.5 h-3.5" />
          ) : (
            <PanelLeft className="w-3.5 h-3.5" />
          )}
        </button>

        {/* Minimal Geometric Brand Mark */}
        <div className="flex items-center gap-1.5 min-w-0 shrink">
          <div className="h-5 w-5 shrink-0 rounded-[5px] bg-zinc-100 flex items-center justify-center">
            <svg width="11" height="11" viewBox="0 0 12 12" fill="none" aria-hidden="true">
              <path d="M1.5 2h9v2H7.2v6H4.8V4H1.5V2Z" fill="#09090b" />
            </svg>
          </div>
          <span className="hidden md:inline text-[13px] font-semibold tracking-tight text-zinc-100 shrink-0">
            Tasarlaya<span className="text-zinc-400 font-medium">NTT</span>
          </span>
          <span className="hidden md:inline text-zinc-700 text-xs select-none shrink-0">/</span>

          {/* Clickable Project / POC Switcher */}
          <div ref={pocRef} className="relative min-w-0 shrink">
            <button
              type="button"
              onClick={() => setPocMenuOpen((o) => !o)}
              className="h-7 px-1.5 rounded-md hover:bg-white/[0.06] text-[12.5px] font-medium text-zinc-200 flex items-center gap-1 transition cursor-pointer min-w-0 max-w-[130px] sm:max-w-[180px] md:max-w-full"
              title="Proje değiştir veya yeni tasarım oluştur"
            >
              <span className="truncate">{clientName}</span>
              <ChevronDown className="w-3 h-3 text-zinc-500 shrink-0" />
            </button>

            <AnimatePresence>
              {pocMenuOpen && (
                <motion.div
                  initial={{ opacity: 0, y: 4, scale: 0.98 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 4, scale: 0.98 }}
                  transition={{ duration: 0.14 }}
                  className="fixed sm:absolute left-2 right-2 sm:left-0 sm:right-auto top-13 sm:top-full sm:mt-1.5 sm:w-72 rounded-xl bg-[#141417] border border-white/[0.16] ring-1 ring-black/60 shadow-2xl shadow-black/90 py-1.5 z-50"
                >
                  <div className="px-3 py-1 text-[10px] font-medium uppercase tracking-wider text-zinc-500">
                    Projeler
                  </div>
                  <div className="max-h-64 overflow-y-auto px-1">
                    {projects.map((proj) => {
                      const active = proj.id === activeProjectId;
                      const latestBp =
                        proj.versions.find((v) => v.id === proj.activeVersionId)?.blueprint ??
                        proj.versions[proj.versions.length - 1]?.blueprint;
                      const isMob = latestBp?.recommendedView === 'mobile';
                      const Icon = isMob ? Smartphone : Monitor;
                      return (
                        <button
                          key={proj.id}
                          type="button"
                          onClick={() => {
                            onSelectProject(proj.id);
                            setPocMenuOpen(false);
                          }}
                          className={`w-full px-2.5 py-2 rounded-lg text-left flex items-center justify-between gap-2 transition cursor-pointer ${
                            active
                              ? 'bg-white/[0.09] text-zinc-100'
                              : 'text-zinc-400 hover:bg-white/[0.05] hover:text-zinc-200'
                          }`}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <Icon className="w-3.5 h-3.5 text-zinc-500 shrink-0" />
                            <div className="min-w-0">
                              <div className="text-xs font-medium truncate">{proj.clientName}</div>
                              <div className="text-[10.5px] text-zinc-500 truncate">
                                {latestBp?.integration || proj.sector}
                              </div>
                            </div>
                          </div>
                          {active && <Check className="w-3.5 h-3.5 text-zinc-100 shrink-0" />}
                        </button>
                      );
                    })}
                  </div>
                  <div className="mt-1 pt-1 px-1 border-t border-white/[0.08]">
                    <button
                      type="button"
                      onClick={() => {
                        setPocMenuOpen(false);
                        onOpenNewPoc();
                      }}
                      className="w-full px-2.5 py-2 rounded-lg text-left flex items-center gap-2 text-xs font-medium text-zinc-200 hover:bg-white/[0.08] transition cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Yeni Tasarım</span>
                    </button>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>

        {/* Version Dropdown */}
        <div ref={versionRef} className="relative shrink-0">
          <button
            type="button"
            onClick={() => setVersionMenuOpen((v) => !v)}
            className="h-6 px-1.5 rounded-md bg-white/[0.05] hover:bg-white/[0.09] border border-white/[0.08] text-[10.5px] font-mono text-zinc-300 flex items-center gap-0.5 transition cursor-pointer tabular-nums"
            title="Sürüm geçmişi"
          >
            <span>v{activeVersion.versionNumber}</span>
            <ChevronDown className="w-2.5 h-2.5 text-zinc-500" />
          </button>

          <AnimatePresence>
            {versionMenuOpen && (
              <motion.div
                initial={{ opacity: 0, y: 4, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 4, scale: 0.98 }}
                transition={{ duration: 0.14 }}
                className="fixed sm:absolute left-2 right-2 sm:left-0 sm:right-auto top-13 sm:top-full sm:mt-1.5 sm:w-60 rounded-lg bg-[#141417] border border-white/[0.16] ring-1 ring-black/60 shadow-2xl shadow-black/90 py-1 z-50"
              >
                <div className="px-2.5 py-1 text-[10px] font-medium uppercase tracking-wider text-zinc-500">
                  Sürümler
                </div>
                <div className="max-h-60 overflow-y-auto">
                  {versions
                    .slice()
                    .reverse()
                    .map((ver) => {
                      const active = ver.id === activeVersion.id;
                      return (
                        <button
                          key={ver.id}
                          type="button"
                          onClick={() => {
                            onSelectVersion(ver.id);
                            setVersionMenuOpen(false);
                          }}
                          className={`w-full px-2.5 py-1.5 text-left flex items-center justify-between gap-2 text-xs transition cursor-pointer ${
                            active
                              ? 'bg-white/[0.08] text-zinc-100'
                              : 'text-zinc-400 hover:bg-white/[0.04] hover:text-zinc-200'
                          }`}
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="font-mono text-[11px] text-zinc-500 tabular-nums shrink-0">
                              v{ver.versionNumber}
                            </span>
                            <span className="truncate">{ver.label}</span>
                          </div>
                          {active && <Check className="w-3 h-3 text-zinc-100 shrink-0" />}
                        </button>
                      );
                    })}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>

      {/* Center: Compact Segmented Toggle (hidden on phone; mobile renders full-bleed) */}
      <div className="hidden md:flex shrink-0 items-center p-0.5 rounded-lg bg-[#141417] border border-white/[0.08]">
        {VIEW_MODES.map((m) => {
          const active = viewMode === m.id;
          return (
            <button
              key={m.id}
              type="button"
              onClick={() => onViewModeChange(m.id)}
              className={`relative px-2 sm:px-2.5 py-1 rounded-md text-[11px] font-medium transition cursor-pointer whitespace-nowrap ${
                active ? 'text-zinc-100' : 'text-zinc-500 hover:text-zinc-300'
              }`}
            >
              {active && (
                <motion.span
                  layoutId="header-view-segment"
                  transition={{ type: 'spring', stiffness: 520, damping: 38 }}
                  className="absolute inset-0 rounded-md bg-white/[0.1] border border-white/[0.08]"
                />
              )}
              <span className="relative z-10">{m.label}</span>
            </button>
          );
        })}
      </div>

      {/* Right: Compact Action Cluster (never clips) */}
      <div className="shrink-0 flex items-center gap-1 justify-end">
        {/* Gemini inline trigger */}
        <div ref={geminiRef} className="relative">
          <button
            type="button"
            onClick={() => {
              setTestState(null);
              setGeminiPopoverOpen((o) => !o);
            }}
            className="h-7 px-2 rounded-md bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.08] text-[11px] font-medium text-zinc-300 hover:text-zinc-100 flex items-center gap-1.5 transition cursor-pointer"
            title={isLiveGemini ? 'Gemini bağlı' : 'Gemini API bağla'}
          >
            <span
              className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                isGenerating
                  ? 'bg-emerald-400 animate-ping'
                  : isLiveGemini
                    ? 'bg-emerald-400'
                    : 'bg-zinc-500'
              }`}
            />
            <span className="hidden lg:inline">Gemini</span>
          </button>

          <AnimatePresence>
            {geminiPopoverOpen && (
              <motion.div
                initial={{ opacity: 0, y: 4, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 4, scale: 0.98 }}
                transition={{ duration: 0.14 }}
                className="fixed sm:absolute left-2 right-2 sm:left-auto sm:right-0 top-13 sm:top-full sm:mt-1.5 sm:w-76 rounded-xl bg-[#141417] border border-white/[0.16] ring-1 ring-black/60 shadow-2xl shadow-black/90 p-3.5 z-50"
              >
                <div className="flex items-center justify-between mb-2.5">
                  <div className="flex items-center gap-2">
                    <span
                      className={`w-1.5 h-1.5 rounded-full ${
                        isLiveGemini ? 'bg-emerald-400' : 'bg-zinc-500'
                      }`}
                    />
                    <span className="text-xs font-semibold text-zinc-100">
                      {hasServerKey && !geminiApiKey
                        ? 'Sunucu anahtarı aktif'
                        : isLiveGemini
                          ? 'Gemini bağlı'
                          : 'Gemini bağla'}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setGeminiPopoverOpen(false)}
                    className="p-0.5 text-zinc-500 hover:text-zinc-200 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="space-y-2.5">
                  <input
                    type="password"
                    value={keyDraft}
                    onChange={(e) => {
                      setKeyDraft(e.target.value);
                      setTestState(null);
                    }}
                    placeholder={hasServerKey ? 'Sunucu anahtarı aktif' : 'AIzaSy...'}
                    className="w-full px-2.5 py-2 rounded-lg bg-[#09090b] border border-white/[0.1] text-xs font-mono text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:border-white/30"
                  />

                  <select
                    value={modelDraft}
                    onChange={(e) => setModelDraft(e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded-lg bg-[#09090b] border border-white/[0.1] text-xs font-sans text-zinc-200 focus:outline-none focus:border-white/30"
                  >
                    {MODELS.map((m) => (
                      <option key={m.id} value={m.id} className="bg-zinc-900">
                        {m.label}
                      </option>
                    ))}
                  </select>

                  <div>
                    <div className="text-[10.5px] text-zinc-500 mb-1">Kalite / Düşünme</div>
                    <div className="grid grid-cols-3 gap-1 p-0.5 rounded-lg bg-[#09090b] border border-white/[0.1]">
                      {THINKING_LEVELS.map((lvl) => {
                        const active = thinkingDraft === lvl.id;
                        return (
                          <button
                            key={lvl.id}
                            type="button"
                            onClick={() => {
                              setThinkingDraft(lvl.id);
                              onUpdateGemini(keyDraft.trim(), modelDraft, lvl.id);
                            }}
                            className={`py-1 rounded-md text-[11px] font-medium transition cursor-pointer ${
                              active
                                ? 'bg-white/[0.12] text-zinc-100'
                                : 'text-zinc-500 hover:text-zinc-300'
                            }`}
                          >
                            {lvl.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => void handleConnectGemini()}
                      disabled={testing || (!keyDraft.trim() && !hasServerKey)}
                      className="flex-1 h-8 rounded-lg bg-zinc-100 hover:bg-white disabled:bg-zinc-800 disabled:text-zinc-500 text-zinc-950 text-xs font-semibold flex items-center justify-center gap-1.5 transition cursor-pointer disabled:cursor-not-allowed"
                    >
                      {testing && <Loader2 className="w-3 h-3 animate-spin" />}
                      <span>Bağla &amp; Test Et</span>
                    </button>
                    {geminiApiKey && (
                      <button
                        type="button"
                        onClick={() => {
                          setKeyDraft('');
                          onUpdateGemini('', modelDraft, thinkingDraft);
                          setTestState(null);
                        }}
                        className="h-8 px-2.5 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] text-[11px] text-zinc-400 hover:text-zinc-200 transition cursor-pointer"
                      >
                        Temizle
                      </button>
                    )}
                  </div>

                  {testState && (
                    <div
                      className={`flex items-center gap-1.5 text-[11px] ${
                        testState.ok ? 'text-emerald-400' : 'text-rose-400'
                      }`}
                    >
                      {testState.ok ? (
                        <Check className="w-3 h-3 shrink-0" />
                      ) : (
                        <AlertCircle className="w-3 h-3 shrink-0" />
                      )}
                      <span className="truncate">{testState.text}</span>
                    </div>
                  )}

                  <div className="pt-2 border-t border-white/[0.06] flex items-center justify-between gap-2 text-[10.5px]">
                    <span className="text-zinc-500 font-mono truncate">
                      veya .env → GEMINI_API_KEY=...
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setGeminiPopoverOpen(false);
                        onOpenSettings();
                      }}
                      className="shrink-0 text-zinc-300 hover:text-white font-medium transition cursor-pointer"
                    >
                      Ayarlar →
                    </button>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Art-Director Polish Trigger */}
        <button
          type="button"
          onClick={onPolishDesign}
          disabled={isGenerating}
          className="h-7 px-2 rounded-md bg-white/[0.04] hover:bg-white/[0.1] border border-white/[0.08] text-[11px] font-medium text-zinc-200 hover:text-white flex items-center gap-1 transition cursor-pointer disabled:opacity-40 shrink-0"
          title="Tasarımı Parlat (Art-Director)"
        >
          <Sparkles className="w-3 h-3 shrink-0" />
          <span className="hidden xl:inline">Parlat</span>
        </button>

        {/* Live Design Panel Toggle (desktop only; mobile uses bottom tab bar) */}
        <button
          type="button"
          onClick={onToggleDesignPanel}
          className={`hidden md:flex h-7 w-7 items-center justify-center rounded-md transition cursor-pointer ${
            designPanelOpen
              ? 'bg-white/[0.12] text-zinc-100'
              : 'text-zinc-400 hover:text-zinc-100 hover:bg-white/[0.06]'
          }`}
          title="Tasarım Paneli"
        >
          <SlidersHorizontal className="w-3.5 h-3.5" />
        </button>

        {/* Live HTML Code Editor Toggle (desktop only) */}
        <button
          type="button"
          onClick={onToggleCode}
          className={`hidden md:flex h-7 w-7 items-center justify-center rounded-md transition cursor-pointer ${
            showCode
              ? 'bg-white/[0.12] text-zinc-100'
              : 'text-zinc-400 hover:text-zinc-100 hover:bg-white/[0.06]'
          }`}
          title="Kod Editörü"
        >
          <Code2 className="w-3.5 h-3.5" />
        </button>

        <button
          type="button"
          onClick={onToggleFullscreen}
          className="hidden md:flex h-7 w-7 items-center justify-center rounded-md text-zinc-400 hover:text-zinc-100 hover:bg-white/[0.06] transition cursor-pointer"
          title="Sunum Modu"
        >
          {isFullscreen ? (
            <Minimize2 className="w-3.5 h-3.5" />
          ) : (
            <Maximize2 className="w-3.5 h-3.5" />
          )}
        </button>

        <button
          type="button"
          onClick={onOpenSettings}
          className="relative hidden sm:flex h-7 w-7 items-center justify-center rounded-md text-zinc-400 hover:text-zinc-100 hover:bg-white/[0.06] transition cursor-pointer"
          title="Ayarlar"
        >
          <Settings className="w-3.5 h-3.5" />
          {firebaseConnected && (
            <span className="absolute top-1.5 right-1.5 w-1.5 h-1.5 rounded-full bg-emerald-400" />
          )}
        </button>

        <button
          type="button"
          onClick={onOpenExport}
          className="h-7 px-2.5 ml-0.5 rounded-md bg-white hover:bg-zinc-200 text-zinc-950 font-semibold text-[11.5px] transition active:scale-[0.98] cursor-pointer shrink-0"
        >
          Üret
        </button>
      </div>
    </header>
  );
}
