import { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Copy,
  FileCode2,
  FolderOpen,
  Loader2,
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
  return (
    name
      .toLocaleLowerCase('tr-TR')
      .replace(/ı/g, 'i')
      .replace(/ğ/g, 'g')
      .replace(/ü/g, 'u')
      .replace(/ş/g, 's')
      .replace(/ö/g, 'o')
      .replace(/ç/g, 'c')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'musteri-web-app'
  );
}

function highlightLine(line: string): React.ReactNode {
  if (line.trim().startsWith('//') || line.trim().startsWith('/*') || line.trim().startsWith('*')) {
    return <span className="text-zinc-500 italic">{line}</span>;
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
        <span key={i} className="text-zinc-100 font-medium">
          {tok}
        </span>
      );
    }
    if (/^(true|false|null)$/.test(tok)) {
      return (
        <span key={i} className="text-zinc-400">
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
        <span key={i} className="text-emerald-400/90">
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
      const preferredDefault = filePaths.includes('src/App.tsx')
        ? 'src/App.tsx'
        : filePaths.includes('README.md')
          ? 'README.md'
          : filePaths[0] ?? '';
      setSelectedFile((prev) => (prev && filePaths.includes(prev) ? prev : preferredDefault));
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
      setExportError(err instanceof Error ? err.message : 'Dışa aktarma hatası.');
    } finally {
      setExporting(false);
    }
  };

  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedCmd(id);
      setTimeout(() => setCopiedCmd(null), 1500);
    } catch {
      // Ignore clipboard failure
    }
  };

  const activeContent = selectedFile ? generatedFiles[selectedFile] ?? '' : '';
  const activeLines = useMemo(() => activeContent.split('\n'), [activeContent]);
  const supportsDiskExport = runtimeMode === 'tauri' || runtimeMode === 'local-bridge';

  const slug = slugify(projectSlug);
  const devCmd = supportsDiskExport
    ? `Set-Location "${targetDir}\\${slug}"; npm.cmd install; npm.cmd run dev`
    : `unzip ${slug}-web-app.zip -d ${slug} && cd ${slug} && npm install && npm run dev`;
  const deployCmd = supportsDiskExport
    ? `npm.cmd run build; npx.cmd firebase deploy`
    : `npm run build && npx firebase deploy`;

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-xs"
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.98, y: 6 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.98, y: 6 }}
            transition={{ duration: 0.16 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-5xl h-[84vh] rounded-xl bg-[#111113] border border-white/[0.1] shadow-2xl shadow-black/80 overflow-hidden flex flex-col"
          >
            {/* Header */}
            <div className="shrink-0 px-5 py-3.5 border-b border-white/[0.08] flex items-center justify-between gap-3">
              <div className="flex items-baseline gap-2.5 min-w-0">
                <h2 className="text-sm font-semibold text-zinc-100 truncate">
                  {blueprint.clientName}
                </h2>
                <span className="text-xs text-zinc-500 font-mono tabular-nums shrink-0">
                  {filePaths.length} dosya
                </span>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="p-1 rounded-md text-zinc-500 hover:text-zinc-200 hover:bg-white/[0.06] transition cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Target Controls */}
            <div className="shrink-0 px-5 py-3 bg-[#0e0e10] border-b border-white/[0.08] grid grid-cols-1 md:grid-cols-12 gap-2.5 items-end">
              {supportsDiskExport && (
                <div className="md:col-span-5">
                  <label className="block text-[10.5px] text-zinc-500 mb-1">Hedef Klasör</label>
                  <input
                    type="text"
                    value={targetDir}
                    onChange={(e) => setTargetDir(e.target.value)}
                    className="w-full px-3 py-1.5 rounded-lg bg-[#09090b] border border-white/[0.1] text-xs font-mono text-zinc-100 focus:outline-none focus:border-white/30"
                  />
                </div>
              )}
              <div className={supportsDiskExport ? 'md:col-span-4' : 'md:col-span-9'}>
                <label className="block text-[10.5px] text-zinc-500 mb-1">Proje Klasörü</label>
                <input
                  type="text"
                  value={projectSlug}
                  onChange={(e) => setProjectSlug(e.target.value)}
                  className="w-full px-3 py-1.5 rounded-lg bg-[#09090b] border border-white/[0.1] text-xs font-mono text-zinc-100 focus:outline-none focus:border-white/30"
                />
              </div>
              <div className="md:col-span-3">
                <button
                  type="button"
                  onClick={() => void handleExport()}
                  disabled={exporting}
                  className="w-full h-[30px] px-3 rounded-lg bg-white hover:bg-zinc-200 disabled:opacity-50 text-zinc-950 font-semibold text-xs flex items-center justify-center gap-1.5 transition cursor-pointer"
                >
                  {exporting && <Loader2 className="w-3 h-3 animate-spin" />}
                  <span>{supportsDiskExport ? 'Diske Üret' : 'ZIP İndir'}</span>
                </button>
              </div>
            </div>

            {/* Result Banner */}
            {(exportResult || exportError) && (
              <div
                className={`shrink-0 mx-5 mt-3 px-3.5 py-2 rounded-lg border flex flex-wrap items-center justify-between gap-2 text-xs ${
                  exportError
                    ? 'bg-rose-500/10 border-rose-500/25 text-rose-300'
                    : 'bg-emerald-500/10 border-emerald-500/25 text-emerald-300'
                }`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <Check className="w-3.5 h-3.5 shrink-0" />
                  {exportError ? (
                    <span>{exportError}</span>
                  ) : (
                    <span className="truncate font-mono text-[11px]">
                      {exportResult?.filesWritten} dosya → {exportResult?.outputPath}
                    </span>
                  )}
                </div>
                {exportResult && supportsDiskExport && (
                  <button
                    type="button"
                    onClick={() => void invokeOpenFolderInExplorer(exportResult.outputPath)}
                    className="px-2.5 py-1 rounded-md bg-white/[0.08] hover:bg-white/[0.14] text-zinc-100 text-[11px] font-medium flex items-center gap-1.5 cursor-pointer"
                  >
                    <FolderOpen className="w-3 h-3" />
                    Aç
                  </button>
                )}
              </div>
            )}

            {/* File Tree + Code Viewer */}
            <div className="flex-1 min-h-0 flex overflow-hidden mt-3 mx-5 mb-3 rounded-lg border border-white/[0.08] bg-[#09090b]">
              <div className="w-56 shrink-0 border-r border-white/[0.08] bg-[#0e0e10] overflow-y-auto p-2 space-y-0.5">
                {filePaths.map((path) => {
                  const active = path === selectedFile;
                  return (
                    <button
                      key={path}
                      type="button"
                      onClick={() => setSelectedFile(path)}
                      className={`w-full text-left px-2.5 py-1.5 rounded-md text-[11.5px] font-mono flex items-center gap-2 transition cursor-pointer ${
                        active
                          ? 'bg-white/[0.09] text-zinc-100'
                          : 'text-zinc-500 hover:text-zinc-200 hover:bg-white/[0.04]'
                      }`}
                    >
                      <FileCode2 className="w-3.5 h-3.5 shrink-0 opacity-70" />
                      <span className="truncate">{path}</span>
                    </button>
                  );
                })}
              </div>

              <div className="flex-1 min-w-0 flex flex-col">
                <div className="shrink-0 px-3.5 py-2 border-b border-white/[0.08] flex items-center justify-between">
                  <span className="text-[11.5px] font-mono text-zinc-400 truncate">
                    {selectedFile}
                  </span>
                  <button
                    type="button"
                    onClick={() => void handleCopy('file', activeContent)}
                    className="text-[11px] text-zinc-500 hover:text-zinc-200 flex items-center gap-1 cursor-pointer"
                  >
                    {copiedCmd === 'file' ? (
                      <Check className="w-3 h-3 text-emerald-400" />
                    ) : (
                      <Copy className="w-3 h-3" />
                    )}
                    <span>{copiedCmd === 'file' ? 'Kopyalandı' : 'Kopyala'}</span>
                  </button>
                </div>
                <div className="flex-1 overflow-auto p-3.5 font-mono text-[11.5px] leading-relaxed text-zinc-300">
                  <table className="w-full border-collapse">
                    <tbody>
                      {activeLines.map((line, idx) => (
                        <tr key={idx} className="hover:bg-white/[0.02]">
                          <td className="pr-4 select-none text-right text-zinc-600 w-9 align-top tabular-nums">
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

            {/* Quick Run Commands */}
            <div className="shrink-0 px-5 pb-4 grid grid-cols-1 md:grid-cols-2 gap-2.5">
              {[
                {
                  id: 'dev',
                  label: supportsDiskExport ? 'PowerShell · Çalıştır' : 'ZIP Çıkar & Çalıştır',
                  cmd: devCmd,
                },
                {
                  id: 'deploy',
                  label: supportsDiskExport ? 'PowerShell · Firebase' : 'Firebase Yayınla',
                  cmd: deployCmd,
                },
              ].map((item) => (
                <div
                  key={item.id}
                  className="px-3 py-2 rounded-lg bg-[#09090b] border border-white/[0.08] flex items-center justify-between gap-2"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <Terminal className="w-3.5 h-3.5 text-zinc-500 shrink-0" />
                    <div className="min-w-0">
                      <div className="text-[9.5px] uppercase tracking-wider text-zinc-600 font-medium">
                        {item.label}
                      </div>
                      <code className="block text-[11px] font-mono text-zinc-300 truncate">
                        {item.cmd}
                      </code>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleCopy(item.id, item.cmd)}
                    className="shrink-0 p-1.5 rounded-md hover:bg-white/[0.06] text-zinc-500 hover:text-zinc-200 transition cursor-pointer"
                    title="Kopyala"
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
