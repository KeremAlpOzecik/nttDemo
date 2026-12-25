import React, { useEffect, useMemo, useRef } from 'react';

export interface PreviewDesignOverrides {
  primary?: string;
  themeMode?: 'default' | 'dark' | 'light';
  radiusPx?: number | null;
  fontFamily?: 'system' | 'sans' | 'serif' | 'mono';
}

export interface LayoutAuditResult {
  hasOverflow: boolean;
  overflowPx: number;
}

interface SandboxIframeProps {
  html: string;
  title?: string;
  designOverrides?: PreviewDesignOverrides;
  onError?: (errorMessage: string) => void;
  onLayoutAudit?: (audit: LayoutAuditResult) => void;
}

const RESPONSIVE_GUARD_CSS = `<style id="tasarlayantt-guard">
*, *::before, *::after { box-sizing: border-box; }
html, body { max-width: 100vw !important; overflow-x: hidden !important; }
img, svg, canvas, video { max-width: 100%; }
table { max-width: 100%; }
@media (max-width: 540px) {
  aside, nav.sidebar, .sidebar, [class*="sidebar"] {
    width: 100% !important;
    min-width: 0 !important;
    max-width: 100% !important;
    height: auto !important;
    position: static !important;
    border-right: 0 !important;
  }
  .layout, .app-shell, .shell, .dashboard-layout, .main-layout, .with-sidebar {
    flex-direction: column !important;
    grid-template-columns: 1fr !important;
  }
  .kpi-grid, .stats-grid, .metrics-grid, .cards-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr)) !important;
  }
  .sku-grid, .product-grid, .feature-grid, .two-col, .grid-2, .grid-3, .grid-4 {
    grid-template-columns: 1fr !important;
  }
  .table-wrap, .table-container {
    overflow-x: auto !important;
    max-width: 100% !important;
  }
  .drawer, .panel-right {
    max-width: 100% !important;
  }
}
</style>`;

const RUNTIME_SCRIPT = `<style id="tasarlayantt-live-overrides"></style>
<script>
(function() {
  var FONT_STACKS = {
    system: "-apple-system, BlinkMacSystemFont, 'Segoe UI', Inter, Roboto, sans-serif",
    sans: "'Inter', 'Plus Jakarta Sans', 'Segoe UI', Helvetica, Arial, sans-serif",
    serif: "Georgia, Cambria, 'Times New Roman', Times, serif",
    mono: "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace"
  };

  function reportError(msg) {
    try {
      window.parent.postMessage({ source: 'pitchforge-sandbox', type: 'error', message: String(msg || 'Bilinmeyen sandbox hatası') }, '*');
    } catch (_) {}
  }

  function applyOverrides(ov) {
    var styleEl = document.getElementById('tasarlayantt-live-overrides');
    if (!styleEl) return;
    if (!ov || typeof ov !== 'object') {
      styleEl.textContent = '';
      return;
    }
    var rules = [];
    var rootVars = [];
    if (ov.primary && /^#[0-9a-fA-F]{3,8}$/.test(ov.primary)) {
      rootVars.push('--primary: ' + ov.primary + ' !important;');
      rootVars.push('--brand: ' + ov.primary + ' !important;');
      rootVars.push('--brand-primary: ' + ov.primary + ' !important;');
      rootVars.push('--sap-blue: ' + ov.primary + ' !important;');
      rootVars.push('--accent-primary: ' + ov.primary + ' !important;');
      rootVars.push('--primary-soft: color-mix(in srgb, ' + ov.primary + ' 14%, transparent) !important;');
    }
    if (ov.themeMode === 'dark') {
      rootVars.push('--bg: #0b0b0f !important;');
      rootVars.push('--surface: #141418 !important;');
      rootVars.push('--surface-2: #1c1c22 !important;');
      rootVars.push('--border: rgba(255,255,255,0.10) !important;');
      rootVars.push('--text: #f4f4f5 !important;');
      rootVars.push('--muted: #a1a1aa !important;');
      rootVars.push('--dark: #09090b !important;');
      rules.push('html, body { background: #0b0b0f !important; color: #f4f4f5 !important; }');
      rules.push('.card, .sku-card, .job, .menu-item, .cart-row, .qr-card, .topbar, .tabbar, .bottom-nav, .bnav, .drawer, .modal, .sheet { background: #141418 !important; border-color: rgba(255,255,255,0.10) !important; color: #f4f4f5 !important; }');
      rules.push('input, select, textarea, .input { background: #0b0b0f !important; border-color: rgba(255,255,255,0.14) !important; color: #f4f4f5 !important; }');
    } else if (ov.themeMode === 'light') {
      rootVars.push('--bg: #f8fafc !important;');
      rootVars.push('--surface: #ffffff !important;');
      rootVars.push('--surface-2: #f1f5f9 !important;');
      rootVars.push('--border: #e2e8f0 !important;');
      rootVars.push('--text: #0f172a !important;');
      rootVars.push('--muted: #64748b !important;');
      rules.push('html, body { background: #f8fafc !important; color: #0f172a !important; }');
    }
    if (typeof ov.radiusPx === 'number' && !isNaN(ov.radiusPx)) {
      var px = Math.max(0, Math.min(28, Math.round(ov.radiusPx)));
      rootVars.push('--radius: ' + px + 'px !important;');
      rules.push('.card, .sku-card, .job, .menu-item, .cart-row, .qr-card, .loyalty-card, .camp-card, .modal { border-radius: ' + px + 'px !important; }');
      rules.push('.btn, .cta, .input, .opt-btn, .filter-pill { border-radius: ' + Math.max(0, Math.round(px * 0.72)) + 'px !important; }');
    }
    if (ov.fontFamily && FONT_STACKS[ov.fontFamily]) {
      rules.push('html, body, button, input, select, textarea { font-family: ' + FONT_STACKS[ov.fontFamily] + ' !important; }');
    }
    if (rootVars.length) {
      rules.unshift(':root { ' + rootVars.join(' ') + ' }');
    }
    styleEl.textContent = rules.join('\\n');
  }

  function runLayoutAudit() {
    try {
      var overflow = Math.max(0, Math.round(document.documentElement.scrollWidth - window.innerWidth));
      window.parent.postMessage({
        source: 'tasarlayantt-sandbox',
        type: 'tasarlayantt-layout-audit',
        hasOverflow: overflow > 10,
        overflowPx: overflow
      }, '*');
    } catch (_) {}
  }

  window.addEventListener('error', function(e) {
    reportError(e.message || (e.error && e.error.message) || 'Runtime error');
  });
  window.addEventListener('unhandledrejection', function(e) {
    var reason = e.reason;
    reportError(reason && reason.message ? reason.message : String(reason || 'Unhandled promise rejection'));
  });
  window.addEventListener('message', function(e) {
    if (e.data && e.data.type === 'tasarlayantt-style-override') {
      applyOverrides(e.data.overrides);
      setTimeout(runLayoutAudit, 80);
    }
  });

  var auditTimer = null;
  function scheduleAudit(delay) {
    clearTimeout(auditTimer);
    auditTimer = setTimeout(runLayoutAudit, delay);
  }
  document.addEventListener('DOMContentLoaded', function() { scheduleAudit(350); });
  window.addEventListener('load', function() { scheduleAudit(350); });
  window.addEventListener('resize', function() { scheduleAudit(150); });
})();
</script>`;

