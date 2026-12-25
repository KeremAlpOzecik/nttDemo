import React, { useCallback, useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  CheckCircle2,
  Code2,
  Columns2,
  Layers,
  Maximize2,
  Minimize2,
  Monitor,
  Smartphone,
  Sparkles,
} from 'lucide-react';
import type { AppBlueprint, ViewMode } from '../../types/studio';
import { DesktopFrame, MobileFrame } from './DeviceFrame';
import { DynamicAppRenderer } from './DynamicAppRenderer';
import { SandboxIframe } from './SandboxIframe';

export interface PreviewStageProps {
  blueprint: AppBlueprint;
  viewMode: ViewMode;
  onViewModeChange: (m: ViewMode) => void;
  isFullscreen: boolean;
  onToggleFullscreen: () => void;
  isGenerating?: boolean;
  onSelfHealError?: (errorMsg: string) => void;
  onQuickApproveExport?: () => void;
}

export const PreviewStage: React.FC<PreviewStageProps> = ({
  blueprint,
  viewMode,
  onViewModeChange,
  isFullscreen,
  onToggleFullscreen,
  isGenerating = false,
  onSelfHealError,
  onQuickApproveExport,
}) => {
  const [activePageId, setActivePageId] = useState<string>(blueprint.pages[0]?.id || '');
  const [refreshSeed, setRefreshSeed] = useState(0);
  const [customRowsByPage, setCustomRowsByPage] = useState<
    Record<string, Record<string, string | number>[]>
  >({});
  const [dismissedAlertIds, setDismissedAlertIds] = useState<string[]>([]);
  const [overrideSandbox, setOverrideSandbox] = useState<boolean | null>(null);

  // Sync activePageId if blueprint changes pages
  useEffect(() => {
    if (!blueprint.pages.some((p) => p.id === activePageId)) {
      setActivePageId(blueprint.pages[0]?.id || '');
    }
  }, [activePageId, blueprint.pages]);

  // Reset sandbox override when blueprint changes render mode
  useEffect(() => {
    setOverrideSandbox(null);
  }, [blueprint.renderMode, blueprint.customHtmlOverlay]);

  // Reset live added rows if switching to a completely different client app
  useEffect(() => {
    setCustomRowsByPage({});
    setDismissedAlertIds([]);
  }, [blueprint.appName]);

  // Escape exits fullscreen presentation
  useEffect(() => {
    if (!isFullscreen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onToggleFullscreen();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isFullscreen, onToggleFullscreen]);

  const handleAddRow = useCallback((pageId: string, row: Record<string, string | number>) => {
    setCustomRowsByPage((prev) => ({
      ...prev,
      [pageId]: [row, ...(prev[pageId] || [])],
    }));
  }, []);

  const handleDismissAlert = useCallback((alertId: string) => {
    setDismissedAlertIds((prev) => (prev.includes(alertId) ? prev : [...prev, alertId]));
  }, []);

  const hasSandboxHtml = Boolean(blueprint.customHtmlOverlay && blueprint.customHtmlOverlay.trim());
  const useSandbox =
    hasSandboxHtml &&
    (overrideSandbox !== null ? overrideSandbox : blueprint.renderMode === 'sandbox');

  const isDark = blueprint.theme.mode === 'dark';

  const renderViewportContent = (mode: 'desktop' | 'mobile') => {
    if (useSandbox && blueprint.customHtmlOverlay) {
      return (
        <SandboxIframe
          key={`sb-${mode}-${refreshSeed}`}
          html={blueprint.customHtmlOverlay}
          title={`${blueprint.appName} Sandbox`}
          onError={onSelfHealError}
        />
      );
    }

    return (
      <DynamicAppRenderer
        key={`dyn-${mode}-${refreshSeed}`}
        blueprint={blueprint}
        mode={mode}
        splitCompact={viewMode === 'split' && mode === 'desktop'}
        activePageId={activePageId}
        onPageChange={setActivePageId}
        customRowsByPage={customRowsByPage}
        onAddRow={handleAddRow}
        dismissedAlertIds={dismissedAlertIds}
        onDismissAlert={handleDismissAlert}
      />
    );
  };

  return (
    <div
      className={`flex flex-col overflow-hidden ${
        isFullscreen
          ? 'fixed inset-0 z-50 bg-[#050814] p-4'
          : 'relative h-full w-full'
      }`}
    >
      {/* Executive Preview Toolbar */}
      <div className="mb-3 flex shrink-0 flex-wrap items-center justify-between gap-2 rounded-2xl border border-white/10 bg-slate-900/75 px-3 py-2 shadow-lg backdrop-blur-xl">
        {/* Left: Client & Mode Indicator */}
        <div className="flex min-w-0 items-center gap-2.5">
          <div className="flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 text-[10px] font-semibold text-emerald-300">
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-400" />
            Canlı Önizleme
          </div>
          <span className="hidden truncate text-xs font-medium text-slate-300 md:inline">
            {blueprint.appName}
          </span>
          {hasSandboxHtml && (
            <div className="flex items-center rounded-lg border border-white/10 bg-white/[0.04] p-0.5">
              <button
                type="button"
                onClick={() => setOverrideSandbox(false)}
                className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[10px] font-medium transition-all ${
                  !useSandbox
                    ? 'bg-indigo-600 text-white'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Layers className="h-3 w-3" />
                Blueprint
              </button>
              <button
                type="button"
                onClick={() => setOverrideSandbox(true)}
                className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[10px] font-medium transition-all ${
                  useSandbox
                    ? 'bg-indigo-600 text-white'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Code2 className="h-3 w-3" />
                HTML
              </button>
            </div>
          )}
        </div>

        {/* Center: View Mode Segmented Control */}
        <div className="flex items-center rounded-xl border border-white/10 bg-slate-950/70 p-0.5">
          {(
            [
              { id: 'desktop' as ViewMode, label: 'Masaüstü', icon: Monitor },
              { id: 'mobile' as ViewMode, label: 'Mobil', icon: Smartphone },
              { id: 'split' as ViewMode, label: 'İkisi Yan Yana', icon: Columns2 },
            ]
          ).map((item) => {
            const Icon = item.icon;
            const active = viewMode === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onViewModeChange(item.id)}
                className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-[11px] font-semibold transition-all ${
                  active
                    ? 'bg-gradient-to-r from-indigo-500 to-cyan-500 text-white shadow-md'
                    : 'text-slate-400 hover:text-slate-100'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">{item.label}</span>
              </button>
            );
          })}
        </div>

        {/* Right: Actions */}
        <div className="flex items-center gap-2">
          {onQuickApproveExport && (
            <button
              type="button"
              onClick={onQuickApproveExport}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-[11px] font-semibold transition-all ${
                isFullscreen
                  ? 'bg-emerald-500 text-white shadow-lg shadow-emerald-500/30 hover:bg-emerald-400'
                  : 'border border-emerald-500/35 bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/25'
              }`}
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              <span>Onayla & Üret</span>
            </button>
          )}
          <button
            type="button"
            onClick={onToggleFullscreen}
            title={isFullscreen ? 'Tam Ekrandan Çık (ESC)' : 'Tam Ekran Sunum'}
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.05] px-2.5 py-1.5 text-[11px] font-medium text-slate-200 transition-colors hover:bg-white/[0.12]"
          >
            {isFullscreen ? (
              <>
                <Minimize2 className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Çık</span>
              </>
            ) : (
              <>
                <Maximize2 className="h-3.5 w-3.5" />
                <span className="hidden lg:inline">Tam Ekran Sunum</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Stage Area */}
      <div className="relative min-h-0 flex-1 overflow-hidden rounded-2xl border border-white/[0.07] bg-gradient-to-br from-slate-950/90 via-[#070B16] to-slate-950/90 p-3">
        {/* Subtle Dot Matrix Background */}
        <div
          className="pointer-events-none absolute inset-0 opacity-[0.18]"
          style={{
            backgroundImage: 'radial-gradient(rgba(148,163,184,0.35) 1px, transparent 1px)',
            backgroundSize: '20px 20px',
          }}
        />

        <div className="relative z-10 h-full w-full">
          {viewMode === 'desktop' && (
            <DesktopFrame
              domain={blueprint.domainPreview}
              isDark={isDark}
              onRefresh={() => setRefreshSeed((s) => s + 1)}
            >
              {renderViewportContent('desktop')}
            </DesktopFrame>
          )}

          {viewMode === 'mobile' && (
            <MobileFrame isDark={isDark} scale="normal">
              {renderViewportContent('mobile')}
            </MobileFrame>
          )}

          {viewMode === 'split' && (
            <div className="flex h-full w-full flex-col gap-3 overflow-auto xl:flex-row">
              <div className="min-h-[460px] min-w-0 flex-1">
                <DesktopFrame
                  domain={blueprint.domainPreview}
                  isDark={isDark}
                  onRefresh={() => setRefreshSeed((s) => s + 1)}
                >
                  {renderViewportContent('desktop')}
                </DesktopFrame>
              </div>
              <div className="flex shrink-0 items-center justify-center xl:w-[324px]">
                <MobileFrame isDark={isDark} scale="split">
                  {renderViewportContent('mobile')}
                </MobileFrame>
              </div>
            </div>
          )}
        </div>

        {/* Live AI Generating Shimmer Overlay */}
        <AnimatePresence>
          {isGenerating && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 z-30 flex items-center justify-center bg-slate-950/60 backdrop-blur-[3px]"
            >
              <motion.div
                initial={{ scale: 0.94, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 0.96, opacity: 0 }}
                className="flex items-center gap-3 rounded-2xl border border-indigo-400/40 bg-slate-900/95 px-5 py-3.5 shadow-2xl shadow-indigo-500/20"
              >
                <div className="relative flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-cyan-500">
                  <Sparkles className="h-4 w-4 animate-pulse text-white" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-white">
                    Tasarım canlı güncelleniyor...
                  </p>
                  <p className="text-[11px] text-slate-400">
                    Revizyon masaüstü ve mobil görünüme uygulanıyor
                  </p>
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
};

export default PreviewStage;
