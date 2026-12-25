import { useEffect, useMemo, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Code2,
  Copy,
  FileCode2,
  FolderOpen,
  HardDriveDownload,
  Loader2,
  Rocket,
  Terminal,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import type { AppBlueprint, FirebaseConfig } from '../types/studio';
import { generateProductionWebApp } from '../templates/codeGenerator';
import {
  detectRuntimeMode,
  invokeExportWebApp,
  invokeOpenFolderInExplorer,
  type RuntimeMode,
} from '../services/tauriBridge';

interface ExportModalProps {
  open: boolean;
  onClose: () => void;
  blueprint: AppBlueprint;
  firebaseConfig: FirebaseConfig | null;
  defaultExportDir: string;
}

function slugify(name: string): string {
  return name
    .toLocaleLowerCase('tr-TR')
    .replace(/ı/g, 'i')
    .replace(/ğ/g, 'g')
    .replace(/ü/g, 'u')
    .replace(/ş/g, 's')
    .replace(/ö/g, 'o')
    .replace(/ç/g, 'c')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'musteri-web-app';
}

function highlightLine(line: string): React.ReactNode {
  if (line.trim().startsWith('//') || line.trim().startsWith('/*') || line.trim().startsWith('*')) {
    return <span className="text-slate-500 italic">{line}</span>;
  }

  const tokens = line.split(
    /(\b(?:import|export|from|const|let|var|function|return|default|interface|type|async|await|if|else|true|false|null)\b|"[^"]*"|'[^']*'|`[^`]*`)/g
  );

  return tokens.map((tok, i) => {
    if (!tok) return null;
    if (
      /^(import|export|from|const|let|var|function|return|default|interface|type|async|await|if|else)$/.test(
        tok
      )
    ) {
      return (
        <span key={i} className="text-indigo-300 font-medium">
          {tok}
        </span>
      );
    }
    if (/^(true|false|null)$/.test(tok)) {
      return (
        <span key={i} className="text-amber-300">
          {tok}
        </span>
      );
    }
    if (
      (tok.startsWith('"') && tok.endsWith('"')) ||
      (tok.startsWith("'") && tok.endsWith("'")) ||
      (tok.startsWith('`') && tok.endsWith('`'))
    ) {
      return (
        <span key={i} className="text-emerald-300">
          {tok}
        </span>
      );
    }
    return <span key={i}>{tok}</span>;
  });
}

export function ExportModal({
  open,
  onClose,
  blueprint,
  firebaseConfig,
  defaultExportDir,
}: ExportModalProps) {
  const [targetDir, setTargetDir] = useState(defaultExportDir || 'C:\\PitchForgeExports');
  const [projectSlug, setProjectSlug] = useState(slugify(blueprint.clientName || blueprint.appName));
  const [selectedFile, setSelectedFile] = useState<string>('');
  const [exporting, setExporting] = useState(false);
  const [exportResult, setExportResult] = useState<{
    outputPath: string;
    filesWritten: number;
  } | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);
  const [copiedCmd, setCopiedCmd] = useState<string | null>(null);
  const [runtimeMode, setRuntimeMode] = useState<RuntimeMode>('browser');

  useEffect(() => {
    void detectRuntimeMode().then(setRuntimeMode);
  }, []);

  const generatedFiles = useMemo(() => {
    if (!open) return {};
    return generateProductionWebApp(blueprint, firebaseConfig);
  }, [open, blueprint, firebaseConfig]);

  const filePaths = useMemo(() => {
    const priorityOrder = [
      'src/App.tsx',
      'src/blueprint.ts',
      'src/firebase.ts',
      'package.json',
      'README.md',
    ];
    return Object.keys(generatedFiles).sort((a, b) => {
      const aDot = a.startsWith('.');
      const bDot = b.startsWith('.');
      if (aDot !== bDot) return aDot ? 1 : -1;
      const aIdx = priorityOrder.indexOf(a);
      const bIdx = priorityOrder.indexOf(b);
      if (aIdx !== -1 && bIdx !== -1) return aIdx - bIdx;
      if (aIdx !== -1) return -1;
      if (bIdx !== -1) return 1;
      return a.localeCompare(b);
    });
  }, [generatedFiles]);

  useEffect(() => {
    if (open) {
      setTargetDir(defaultExportDir || 'C:\\PitchForgeExports');
      setProjectSlug(slugify(blueprint.clientName || blueprint.appName));
      setExportResult(null);
      setExportError(null);
      const preferredDefault =
        filePaths.includes('src/App.tsx')
          ? 'src/App.tsx'
          : filePaths.includes('README.md')
            ? 'README.md'
            : filePaths[0] ?? '';
      setSelectedFile((prev) =>
        prev && filePaths.includes(prev) ? prev : preferredDefault
      );
    }
  }, [open, defaultExportDir, blueprint.clientName, blueprint.appName, filePaths]);

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  const handleExport = async () => {
    setExporting(true);
    setExportError(null);
    try {
      const res = await invokeExportWebApp({
        targetDir: targetDir.trim() || 'C:\\PitchForgeExports',
        projectSlug: slugify(projectSlug),
        files: generatedFiles,
      });
      setExportResult(res);
    } catch (err) {
      setExportError(err instanceof Error ? err.message : 'Dışa aktarma sırasında hata oluştu.');
    } finally {
      setExporting(false);
    }
  };

  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedCmd(id);
      setTimeout(() => setCopiedCmd(null), 1600);
    } catch {
      // Ignore clipboard error
    }
  };

  const activeContent = selectedFile ? generatedFiles[selectedFile] ?? '' : '';
  const activeLines = useMemo(() => activeContent.split('\n'), [activeContent]);
  const supportsDiskExport = runtimeMode === 'tauri' || runtimeMode === 'local-bridge';

  const devCmd = `Set-Location "${targetDir}\\${slugify(projectSlug)}"; npm.cmd install; npm.cmd run dev`;
  const deployCmd = `npm.cmd run build; npx.cmd firebase deploy`;

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-black/75 backdrop-blur-sm"
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 12 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-5xl h-[86vh] rounded-2xl glass-panel border border-slate-700/80 shadow-2xl shadow-black/70 overflow-hidden flex flex-col"
          >
            {/* Header */}
            <div className="shrink-0 px-5 py-3.5 border-b border-slate-800/80 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="h-9 w-9 rounded-xl bg-emerald-500/15 border border-emerald-500/35 flex items-center justify-center text-emerald-300 shrink-0">
                  <Rocket className="w-4.5 h-4.5" />
                </div>
                <div className="min-w-0">
                  <h2 className="font-display font-bold text-base text-white truncate">
                    Onayla &amp; Gerçek Web Uygulamasını Üret
                  </h2>
                  <p className="text-xs text-slate-400 truncate">
                    {blueprint.clientName} · {filePaths.length} üretim dosyası (React + Vite + Tailwind + Firebase)
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Target Path Controls */}
            <div className="shrink-0 px-5 py-3 bg-slate-950/60 border-b border-slate-800/70 grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
              <div className="md:col-span-5">
                <label className="block text-[10.5px] font-semibold uppercase tracking-wider text-slate-400 mb-1">
                  Hedef Klasör
                </label>
                <input
                  type="text"
                  value={targetDir}
                  onChange={(e) => setTargetDir(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700/80 text-xs font-mono text-slate-100 focus:outline-none focus:border-emerald-500/60"
                />
              </div>
              <div className="md:col-span-4">
                <label className="block text-[10.5px] font-semibold uppercase tracking-wider text-slate-400 mb-1">
                  Proje Klasör Adı (Slug)
                </label>
                <input
                  type="text"
                  value={projectSlug}
                  onChange={(e) => setProjectSlug(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700/80 text-xs font-mono text-slate-100 focus:outline-none focus:border-emerald-500/60"
                />
              </div>
              <div className="md:col-span-3 flex gap-2">
                <button
                  type="button"
                  onClick={handleExport}
                  disabled={exporting}
                  className="flex-1 h-9 px-3 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-slate-950 font-bold text-xs flex items-center justify-center gap-1.5 shadow-lg shadow-emerald-500/20 disabled:opacity-60 transition cursor-pointer"
                >
                  {exporting ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <HardDriveDownload className="w-3.5 h-3.5" />
                  )}
                  <span>{supportsDiskExport ? 'Uygulamayı Diske Üret' : 'Paketi İndir'}</span>
                </button>
              </div>
            </div>

            {/* Export Result Banner */}
            {(exportResult || exportError) && (
              <div
                className={`shrink-0 mx-5 mt-3 px-4 py-2.5 rounded-xl border flex flex-wrap items-center justify-between gap-3 text-xs ${
                  exportError
                    ? 'bg-rose-500/12 border-rose-500/35 text-rose-200'
                    : 'bg-emerald-500/12 border-emerald-500/35 text-emerald-200'
                }`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  {exportError ? (
                    <span>{exportError}</span>
                  ) : (
                    <span className="truncate">
                      <strong>{exportResult?.filesWritten} dosya</strong> başarıyla üretildi:{' '}
                      <code className="font-mono text-[11px] bg-black/25 px-1.5 py-0.5 rounded">
                        {exportResult?.outputPath}
                      </code>
                    </span>
                  )}
                </div>
                {exportResult && supportsDiskExport && (
                  <button
                    type="button"
                    onClick={() => void invokeOpenFolderInExplorer(exportResult.outputPath)}
                    className="px-3 py-1 rounded-lg bg-emerald-500/25 hover:bg-emerald-500/35 border border-emerald-400/40 text-emerald-100 font-semibold flex items-center gap-1.5 cursor-pointer"
                  >
                    <FolderOpen className="w-3.5 h-3.5" />
                    Klasörü Aç
                  </button>
                )}
              </div>
            )}

            {/* Main Split: File Tree + Code Viewer */}
            <div className="flex-1 min-h-0 flex overflow-hidden mt-3 mx-5 mb-3 rounded-xl border border-slate-800/90 bg-[#050810]">
              {/* File tree */}
              <div className="w-60 shrink-0 border-r border-slate-800/80 bg-slate-950/70 flex flex-col">
                <div className="px-3 py-2.5 border-b border-slate-800/70 flex items-center gap-2 text-[10.5px] font-semibold uppercase tracking-wider text-slate-400">
                  <Code2 className="w-3.5 h-3.5 text-cyan-400" />
                  Proje Dosyaları
                </div>
                <div className="flex-1 overflow-y-auto p-2 space-y-0.5">
                  {filePaths.map((path) => {
                    const active = path === selectedFile;
                    return (
                      <button
                        key={path}
                        type="button"
                        onClick={() => setSelectedFile(path)}
                        className={`w-full text-left px-2.5 py-1.5 rounded-lg text-[11.5px] font-mono flex items-center gap-2 transition cursor-pointer ${
                          active
                            ? 'bg-indigo-500/20 text-indigo-200 border border-indigo-500/35'
                            : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/50 border border-transparent'
                        }`}
                      >
                        <FileCode2 className="w-3.5 h-3.5 shrink-0 opacity-75" />
                        <span className="truncate">{path}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Code viewer */}
              <div className="flex-1 min-w-0 flex flex-col">
                <div className="shrink-0 px-3.5 py-2 border-b border-slate-800/80 bg-slate-900/50 flex items-center justify-between">
                  <span className="text-[11.5px] font-mono text-slate-300 truncate">
                    {selectedFile}
                  </span>
                  <button
                    type="button"
                    onClick={() => void handleCopy('file', activeContent)}
                    className="text-[11px] text-slate-400 hover:text-white flex items-center gap-1 cursor-pointer"
                  >
                    {copiedCmd === 'file' ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-400" />
                        <span className="text-emerald-300">Kopyalandı</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>Kodu Kopyala</span>
                      </>
                    )}
                  </button>
                </div>
                <div className="flex-1 overflow-auto p-3.5 font-mono text-[11.5px] leading-relaxed text-slate-200">
                  <table className="w-full border-collapse">
                    <tbody>
                      {activeLines.map((line, idx) => (
                        <tr key={idx} className="hover:bg-slate-800/30">
                          <td className="pr-4 select-none text-right text-slate-600 w-9 align-top">
                            {idx + 1}
                          </td>
                          <td className="whitespace-pre">{highlightLine(line)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>

            {/* CLI Quick Deploy Footer */}
            <div className="shrink-0 px-5 pb-4 grid grid-cols-1 md:grid-cols-2 gap-2.5">
              {[
                { id: 'dev', label: 'Yerel Çalıştırma (PowerShell)', cmd: devCmd },
                { id: 'deploy', label: 'Firebase Hosting Yayınla (PowerShell)', cmd: deployCmd },
              ].map((item) => (
                <div
                  key={item.id}
                  className="px-3 py-2 rounded-xl bg-slate-950/80 border border-slate-800 flex items-center justify-between gap-2"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <Terminal className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                    <div className="min-w-0">
                      <div className="text-[9.5px] uppercase tracking-wider text-slate-500 font-semibold">
                        {item.label}
                      </div>
                      <code className="block text-[11px] font-mono text-slate-300 truncate">
                        {item.cmd}
                      </code>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleCopy(item.id, item.cmd)}
                    className="shrink-0 p-1.5 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-white transition cursor-pointer"
                    title="Komutu kopyala"
                  >
                    {copiedCmd === item.id ? (
                      <Check className="w-3.5 h-3.5 text-emerald-400" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                  </button>
                </div>
              ))}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
