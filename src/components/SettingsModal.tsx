import { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Cloud,
  Cpu,
  Eye,
  EyeOff,
  FolderOutput,
  KeyRound,
  Loader2,
  Save,
  Settings2,
  Trash2,
  X,
  AlertTriangle,
} from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import type { FirebaseConfig, StudioSettings } from '../types/studio';
import { invokeCheckGeminiConnection } from '../services/tauriBridge';
import { parseFirebaseConfigInput } from '../services/firebaseService';

interface SettingsModalProps {
  open: boolean;
  onClose: () => void;
  settings: StudioSettings;
  onSaveSettings: (next: StudioSettings) => void;
  firebaseStatus: 'connected' | 'local' | 'syncing';
}

type TabId = 'gemini' | 'firebase' | 'export';

const GEMINI_MODELS = [
  { id: 'gemini-2.5-flash', label: 'Gemini 2.5 Flash (Önerilen — Hızlı & Sesli)' },
  { id: 'gemini-2.5-pro', label: 'Gemini 2.5 Pro (En Yüksek Mimari Kalite)' },
  { id: 'gemini-2.0-flash', label: 'Gemini 2.0 Flash (Alternatif Hızlı)' },
];

export function SettingsModal({
  open,
  onClose,
  settings,
  onSaveSettings,
  firebaseStatus,
}: SettingsModalProps) {
  const [activeTab, setActiveTab] = useState<TabId>('gemini');
  const [showKey, setShowKey] = useState(false);

  const [geminiApiKey, setGeminiApiKey] = useState(settings.geminiApiKey);
  const [geminiModel, setGeminiModel] = useState(settings.geminiModel || 'gemini-2.5-flash');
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
      setGeminiModel(settings.geminiModel || 'gemini-2.5-flash');
      setDefaultExportDir(settings.defaultExportDir);
      setCompanyName(settings.companyName);
      setFirebaseConfig(settings.firebaseConfig);
      setFirebasePaste(settings.firebaseConfig ? JSON.stringify(settings.firebaseConfig, null, 2) : '');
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
        msg: err instanceof Error ? err.message : 'Bağlantı testi başarısız oldu.',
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
      setFirebaseError(err instanceof Error ? err.message : 'Firebase ayarları okunamadı.');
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
      geminiModel: geminiModel || 'gemini-2.5-flash',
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
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm"
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 12 }}
            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl rounded-2xl glass-panel border border-slate-700/80 shadow-2xl shadow-black/60 overflow-hidden flex flex-col max-h-[88vh]"
          >
            {/* Header */}
            <div className="px-5 py-4 border-b border-slate-800/80 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="h-9 w-9 rounded-xl bg-indigo-500/15 border border-indigo-500/30 flex items-center justify-center text-indigo-300">
                  <Settings2 className="w-4.5 h-4.5" />
                </div>
                <div>
                  <h2 className="font-display font-bold text-base text-white">Stüdyo Ayarları</h2>
                  <p className="text-xs text-slate-400">
                    Gemini AI, Firebase bulut senkronizasyonu ve dışa aktarma dizini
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

            {/* Tabs */}
            <div className="px-5 pt-3 border-b border-slate-800/80 flex gap-2">
              {[
                { id: 'gemini' as TabId, label: 'Gemini API', icon: Cpu },
                { id: 'firebase' as TabId, label: 'Firebase Bulut', icon: Cloud },
                { id: 'export' as TabId, label: 'Dışa Aktarma', icon: FolderOutput },
              ].map((t) => {
                const Icon = t.icon;
                const active = activeTab === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setActiveTab(t.id)}
                    className={`relative flex items-center gap-2 px-3.5 py-2.5 text-xs font-semibold transition cursor-pointer border-b-2 ${
                      active
                        ? 'text-cyan-300 border-cyan-400'
                        : 'text-slate-400 border-transparent hover:text-slate-200'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    {t.label}
                  </button>
                );
              })}
            </div>

            {/* Content */}
            <div className="flex-1 overflow-y-auto p-5 space-y-4">
              {activeTab === 'gemini' && (
                <div className="space-y-4">
                  <div className="rounded-xl p-3.5 bg-indigo-500/8 border border-indigo-500/20 text-xs text-slate-300 leading-relaxed">
                    Canlı sesli komut ve sınırsız Türkçe tasarım revizyonları için Google AI Studio
                    API anahtarınızı girin. Anahtar girilmezse <strong className="text-amber-300">Akıllı Demo Simülasyon</strong> modu çalışır.
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-200 mb-1.5">
                      Gemini API Anahtarı
                    </label>
                    <div className="relative flex items-center">
                      <KeyRound className="w-4 h-4 text-slate-500 absolute left-3" />
                      <input
                        type={showKey ? 'text' : 'password'}
                        value={geminiApiKey}
                        onChange={(e) => setGeminiApiKey(e.target.value)}
                        placeholder="AIzaSy..."
                        className="w-full pl-9 pr-10 py-2.5 rounded-xl bg-slate-950/80 border border-slate-700/80 text-sm font-mono text-slate-100 placeholder:text-slate-600 focus:outline-none focus:border-cyan-500/60"
                      />
                      <button
                        type="button"
                        onClick={() => setShowKey((s) => !s)}
                        className="absolute right-2.5 p-1 text-slate-500 hover:text-slate-200 cursor-pointer"
                      >
                        {showKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-200 mb-1.5">
                      Yapay Zeka Modeli
                    </label>
                    <select
                      value={geminiModel}
                      onChange={(e) => setGeminiModel(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950/80 border border-slate-700/80 text-sm text-slate-100 focus:outline-none focus:border-cyan-500/60"
                    >
                      {GEMINI_MODELS.map((m) => (
                        <option key={m.id} value={m.id} className="bg-slate-900">
                          {m.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="flex items-center gap-3 pt-1">
                    <button
                      type="button"
                      onClick={handleTestGemini}
                      disabled={testing || !geminiApiKey.trim()}
                      className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-semibold text-slate-200 flex items-center gap-2 disabled:opacity-50 transition cursor-pointer"
                    >
                      {testing ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin text-cyan-400" />
                      ) : (
                        <Cpu className="w-3.5 h-3.5 text-cyan-400" />
                      )}
                      Bağlantıyı Test Et
                    </button>

                    {testResult && (
                      <div
                        className={`flex items-center gap-1.5 text-xs ${
                          testResult.ok ? 'text-emerald-300' : 'text-rose-300'
                        }`}
                      >
                        {testResult.ok ? (
                          <CheckCircle2 className="w-4 h-4 shrink-0" />
                        ) : (
                          <AlertTriangle className="w-4 h-4 shrink-0" />
                        )}
                        <span>{testResult.msg}</span>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {activeTab === 'firebase' && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between rounded-xl px-3.5 py-2.5 bg-slate-900/70 border border-slate-800">
                    <div className="flex items-center gap-2 text-xs">
                      <Cloud
                        className={`w-4 h-4 ${
                          firebaseStatus === 'connected' ? 'text-cyan-400' : 'text-slate-500'
                        }`}
                      />
                      <span className="text-slate-300">
                        Durum:{' '}
                        <strong
                          className={
                            firebaseStatus === 'connected' ? 'text-cyan-300' : 'text-slate-400'
                          }
                        >
                          {firebaseStatus === 'connected'
                            ? `Bağlı (${settings.firebaseConfig?.projectId})`
                            : 'Yerel Mod (İsteğe Bağlı Bulut)'}
                        </strong>
                      </span>
                    </div>
                    {firebaseConfig && (
                      <button
                        type="button"
                        onClick={() => {
                          setFirebaseConfig(null);
                          setFirebasePaste('');
                          setFirebaseError(null);
                        }}
                        className="text-[11px] text-rose-400 hover:text-rose-300 flex items-center gap-1 cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" />
                        Bağlantıyı Kaldır
                      </button>
                    )}
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-200 mb-1.5">
                      Firebase Config (JSON veya <code className="text-cyan-300">const firebaseConfig = ...</code> yapıştırın)
                    </label>
                    <textarea
                      rows={7}
                      value={firebasePaste}
                      onChange={(e) => {
                        setFirebasePaste(e.target.value);
                        setFirebaseError(null);
                      }}
                      placeholder={`{\n  "apiKey": "...",\n  "authDomain": "projeniz.firebaseapp.com",\n  "projectId": "projeniz",\n  "appId": "1:123:web:abc"\n}`}
                      className="w-full p-3 rounded-xl bg-slate-950/80 border border-slate-700/80 text-xs font-mono text-slate-200 placeholder:text-slate-600 focus:outline-none focus:border-cyan-500/60"
                    />
                  </div>

                  {firebaseError && (
                    <div className="rounded-xl px-3 py-2 bg-rose-500/12 border border-rose-500/30 text-xs text-rose-200 flex items-center gap-2">
                      <AlertTriangle className="w-4 h-4 shrink-0" />
                      <span>{firebaseError}</span>
                    </div>
                  )}

                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={handleParseFirebase}
                      className="px-4 py-2 rounded-xl bg-cyan-600/25 hover:bg-cyan-600/35 border border-cyan-500/40 text-xs font-semibold text-cyan-200 transition cursor-pointer"
                    >
                      Yapılandırmayı Doğrula
                    </button>
                    {firebaseConfig && (
                      <span className="text-xs text-emerald-300 flex items-center gap-1.5">
                        <CheckCircle2 className="w-4 h-4" />
                        Proje hazır: <strong>{firebaseConfig.projectId}</strong>
                      </span>
                    )}
                  </div>
                </div>
              )}

              {activeTab === 'export' && (
                <div className="space-y-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-200 mb-1.5">
                      Varsayılan Çıktı Klasörü
                    </label>
                    <input
                      type="text"
                      value={defaultExportDir}
                      onChange={(e) => setDefaultExportDir(e.target.value)}
                      placeholder="C:\PitchForgeExports"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950/80 border border-slate-700/80 text-sm font-mono text-slate-100 focus:outline-none focus:border-cyan-500/60"
                    />
                    <p className="mt-1.5 text-[11px] text-slate-500">
                      Onaylanan müşteri web uygulamaları bu dizin altına proje adıyla oluşturulur.
                    </p>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-200 mb-1.5">
                      Ajans / Firma Adı
                    </label>
                    <input
                      type="text"
                      value={companyName}
                      onChange={(e) => setCompanyName(e.target.value)}
                      placeholder="Örn: PitchForge Digital"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950/80 border border-slate-700/80 text-sm text-slate-100 focus:outline-none focus:border-cyan-500/60"
                    />
                  </div>
                </div>
              )}
            </div>

            {/* Footer */}
            <div className="px-5 py-3.5 border-t border-slate-800/80 bg-slate-950/50 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-xl text-xs font-medium text-slate-300 hover:text-white hover:bg-slate-800 transition cursor-pointer"
              >
                Vazgeç
              </button>
              <button
                type="button"
                onClick={handleSave}
                className="px-4 py-2 rounded-xl bg-gradient-to-r from-indigo-500 to-cyan-500 hover:from-indigo-400 hover:to-cyan-400 text-white text-xs font-semibold flex items-center gap-2 shadow-md shadow-indigo-500/20 transition cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" />
                Ayarları Kaydet
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
