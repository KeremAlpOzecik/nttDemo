import React, { useEffect, useMemo, useRef } from 'react';

interface SandboxIframeProps {
  html: string;
  title?: string;
  onError?: (errorMessage: string) => void;
}

const ERROR_REPORTER_SCRIPT = `<script>
(function() {
  function report(msg) {
    try {
      window.parent.postMessage({ source: 'pitchforge-sandbox', type: 'error', message: String(msg || 'Bilinmeyen sandbox hatası') }, '*');
    } catch (_) {}
  }
  window.addEventListener('error', function(e) {
    report(e.message || (e.error && e.error.message) || 'Runtime error');
  });
  window.addEventListener('unhandledrejection', function(e) {
    var reason = e.reason;
    report(reason && reason.message ? reason.message : String(reason || 'Unhandled promise rejection'));
  });
})();
</script>`;

export const SandboxIframe: React.FC<SandboxIframeProps> = ({
  html,
  title = 'PitchForge POC',
  onError,
}) => {
  const iframeRef = useRef<HTMLIFrameElement | null>(null);

  const srcDoc = useMemo(() => {
    const trimmed = html.trim();
    if (!trimmed) return '';
    if (trimmed.toLowerCase().includes('<head>')) {
      return trimmed.replace(/<head>/i, `<head>${ERROR_REPORTER_SCRIPT}`);
    }
    if (trimmed.toLowerCase().includes('<html')) {
      return trimmed.replace(/<html[^>]*>/i, (m) => `${m}<head>${ERROR_REPORTER_SCRIPT}</head>`);
    }
    return `<!DOCTYPE html><html lang="tr"><head><meta charset="UTF-8" /><meta name="viewport" content="width=device-width, initial-scale=1.0" />${ERROR_REPORTER_SCRIPT}<style>html,body{height:100%;margin:0;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Inter,sans-serif;}</style></head><body>${trimmed}</body></html>`;
  }, [html]);

  useEffect(() => {
    if (!onError) return;
    const handler = (event: MessageEvent) => {
      if (event.source !== iframeRef.current?.contentWindow) return;
      const data = event.data;
      if (data && data.source === 'pitchforge-sandbox' && data.type === 'error') {
        onError(String(data.message || 'Sandbox çalışma zamanı hatası'));
      }
    };
    window.addEventListener('message', handler);
    return () => window.removeEventListener('message', handler);
  }, [onError]);

  return (
    <iframe
      ref={iframeRef}
      title={title}
      sandbox="allow-scripts"
      srcDoc={srcDoc}
      className="block h-full w-full border-0 bg-white"
    />
  );
};
