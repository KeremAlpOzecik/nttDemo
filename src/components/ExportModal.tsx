import { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Copy,
  FileCode2,
  FolderOpen,
  Loader2,
  Sparkles,
  Terminal,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import type { AppBlueprint, FirebaseConfig } from '../types/studio';
import {
  generateProductionWebApp,
  type BackendStack,
  type FrontendStack,
} from '../templates/codeGenerator';
import {
  detectRuntimeMode,
  invokeAiExportFiles,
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
  geminiApiKey?: string;
  geminiModel?: string;
  hasServerKey?: boolean;
}

const FRONTEND_STACKS: Array<{ id: FrontendStack; label: string }> = [
  { id: 'react', label: 'React' },
  { id: 'angular', label: 'Angular' },
  { id: 'vue', label: 'Vue' },
  { id: 'nextjs', label: 'Next.js' },
  { id: 'flutter', label: 'Flutter' },
];

const BACKEND_STACKS: Array<{ id: BackendStack; label: string }> = [
  { id: 'none', label: 'Yok' },
  { id: 'java-spring', label: 'Java Spring' },
  { id: 'dotnet', label: '.NET 8' },
  { id: 'nodejs', label: 'Node.js' },
  { id: 'sap-cap', label: 'SAP CAP' },
];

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
    /(\b(?:import|export|from|const|let|var|function|return|default|interface|type|async|await|if|else|true|false|null|public|class|private|void|package|using|namespace|final)\b|"[^"]*"|'[^']*'|`[^`]*`)/g
  );

  return tokens.map((tok, i) => {
    if (!tok) return null;
    if (
      /^(import|export|from|const|let|var|function|return|default|interface|type|async|await|if|else|public|class|private|void|package|using|namespace|final)$/.test(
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

function pickPrimaryFile(paths: string[]): string {
  const candidates = [
    'src/App.tsx',
    'frontend/src/App.tsx',
    'src/app/app.component.ts',
    'frontend/src/app/app.component.ts',
    'src/App.vue',
    'frontend/src/App.vue',
    'src/app/page.tsx',
    'frontend/src/app/page.tsx',
    'lib/main.dart',
    'frontend/lib/main.dart',
    'README.md',
  ];
  for (const c of candidates) {
    if (paths.includes(c)) return c;
  }
  return paths[0] ?? '';
}

export function ExportModal({
  open,
  onClose,
  blueprint,
  firebaseConfig,
  defaultExportDir,
  geminiApiKey = '',
  geminiModel = 'gemini-4-neon',
  hasServerKey = false,
}: ExportModalProps) {
  const [frontend, setFrontend] = useState<FrontendStack>('react');
  const [backend, setBackend] = useState<BackendStack>('none');
  const [customPrompt, setCustomPrompt] = useState('');
  const [aiFiles, setAiFiles] = useState<Record<string, string>>({});
  const [aiLoading, setAiLoading] = useState(false);
  const [aiStatus, setAiStatus] = useState<{ ok: boolean; text: string } | null>(null);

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

  const baseFiles = useMemo(() => {
    if (!open) return {};
    return generateProductionWebApp(blueprint, {
      frontend,
      backend,
      customPrompt: customPrompt.trim() || undefined,
      firebaseConfig,
    });
  }, [open, blueprint, frontend, backend, firebaseConfig]);

  const mergedFiles = useMemo(
    () => ({ ...baseFiles, ...aiFiles }),
    [baseFiles, aiFiles]
  );

  const filePaths = useMemo(() => {
    const aiSet = new Set(Object.keys(aiFiles));
    const handoffPriority = [
      'INTEGRATION.md',
      'src/App.tsx',
      'frontend/src/App.tsx',
      'src/services/dataService.ts',
      'frontend/src/services/dataService.ts',
      'src/services/sapODataAdapter.ts',
      'frontend/src/services/sapODataAdapter.ts',
    ];
    return Object.keys(mergedFiles).sort((a, b) => {
      const aAi = aiSet.has(a);
      const bAi = aiSet.has(b);
      if (aAi !== bAi) return aAi ? -1 : 1;
      const aP = handoffPriority.indexOf(a);
      const bP = handoffPriority.indexOf(b);
      if (aP !== -1 && bP !== -1) return aP - bP;
      if (aP !== -1) return -1;
      if (bP !== -1) return 1;
      const aDot = a.startsWith('.');
      const bDot = b.startsWith('.');
      if (aDot !== bDot) return aDot ? 1 : -1;
      return a.localeCompare(b);
    });
  }, [mergedFiles, aiFiles]);

  useEffect(() => {
    if (open) {
      setTargetDir(defaultExportDir || 'C:\\PitchForgeExports');
      setProjectSlug(slugify(blueprint.clientName || blueprint.appName));
      setExportResult(null);
      setExportError(null);
      setAiStatus(null);
    }
  }, [open, defaultExportDir, blueprint.clientName, blueprint.appName]);

  useEffect(() => {
    if (!open) return;
    setAiFiles({});
    setAiStatus(null);
  }, [frontend, backend, open]);

  useEffect(() => {
    if (!open) return;
    setSelectedFile((prev) => (prev && filePaths.includes(prev) ? prev : pickPrimaryFile(filePaths)));
  }, [open, filePaths]);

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

  const handleGenerateAiFiles = async () => {
    if (!customPrompt.trim() || aiLoading) return;
    setAiLoading(true);
    setAiStatus(null);
    try {
      const res = await invokeAiExportFiles({
        apiKey: geminiApiKey,
        model: geminiModel,
        appName: blueprint.appName,
        clientName: blueprint.clientName,
        integration: blueprint.integration,
        frontend,
        backend,
        customPrompt: customPrompt.trim(),
        existingFiles: Object.keys(baseFiles),
      });
      const addedKeys = Object.keys(res.files);
      setAiFiles((prev) => ({ ...prev, ...res.files }));
      if (addedKeys[0]) setSelectedFile(addedKeys[0]);
      setAiStatus({
        ok: true,
        text: `+${addedKeys.length} dosya eklendi · ${res.summary}`,
      });
    } catch (err) {
      setAiStatus({
        ok: false,
        text: err instanceof Error ? err.message : 'AI dosya üretimi başarısız.',
      });
    } finally {
      setAiLoading(false);
    }
  };

  const handleExport = async () => {
    setExporting(true);
    setExportError(null);
    try {
      const res = await invokeExportWebApp({
        targetDir: targetDir.trim() || 'C:\\PitchForgeExports',
        projectSlug: slugify(projectSlug),
        files: mergedFiles,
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

  const activeContent = selectedFile ? mergedFiles[selectedFile] ?? '' : '';
  const activeLines = useMemo(() => activeContent.split('\n'), [activeContent]);
  const supportsDiskExport = runtimeMode === 'tauri' || runtimeMode === 'local-bridge';
  const canUseAi = Boolean(geminiApiKey.trim() || hasServerKey);

  const slug = slugify(projectSlug);
  const feDir = backend === 'none' ? '' : 'frontend/';
  const feRun =
    frontend === 'flutter'
      ? `flutter pub get && flutter run`
      : frontend === 'angular'
        ? `npm install && npm start`
        : `npm install && npm run dev`;
  const devCmd = supportsDiskExport
    ? `Set-Location "${targetDir}\\${slug}${feDir ? `\\frontend` : ''}"; ${feRun.replace(/&&/g, ';').replace(/npm /g, 'npm.cmd ')}`
    : `unzip ${slug}-web-app.zip -d ${slug} && cd ${slug}${feDir ? '/frontend' : ''} && ${feRun}`;
  const backendCmd =
    backend === 'java-spring'
      ? `cd ${slug}/backend && mvn spring-boot:run`
      : backend === 'dotnet'
        ? `cd ${slug}/backend && dotnet run`
        : backend === 'sap-cap'
          ? `cd ${slug}/backend && npx cds watch`
          : backend === 'nodejs'
            ? `cd ${slug}/backend && npm install && npm run dev`
            : supportsDiskExport
              ? `npm.cmd run build; npx.cmd firebase deploy`
              : `npm run build && npx firebase deploy`;

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/75 backdrop-blur-xs"
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.98, y: 6 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.98, y: 6 }}
            transition={{ duration: 0.16 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-5xl h-[92dvh] sm:h-[88vh] pb-[env(safe-area-inset-bottom)] sm:pb-0 rounded-t-2xl sm:rounded-xl bg-[#111113] border border-white/[0.1] shadow-2xl shadow-black/80 overflow-hidden flex flex-col"
          >
            {/* Header */}
            <div className="shrink-0 px-5 py-3 border-b border-white/[0.08] flex items-center justify-between gap-3">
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

            {/* Multi-Stack Selector Strip */}
            <div className="shrink-0 px-3 sm:px-5 py-2 sm:py-2.5 bg-[#0e0e10] border-b border-white/[0.08] flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-x-5 gap-y-2">
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                <span className="text-[10px] font-medium uppercase tracking-wider text-zinc-500 mr-1 shrink-0">
                  Frontend
                </span>
                {FRONTEND_STACKS.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setFrontend(s.id)}
                    className={`shrink-0 px-2 py-1 rounded-md text-[11px] font-medium transition cursor-pointer ${
                      frontend === s.id
                        ? 'bg-white text-zinc-950'
                        : 'bg-white/[0.04] text-zinc-400 hover:text-zinc-200 hover:bg-white/[0.08]'
                    }`}
                  >
                    {s.label}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                <span className="text-[10px] font-medium uppercase tracking-wider text-zinc-500 mr-1 shrink-0">
                  Backend
                </span>
                {BACKEND_STACKS.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setBackend(s.id)}
                    className={`shrink-0 px-2 py-1 rounded-md text-[11px] font-medium transition cursor-pointer ${
                      backend === s.id
                        ? 'bg-white text-zinc-950'
                        : 'bg-white/[0.04] text-zinc-400 hover:text-zinc-200 hover:bg-white/[0.08]'
                    }`}
                  >
                    {s.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Custom AI Export Prompt Bar */}
            <div className="shrink-0 px-3 sm:px-5 py-2 sm:py-2.5 bg-[#111113] border-b border-white/[0.08] flex flex-col gap-1.5">
              <div className="flex items-center gap-1.5 flex-wrap">
                <button
                  type="button"
                  onClick={() =>
                    setCustomPrompt(
                      "Prototip HTML'ini seçili frontend framework'ünde temiz, modüler native bileşenlere ayır ve src/services/dataService.ts üzerinden veri okuyacak şekilde bağla; INTEGRATION.md dosyasını güncelle."
                    )
                  }
                  className="px-2 py-0.5 rounded-md bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.08] text-[10.5px] text-zinc-400 hover:text-zinc-200 transition cursor-pointer"
                >
                  Native Bileşenlere Ayır
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setCustomPrompt(
                      'Backend tarafına OAuth2/JWT güvenlik filtresi, OpenAPI Swagger ve SAP OData/BAPI servis katmanı ekle; INTEGRATION.md entegrasyon adımlarını güncelle.'
                    )
                  }
                  className="px-2 py-0.5 rounded-md bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.08] text-[10.5px] text-zinc-400 hover:text-zinc-200 transition cursor-pointer"
                >
                  SAP BAPI + JWT Servisleri
                </button>
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={customPrompt}
                  onChange={(e) => setCustomPrompt(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      void handleGenerateAiFiles();
                    }
                  }}
                  placeholder="Mimari/servis talebi yazın (ör. Java Spring Boot JWT + SAP BAPI servisi ve Swagger ekle)..."
                  className="flex-1 h-8 px-3 rounded-lg bg-[#09090b] border border-white/[0.1] text-xs text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:border-white/30"
                />
                <button
                  type="button"
                  onClick={() => void handleGenerateAiFiles()}
                  disabled={aiLoading || !customPrompt.trim() || !canUseAi}
                  title={!canUseAi ? 'Gemini API anahtarı gerekli' : 'AI ile özel dosyalar üret'}
                  className="h-8 px-3 rounded-lg bg-white/[0.08] hover:bg-white/[0.14] border border-white/[0.1] disabled:opacity-40 text-zinc-100 text-xs font-medium flex items-center gap-1.5 shrink-0 transition cursor-pointer disabled:cursor-not-allowed"
                >
                  {aiLoading ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Sparkles className="w-3.5 h-3.5" />
                  )}
                  <span>AI ile Üret</span>
                </button>
              </div>
              {aiStatus && (
                <div
                  className={`text-[11px] flex items-center gap-1.5 ${
                    aiStatus.ok ? 'text-emerald-400' : 'text-rose-400'
                  }`}
                >
                  <Check className="w-3 h-3 shrink-0" />
                  <span className="truncate">{aiStatus.text}</span>
                </div>
              )}
            </div>

            {/* Target Controls */}
            <div className="shrink-0 px-3 sm:px-5 py-2 sm:py-2.5 bg-[#0e0e10] border-b border-white/[0.08] grid grid-cols-1 md:grid-cols-12 gap-2.5 items-end">
              {supportsDiskExport && (
                <div className="md:col-span-5">
                  <label className="block text-[10px] text-zinc-500 mb-1">Hedef Klasör</label>
                  <input
                    type="text"
                    value={targetDir}
                    onChange={(e) => setTargetDir(e.target.value)}
                    className="w-full px-3 py-1.5 rounded-lg bg-[#09090b] border border-white/[0.1] text-xs font-mono text-zinc-100 focus:outline-none focus:border-white/30"
                  />
                </div>
              )}
              <div className={supportsDiskExport ? 'md:col-span-4' : 'md:col-span-9'}>
                <label className="block text-[10px] text-zinc-500 mb-1">Proje Klasörü</label>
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
                className={`shrink-0 mx-5 mt-2.5 px-3.5 py-2 rounded-lg border flex flex-wrap items-center justify-between gap-2 text-xs ${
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

            {/* File Tree + Code Viewer (stacked dropdown on mobile, split on desktop) */}
            <div className="flex-1 min-h-0 flex flex-col md:flex-row overflow-hidden mt-2 mx-3 sm:mx-5 mb-2 rounded-lg border border-white/[0.08] bg-[#09090b]">
              {/* Mobile compact file picker */}
              <div className="md:hidden shrink-0 px-2.5 py-2 border-b border-white/[0.08] bg-[#0e0e10]">
                <select
                  value={selectedFile}
                  onChange={(e) => setSelectedFile(e.target.value)}
                  className="w-full h-8 px-2.5 rounded-md bg-[#09090b] border border-white/[0.1] text-xs font-mono text-zinc-200 focus:outline-none focus:border-white/30"
                >
                  {filePaths.map((p) => (
                    <option key={p} value={p} className="bg-zinc-900">
                      {p === 'INTEGRATION.md'
                        ? `${p} (Handoff)`
                        : p in aiFiles
                          ? `${p} (AI)`
                          : p}
                    </option>
                  ))}
                </select>
              </div>

              {/* Desktop file tree */}
              <div className="hidden md:block w-60 shrink-0 border-r border-white/[0.08] bg-[#0e0e10] overflow-y-auto p-2 space-y-0.5">
                {filePaths.map((path) => {
                  const active = path === selectedFile;
                  const isAi = path in aiFiles;
                  const isHandoff = path === 'INTEGRATION.md';
                  return (
                    <button
                      key={path}
                      type="button"
                      onClick={() => setSelectedFile(path)}
                      className={`w-full text-left px-2 py-1.5 rounded-md text-[11px] font-mono flex items-center justify-between gap-1.5 transition cursor-pointer ${
                        active
                          ? 'bg-white/[0.09] text-zinc-100'
                          : 'text-zinc-500 hover:text-zinc-200 hover:bg-white/[0.04]'
                      }`}
                    >
                      <span className="flex items-center gap-1.5 min-w-0">
                        <FileCode2 className="w-3.5 h-3.5 shrink-0 opacity-70" />
                        <span className="truncate">{path}</span>
                      </span>
                      {isAi ? (
                        <span className="text-[9px] px-1 rounded bg-emerald-500/20 text-emerald-300 shrink-0">
                          AI
                        </span>
                      ) : isHandoff ? (
                        <span className="text-[9px] px-1 rounded bg-white/[0.1] text-zinc-200 shrink-0">
                          Handoff
                        </span>
                      ) : null}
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
            <div className="hidden sm:grid shrink-0 px-3 sm:px-5 pb-3.5 grid-cols-1 md:grid-cols-2 gap-2.5">
              {[
                {
                  id: 'dev',
                  label: supportsDiskExport ? 'PowerShell · Frontend' : 'ZIP Çıkar & Frontend',
                  cmd: devCmd,
                },
                {
                  id: 'deploy',
                  label: backend !== 'none' ? `Backend (${backend})` : supportsDiskExport ? 'PowerShell · Firebase' : 'Firebase Yayınla',
                  cmd: backendCmd,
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
