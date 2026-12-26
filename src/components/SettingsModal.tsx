import { useEffect, useState } from 'react';
import { Check, Eye, EyeOff, Loader2, Trash2, X, AlertCircle } from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import type { FirebaseConfig, StudioSettings, ThinkingLevel } from '../types/studio';
import { DEFAULT_GEMINI_MODEL, invokeCheckGeminiConnection } from '../services/tauriBridge';
import { parseFirebaseConfigInput } from '../services/firebaseService';

interface SettingsModalProps {
  open: boolean;
  onClose: () => void;
  settings: StudioSettings;
  onSaveSettings: (next: StudioSettings) => void;
  firebaseStatus: 'connected' | 'local' | 'syncing';
  hasServerKey?: boolean;
}

type TabId = 'gemini' | 'firebase' | 'export';

const GEMINI_MODELS = [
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

export function SettingsModal({
  open,
  onClose,
  settings,
  onSaveSettings,
  firebaseStatus,
  hasServerKey = false,
}: SettingsModalProps) {
  const [activeTab, setActiveTab] = useState<TabId>('gemini');
  const [showKey, setShowKey] = useState(false);

  const [geminiApiKey, setGeminiApiKey] = useState(settings.geminiApiKey);
  const [geminiModel, setGeminiModel] = useState(settings.geminiModel || DEFAULT_GEMINI_MODEL);
  const [thinkingLevel, setThinkingLevel] = useState<ThinkingLevel>(
    settings.thinkingLevel || 'MEDIUM'
  );
  const [defaultExportDir, setDefaultExportDir] = useState(settings.defaultExportDir);
  const [companyName, setCompanyName] = useState(settings.companyName);

  const [firebasePaste, setFirebasePaste] = useState('');
  const [firebaseConfig, setFirebaseConfig] = useState<FirebaseConfig | null>(settings.firebaseConfig);
  const [firebaseError, setFirebaseError] = useState<string | null>(null);

  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{ ok: boolean; msg: string } | null>(null);

  useEffect(() => {
    if (open) {
      setGeminiApiKey(settings.geminiApiKey);
      setGeminiModel(settings.geminiModel || DEFAULT_GEMINI_MODEL);
      setThinkingLevel(settings.thinkingLevel || 'MEDIUM');
      setDefaultExportDir(settings.defaultExportDir);
      setCompanyName(settings.companyName);
      setFirebaseConfig(settings.firebaseConfig);
      setFirebasePaste(
        settings.firebaseConfig ? JSON.stringify(settings.firebaseConfig, null, 2) : ''
      );
      setFirebaseError(null);
      setTestResult(null);
    }
  }, [open, settings]);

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

  const handleTestGemini = async () => {
    setTesting(true);
    setTestResult(null);
    try {
      const msg = await invokeCheckGeminiConnection(geminiApiKey, geminiModel);
      setTestResult({ ok: true, msg });
    } catch (err) {
      setTestResult({
        ok: false,
        msg: err instanceof Error ? err.message : 'Bağlantı başarısız.',
      });
    } finally {
      setTesting(false);
    }
  };

  const handleParseFirebase = () => {
    setFirebaseError(null);
    try {
      const parsed = parseFirebaseConfigInput(firebasePaste);
      setFirebaseConfig(parsed);
      setFirebasePaste(JSON.stringify(parsed, null, 2));
    } catch (err) {
      setFirebaseError(err instanceof Error ? err.message : 'Yapılandırma okunamadı.');
    }
  };

  const handleSave = () => {
    let finalFirebase = firebaseConfig;
    if (activeTab === 'firebase' && firebasePaste.trim() && !firebaseConfig) {
      try {
        finalFirebase = parseFirebaseConfigInput(firebasePaste);
      } catch (err) {
        setFirebaseError(err instanceof Error ? err.message : 'Geçersiz Firebase yapılandırması.');
        return;
      }
    }

    onSaveSettings({
      geminiApiKey: geminiApiKey.trim(),
      geminiModel: geminiModel || DEFAULT_GEMINI_MODEL,
      thinkingLevel,
      firebaseConfig: finalFirebase,
      defaultExportDir: defaultExportDir.trim() || 'C:\\PitchForgeExports',
      companyName: companyName.trim() || 'PitchForge Studio',
    });
    onClose();
  };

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
            className="w-full max-w-xl rounded-t-2xl sm:rounded-xl bg-[#111113] border border-white/[0.1] shadow-2xl shadow-black/80 overflow-hidden flex flex-col max-h-[92dvh] sm:max-h-[85vh]"
          >
            <div className="px-5 py-3.5 border-b border-white/[0.08] flex items-center justify-between">
              <h2 className="text-sm font-semibold text-zinc-100">Ayarlar</h2>
              <button
                type="button"
                onClick={onClose}
                className="p-1 rounded-md text-zinc-500 hover:text-zinc-200 hover:bg-white/[0.06] transition cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="px-5 border-b border-white/[0.08] flex gap-4">
              {[
                { id: 'gemini' as TabId, label: 'Gemini' },
                { id: 'firebase' as TabId, label: 'Firebase' },
                { id: 'export' as TabId, label: 'Dışa Aktarma' },
              ].map((t) => {
                const active = activeTab === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setActiveTab(t.id)}
                    className={`py-2.5 text-xs font-medium border-b-[1.5px] transition cursor-pointer ${
                      active
                        ? 'text-zinc-100 border-zinc-100'
                        : 'text-zinc-500 border-transparent hover:text-zinc-300'
                    }`}
                  >
                    {t.label}
                  </button>
                );
              })}
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-4">
              {activeTab === 'gemini' && (
                <div className="space-y-4">
                  <div>
                    <label className="block text-xs font-medium text-zinc-300 mb-1.5">
                      API Anahtarı
                    </label>
                    <div className="relative flex items-center">
                      <input
                        type={showKey ? 'text' : 'password'}
                        value={geminiApiKey}
                        onChange={(e) => setGeminiApiKey(e.target.value)}
                        placeholder={
                          hasServerKey ? 'Sunucu anahtarı aktif' : 'AIzaSy...'
                        }
                        className="w-full pl-3 pr-9 py-2 rounded-lg bg-[#09090b] border border-white/[0.1] text-xs font-mono text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:border-white/30"
                      />
                      <button
                        type="button"
                        onClick={() => setShowKey((s) => !s)}
                        className="absolute right-2.5 p-1 text-zinc-500 hover:text-zinc-200 cursor-pointer"
                      >
                        {showKey ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                      </button>
                    </div>
                    <p className="mt-1.5 text-[11px] text-zinc-500 font-mono">
                      veya .env → GEMINI_API_KEY=...
                    </p>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-zinc-300 mb-1.5">Model</label>
                    <select
                      value={geminiModel}
                      onChange={(e) => setGeminiModel(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg bg-[#09090b] border border-white/[0.1] text-xs font-sans text-zinc-100 focus:outline-none focus:border-white/30"
                    >
                      {GEMINI_MODELS.map((m) => (
                        <option key={m.id} value={m.id} className="bg-zinc-900">
                          {m.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-zinc-300 mb-1.5">
                      Kalite / Düşünme
                    </label>
                    <div className="grid grid-cols-3 gap-1.5 p-1 rounded-lg bg-[#09090b] border border-white/[0.1]">
                      {THINKING_LEVELS.map((lvl) => {
                        const active = thinkingLevel === lvl.id;
                        return (
                          <button
                            key={lvl.id}
                            type="button"
                            onClick={() => setThinkingLevel(lvl.id)}
                            className={`py-1.5 rounded-md text-xs font-medium transition cursor-pointer ${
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

                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => void handleTestGemini()}
                      disabled={testing || (!geminiApiKey.trim() && !hasServerKey)}
                      className="h-8 px-3 rounded-lg bg-white/[0.06] hover:bg-white/[0.11] border border-white/[0.08] text-xs font-medium text-zinc-200 flex items-center gap-1.5 disabled:opacity-40 transition cursor-pointer"
                    >
                      {testing && <Loader2 className="w-3 h-3 animate-spin" />}
                      Test Et
                    </button>

                    {testResult && (
                      <div
                        className={`flex items-center gap-1.5 text-xs ${
                          testResult.ok ? 'text-emerald-400' : 'text-rose-400'
                        }`}
                      >
                        {testResult.ok ? (
                          <Check className="w-3.5 h-3.5 shrink-0" />
                        ) : (
                          <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                        )}
                        <span className="truncate">{testResult.msg}</span>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {activeTab === 'firebase' && (
                <div className="space-y-3.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-zinc-400">
                      Durum:{' '}
                      <strong className={firebaseStatus === 'connected' ? 'text-emerald-400' : 'text-zinc-300'}>
                        {firebaseStatus === 'connected'
                          ? `Bağlı (${settings.firebaseConfig?.projectId})`
                          : 'Yerel'}
                      </strong>
                    </span>
                    {firebaseConfig && (
                      <button
                        type="button"
                        onClick={() => {
                          setFirebaseConfig(null);
                          setFirebasePaste('');
                          setFirebaseError(null);
                        }}
                        className="text-[11px] text-zinc-500 hover:text-rose-400 flex items-center gap-1 cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" />
                        Kaldır
                      </button>
                    )}
                  </div>

                  <textarea
                    rows={7}
                    value={firebasePaste}
                    onChange={(e) => {
                      setFirebasePaste(e.target.value);
                      setFirebaseError(null);
                    }}
                    placeholder={`{\n  "apiKey": "...",\n  "authDomain": "proje.firebaseapp.com",\n  "projectId": "proje",\n  "appId": "1:123:web:abc"\n}`}
                    className="w-full p-3 rounded-lg bg-[#09090b] border border-white/[0.1] text-xs font-mono text-zinc-200 placeholder:text-zinc-600 focus:outline-none focus:border-white/30"
                  />

                  {firebaseError && (
                    <div className="text-xs text-rose-400 flex items-center gap-1.5">
                      <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                      <span>{firebaseError}</span>
                    </div>
                  )}

                  <div>
                    <label className="block text-xs font-medium text-zinc-300 mb-1.5">
                      Kalite / Düşünme
                    </label>
                    <div className="grid grid-cols-3 gap-1.5 p-1 rounded-lg bg-[#09090b] border border-white/[0.1]">
                      {THINKING_LEVELS.map((lvl) => {
                        const active = thinkingLevel === lvl.id;
                        return (
                          <button
                            key={lvl.id}
                            type="button"
                            onClick={() => setThinkingLevel(lvl.id)}
                            className={`py-1.5 rounded-md text-xs font-medium transition cursor-pointer ${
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

                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={handleParseFirebase}
                      className="h-8 px-3 rounded-lg bg-white/[0.06] hover:bg-white/[0.11] border border-white/[0.08] text-xs font-medium text-zinc-200 transition cursor-pointer"
                    >
                      Doğrula
                    </button>
                    {firebaseConfig && (
                      <span className="text-xs text-emerald-400 flex items-center gap-1">
                        <Check className="w-3.5 h-3.5" />
                        {firebaseConfig.projectId}
                      </span>
                    )}
                  </div>
                </div>
              )}

              {activeTab === 'export' && (
                <div className="space-y-4">
                  <div>
                    <label className="block text-xs font-medium text-zinc-300 mb-1.5">
                      Varsayılan Çıktı Klasörü
                    </label>
                    <input
                      type="text"
                      value={defaultExportDir}
                      onChange={(e) => setDefaultExportDir(e.target.value)}
                      placeholder="C:\PitchForgeExports"
                      className="w-full px-3 py-2 rounded-lg bg-[#09090b] border border-white/[0.1] text-xs font-mono text-zinc-100 focus:outline-none focus:border-white/30"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-zinc-300 mb-1.5">
                      Firma Adı
                    </label>
                    <input
                      type="text"
                      value={companyName}
                      onChange={(e) => setCompanyName(e.target.value)}
                      placeholder="PitchForge Studio"
                      className="w-full px-3 py-2 rounded-lg bg-[#09090b] border border-white/[0.1] text-xs text-zinc-100 focus:outline-none focus:border-white/30"
                    />
                  </div>
                </div>
              )}
            </div>

            <div className="px-5 py-3 border-t border-white/[0.08] flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={onClose}
                className="h-8 px-3 rounded-lg text-xs font-medium text-zinc-400 hover:text-zinc-200 hover:bg-white/[0.05] transition cursor-pointer"
              >
                Vazgeç
              </button>
              <button
                type="button"
                onClick={handleSave}
                className="h-8 px-3.5 rounded-lg bg-white hover:bg-zinc-200 text-zinc-950 text-xs font-semibold transition cursor-pointer"
              >
                Kaydet
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
