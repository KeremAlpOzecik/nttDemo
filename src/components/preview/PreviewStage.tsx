import React, { useCallback, useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Code2, Columns2, Layers, Loader2, Monitor, Smartphone, X } from 'lucide-react';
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
}) => {
  const [activePageId, setActivePageId] = useState<string>(blueprint.pages[0]?.id || '');
  const [refreshSeed, setRefreshSeed] = useState(0);
  const [customRowsByPage, setCustomRowsByPage] = useState<
    Record<string, Record<string, string | number>[]>
  >({});
  const [dismissedAlertIds, setDismissedAlertIds] = useState<string[]>([]);
  const [overrideSandbox, setOverrideSandbox] = useState<boolean | null>(null);

  useEffect(() => {
    if (!blueprint.pages.some((p) => p.id === activePageId)) {
      setActivePageId(blueprint.pages[0]?.id || '');
    }
  }, [activePageId, blueprint.pages]);

  useEffect(() => {
    setOverrideSandbox(null);
  }, [blueprint.renderMode, blueprint.customHtmlOverlay]);

  useEffect(() => {
    setCustomRowsByPage({});
    setDismissedAlertIds([]);
  }, [blueprint.appName]);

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
          title={blueprint.appName}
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

      {/* Unobtrusive Blueprint / HTML switch ONLY when customHtmlOverlay exists */}
      {hasSandboxHtml && (
        <div
          className={`absolute z-30 flex items-center rounded-lg border border-white/[0.1] bg-[#111113]/90 p-0.5 backdrop-blur-md ${
            isFullscreen ? 'left-6 top-6' : 'right-4 top-4'
          }`}
        >
          <button
            type="button"
            onClick={() => setOverrideSandbox(false)}
            className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[10px] font-medium transition-colors ${
              !useSandbox ? 'bg-white/[0.14] text-white' : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <Layers className="h-3 w-3" />
            Blueprint
          </button>
          <button
            type="button"
            onClick={() => setOverrideSandbox(true)}
            className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[10px] font-medium transition-colors ${
              useSandbox ? 'bg-white/[0.14] text-white' : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <Code2 className="h-3 w-3" />
            HTML
          </button>
        </div>
      )}

      {/* Clean Obsidian Stage */}
      <div className="relative min-h-0 flex-1 overflow-hidden bg-[#09090b] p-3">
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
              <div className="flex shrink-0 items-center justify-center xl:w-[320px]">
                <MobileFrame isDark={isDark} scale="split">
                  {renderViewportContent('mobile')}
                </MobileFrame>
              </div>
            </div>
          )}
        </div>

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
                className="flex items-center gap-2.5 rounded-full border border-white/[0.12] bg-[#111113]/95 px-4 py-2 text-xs font-medium text-zinc-100 shadow-2xl"
              >
                <Loader2 className="h-3.5 w-3.5 animate-spin text-zinc-300" />
                <span>Güncelleniyor...</span>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
};

export default PreviewStage;