export const SandboxIframe: React.FC<SandboxIframeProps> = ({
  html,
  title = 'TasarlayaNTT POC',
  designOverrides,
  onError,
  onLayoutAudit,
}) => {
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const overridesRef = useRef<PreviewDesignOverrides | undefined>(designOverrides);
  overridesRef.current = designOverrides;

  const srcDoc = useMemo(() => {
    const trimmed = html.trim();
    if (!trimmed) return '';
    const injection = `${RESPONSIVE_GUARD_CSS}${RUNTIME_SCRIPT}`;
    if (/<\/head>/i.test(trimmed)) {
      return trimmed.replace(/<\/head>/i, `${injection}</head>`);
    }
    if (/<head>/i.test(trimmed)) {
      return trimmed.replace(/<head>/i, `<head>${injection}`);
    }
    if (/<html[^>]*>/i.test(trimmed)) {
      return trimmed.replace(/<html[^>]*>/i, (m) => `${m}<head>${injection}</head>`);
    }
    return `<!DOCTYPE html><html lang="tr"><head><meta charset="UTF-8" /><meta name="viewport" content="width=device-width, initial-scale=1.0" />${injection}<style>html,body{height:100%;margin:0;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Inter,sans-serif;}</style></head><body>${trimmed}</body></html>`;
  }, [html]);

  // Listen for runtime errors and layout overflow audits from this exact iframe
  useEffect(() => {
    if (!onError && !onLayoutAudit) return;
    const handler = (event: MessageEvent) => {
      if (event.source !== iframeRef.current?.contentWindow) return;
      const data = event.data;
      if (!data || typeof data !== 'object') return;
      if (onError && data.source === 'pitchforge-sandbox' && data.type === 'error') {
        onError(String(data.message || 'Sandbox çalışma zamanı hatası'));
      }
      if (onLayoutAudit && data.type === 'tasarlayantt-layout-audit') {
        onLayoutAudit({
          hasOverflow: Boolean(data.hasOverflow),
          overflowPx: Number(data.overflowPx || 0),
        });
      }
    };
    window.addEventListener('message', handler);
    return () => window.removeEventListener('message', handler);
  }, [onError, onLayoutAudit]);

  // Push 0-ms live style overrides whenever they change
  useEffect(() => {
    const win = iframeRef.current?.contentWindow;
    if (!win) return;
    win.postMessage({ type: 'tasarlayantt-style-override', overrides: designOverrides || null }, '*');
  }, [designOverrides]);

  const handleLoad = () => {
    const win = iframeRef.current?.contentWindow;
    if (!win || !overridesRef.current) return;
    win.postMessage({ type: 'tasarlayantt-style-override', overrides: overridesRef.current }, '*');
  };

  return (
    <iframe
      ref={iframeRef}
      title={title}
      sandbox="allow-scripts"
      srcDoc={srcDoc}
      onLoad={handleLoad}
      className="block h-full w-full border-0 bg-white"
    />
  );
};
