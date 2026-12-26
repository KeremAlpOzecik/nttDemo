import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { AlertTriangle, Check, Columns2, Loader2, Monitor, Smartphone, X } from 'lucide-react';
import type { AppBlueprint, ViewMode } from '../../types/studio';
import { DesktopFrame, MobileFrame } from './DeviceFrame';
import { DynamicAppRenderer } from './DynamicAppRenderer';
import {
  SandboxIframe,
  type LayoutAuditResult,
  type PreviewDesignOverrides,
} from './SandboxIframe';

export interface PreviewStageProps {
  blueprint: AppBlueprint;
  viewMode: ViewMode;
  onViewModeChange: (m: ViewMode) => void;
  isFullscreen: boolean;
  onToggleFullscreen: () => void;
  isGenerating?: boolean;
  onSelfHealError?: (errorMsg: string) => void;
  onQuickApproveExport?: () => void;
  designOverrides?: PreviewDesignOverrides;
  showCode?: boolean;
  onDirectHtmlChange?: (newHtml: string) => void;
  onAutoFixResponsive?: () => void;
}

function hashHtml(input: string): string {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return `${(h >>> 0).toString(36)}-${input.length}`;
}

export const PreviewStage: React.FC<PreviewStageProps> = ({
  blueprint,
  viewMode,
  onViewModeChange,
  isFullscreen,
  onToggleFullscreen,
  isGenerating = false,
  onSelfHealError,
  designOverrides,
  showCode = false,
  onDirectHtmlChange,
  onAutoFixResponsive,
}) => {
  const [activePageId, setActivePageId] = useState<string>(blueprint.pages[0]?.id || '');
  const [refreshSeed, setRefreshSeed] = useState(0);
  const [customRowsByPage, setCustomRowsByPage] = useState<
    Record<string, Record<string, string | number>[]>
  >({});
  const [dismissedAlertIds, setDismissedAlertIds] = useState<string[]>([]);
  const [layoutAudit, setLayoutAudit] = useState<LayoutAuditResult>({
    hasOverflow: false,
    overflowPx: 0,
  });
  const [draftHtml, setDraftHtml] = useState<string>(blueprint.customHtmlOverlay || '');
  const [codeApplied, setCodeApplied] = useState(false);
  const [isMobileViewport, setIsMobileViewport] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.matchMedia('(max-width: 767px)').matches : false
  );

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mq = window.matchMedia('(max-width: 767px)');
    const sync = () => setIsMobileViewport(mq.matches);
    sync();
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, []);

  useEffect(() => {
    if (!blueprint.pages.some((p) => p.id === activePageId)) {
      setActivePageId(blueprint.pages[0]?.id || '');
    }
  }, [activePageId, blueprint.pages]);

  useEffect(() => {
    setCustomRowsByPage({});
    setDismissedAlertIds([]);
  }, [blueprint.appName]);

  useEffect(() => {
    setDraftHtml(blueprint.customHtmlOverlay || '');
    setLayoutAudit({ hasOverflow: false, overflowPx: 0 });
  }, [blueprint.customHtmlOverlay, viewMode]);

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

  const handleLayoutAudit = useCallback((audit: LayoutAuditResult) => {
    setLayoutAudit((prev) => {
      if (prev.hasOverflow === audit.hasOverflow && prev.overflowPx === audit.overflowPx) {
        return prev;
      }
      return audit;
    });
  }, []);

  const handleApplyHtml = () => {
    onDirectHtmlChange?.(draftHtml);
    setCodeApplied(true);
    setTimeout(() => setCodeApplied(false), 1800);
  };

  const hasSandboxHtml = Boolean(blueprint.customHtmlOverlay && blueprint.customHtmlOverlay.trim());
  const useSandbox = hasSandboxHtml && blueprint.renderMode !== 'blueprint';
  const htmlKey = useMemo(
    () => (blueprint.customHtmlOverlay ? hashHtml(blueprint.customHtmlOverlay) : 'empty'),
    [blueprint.customHtmlOverlay]
  );

  const isDark =
    designOverrides?.themeMode === 'dark'
      ? true
      : designOverrides?.themeMode === 'light'
        ? false
        : blueprint.theme.mode === 'dark';

  const isDirty = draftHtml !== (blueprint.customHtmlOverlay || '');

  const renderViewportContent = (mode: 'desktop' | 'mobile') => {
    if (useSandbox && blueprint.customHtmlOverlay) {
      return (
        <SandboxIframe
          key={`sb-${mode}-${refreshSeed}-${htmlKey}`}
          html={blueprint.customHtmlOverlay}
          title={blueprint.appName}
          designOverrides={designOverrides}
          onError={onSelfHealError}
          onLayoutAudit={mode === 'mobile' || viewMode !== 'split' ? handleLayoutAudit : undefined}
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
      className={
        isFullscreen
          ? 'fixed inset-0 z-50 flex flex-col bg-[#09090b] p-4'
          : 'relative flex h-full w-full flex-col overflow-hidden'
      }
    >
      {/* Floating minimal controls ONLY in fullscreen mode */}
      {isFullscreen && (
        <div className="absolute right-6 top-6 z-40 flex items-center gap-1.5 rounded-full border border-white/[0.1] bg-[#111113]/95 p-1 shadow-xl backdrop-blur-md">
          {(
            [
              { id: 'desktop' as ViewMode, label: 'Web', icon: Monitor },
              { id: 'mobile' as ViewMode, label: 'Mobil', icon: Smartphone },
              { id: 'split' as ViewMode, label: 'Yan Yana', icon: Columns2 },
            ]
          ).map((item) => {
            const Icon = item.icon;
            const active = viewMode === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onViewModeChange(item.id)}
                className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-medium transition-colors ${
                  active
                    ? 'bg-white text-zinc-950'
                    : 'text-zinc-400 hover:text-zinc-100'
                }`}
              >
                <Icon className="h-3 w-3" />
                <span>{item.label}</span>
              </button>
            );
          })}
          <span className="mx-0.5 h-3.5 w-px bg-white/[0.1]" />
          <button
            type="button"
            onClick={onToggleFullscreen}
            title="Çıkış (ESC)"
            className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-medium text-zinc-300 transition-colors hover:bg-white/[0.08] hover:text-white"
          >
            <X className="h-3 w-3" />
            <span>Çıkış</span>
          </button>
        </div>
      )}

      {/* Clean Obsidian Stage or Live Code Editor */}
      <div
        className={`relative min-h-0 flex-1 overflow-hidden bg-[#09090b] ${
          isMobileViewport && !showCode ? 'p-0' : 'p-3'
        }`}
      >
        {showCode ? (
          <div className="flex h-full w-full flex-col overflow-hidden rounded-xl border border-white/[0.08] bg-[#0e0e11]">
            <div className="flex h-10 shrink-0 items-center justify-between border-b border-white/[0.08] bg-[#111114] px-3.5">
              <div className="flex items-center gap-2 text-xs">
                <span className="font-mono font-medium text-zinc-200">index.html</span>
                <span className="text-[11px] text-zinc-500 tabular-nums">
                  {draftHtml.split('\n').length} satır
                </span>
                {isDirty && (
                  <span className="rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-medium text-amber-300">
                    Değiştirildi
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={handleApplyHtml}
                disabled={!isDirty && !codeApplied}
                className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1 text-xs font-medium transition-colors ${
                  codeApplied
                    ? 'bg-emerald-500 text-zinc-950'
                    : isDirty
                      ? 'bg-white text-zinc-950 hover:bg-zinc-200'
                      : 'cursor-not-allowed bg-white/[0.06] text-zinc-500'
                }`}
              >
                {codeApplied ? (
                  <>
                    <Check className="h-3.5 w-3.5" />
                    Uygulandı
                  </>
                ) : (
                  'Uygula'
                )}
              </button>
            </div>
            <textarea
              value={draftHtml}
              onChange={(e) => setDraftHtml(e.target.value)}
              spellCheck={false}
              placeholder="HTML5 + CSS3 + JS kodunu buraya yapıştırın veya düzenleyin..."
              className="min-h-0 flex-1 resize-none bg-[#0b0b0e] p-4 font-mono text-[12px] leading-relaxed text-zinc-200 outline-none placeholder:text-zinc-600"
            />
          </div>
        ) : isMobileViewport ? (
          /* Real mobile phone viewport: full-bleed native preview, zero nested bezel */
          <div className="relative z-10 h-full w-full overflow-hidden bg-[#09090b]">
            {renderViewportContent('mobile')}
          </div>
        ) : (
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
                <div className="flex shrink-0 items-center justify-center xl:w-[336px]">
                  <MobileFrame isDark={isDark} scale="split">
                    {renderViewportContent('mobile')}
                  </MobileFrame>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Unobtrusive Overflow Auto-Fix Pill */}
        <AnimatePresence>
          {!showCode && !isFullscreen && layoutAudit.hasOverflow && onAutoFixResponsive && (
            <motion.button
              type="button"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 8 }}
              onClick={onAutoFixResponsive}
              className={`absolute z-30 inline-flex items-center gap-1.5 rounded-full border border-amber-500/35 bg-[#16130d]/95 font-medium text-amber-200 shadow-2xl backdrop-blur-md transition-colors hover:border-amber-400/60 hover:bg-[#1f1a10] ${
                isMobileViewport
                  ? 'bottom-3 right-3 px-3 py-1.5 text-[11px]'
                  : 'bottom-5 right-5 px-3.5 py-2 text-[11px]'
              }`}
            >
              <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-400" />
              <span>Taşma algılandı · Mobil Uyumu Düzelt</span>
            </motion.button>
          )}
        </AnimatePresence>

        {/* Minimal Generating Indicator */}
        <AnimatePresence>
          {isGenerating && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 z-30 flex items-center justify-center bg-black/45 backdrop-blur-[2px]"
            >
              <motion.div
                initial={{ scale: 0.96, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 0.96, opacity: 0 }}
                className={`flex items-center gap-2.5 rounded-full border border-white/[0.12] bg-[#111113]/95 font-medium text-zinc-100 shadow-2xl ${
                  isMobileViewport ? 'px-3.5 py-1.5 text-[11px]' : 'px-4 py-2 text-xs'
                }`}
              >
                <Loader2 className="h-3.5 w-3.5 animate-spin text-zinc-300" />
                <span>POC güncelleniyor...</span>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
};

export default PreviewStage;
