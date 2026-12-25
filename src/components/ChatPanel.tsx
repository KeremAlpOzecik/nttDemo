import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Bot,
  History,
  Loader2,
  Mic,
  Send,
  Sparkles,
  Square,
  User,
  Wand2,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import type { ChatMessage, RevisionVersion } from '../types/studio';
import { VersionTimeline } from './VersionTimeline';
import { useVoiceRecorder } from '../hooks/useVoiceRecorder';

interface ChatPanelProps {
  messages: ChatMessage[];
  versions: RevisionVersion[];
  activeVersionId: string;
  isGenerating: boolean;
  isLiveGemini: boolean;
  onSendText: (text: string) => void;
  onSendVoice: (audioBase64: string, mimeType: string, transcript: string, durationSec: number) => void;
  onSelectVersion: (versionId: string) => void;
  onOpenSettings: () => void;
}

const QUICK_CHIPS = [
  'Lacivert kurumsal tema yap',
  'Grafikleri sütun yap',
  'Açık moda geç',
  'Vade takibi ekle',
  'Pasta grafik ekle',
  'Zümrüt tema yap',
];

function formatDuration(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

function renderInlineMarkdown(text: string): React.ReactNode[] {
  const tokens = text.split(/(\*\*[^*\n]+\*\*|\*[^*\n]+\*|`[^`\n]+`)/g);
  return tokens.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={idx} className="font-semibold text-white">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith('*') && part.endsWith('*') && part.length > 2) {
      return (
        <em key={idx} className="italic text-cyan-100/95">
          {part.slice(1, -1)}
        </em>
      );
    }
    if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
      return (
        <code
          key={idx}
          className="px-1.5 py-0.5 rounded bg-slate-950/70 border border-slate-700/60 font-mono text-[11px] text-cyan-300"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    return <span key={idx}>{part}</span>;
  });
}

export function ChatPanel({
  messages,
  versions,
  activeVersionId,
  isGenerating,
  isLiveGemini,
  onSendText,
  onSendVoice,
  onSelectVersion,
  onOpenSettings,
}: ChatPanelProps) {
  const [draft, setDraft] = useState('');
  const scrollEndRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const voice = useVoiceRecorder();

  useEffect(() => {
    scrollEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isGenerating]);

  const handleSubmit = () => {
    const trimmed = draft.trim();
    if (!trimmed || isGenerating) return;
    onSendText(trimmed);
    setDraft('');
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    }
  };

  const handleMicToggle = async () => {
    if (isGenerating) return;
    if (voice.isRecording) {
      const result = await voice.stopRecording();
      if (result) {
        onSendVoice(result.audioBase64, result.mimeType, result.transcript, result.durationSec);
      }
    } else {
      await voice.startRecording();
    }
  };

  return (
    <section className="flex flex-col h-full min-h-0 glass-panel border-r border-slate-800/80 border-y-0 border-l-0">
      {/* Version Timeline */}
      <VersionTimeline
        versions={versions}
        activeVersionId={activeVersionId}
        onSelectVersion={onSelectVersion}
      />

      {/* Demo mode info banner */}
      {!isLiveGemini && (
        <div className="shrink-0 mx-3 mt-2.5 px-3 py-2 rounded-xl bg-amber-500/8 border border-amber-500/20 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <Wand2 className="w-3.5 h-3.5 text-amber-400 shrink-0" />
            <span className="text-[11px] text-amber-200/90 leading-snug truncate">
              Akıllı Demo Simülasyon modu aktif
            </span>
          </div>
          <button
            type="button"
            onClick={onOpenSettings}
            className="shrink-0 text-[10.5px] font-semibold text-amber-300 hover:text-amber-100 underline underline-offset-2 cursor-pointer"
          >
            Gemini Bağla
          </button>
        </div>
      )}

      {/* Messages Feed */}
      <div className="flex-1 overflow-y-auto px-3.5 py-3 space-y-3.5 min-h-0">
        {messages.map((msg) => {
          const isUser = msg.role === 'user';
          const linkedVersion = msg.versionId
            ? versions.find((v) => v.id === msg.versionId)
            : undefined;

          return (
            <motion.div
              key={msg.id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.22 }}
              className={`flex gap-2.5 ${isUser ? 'justify-end' : 'justify-start'}`}
            >
              {!isUser && (
                <div
                  className={`shrink-0 h-7 w-7 rounded-lg flex items-center justify-center border mt-0.5 ${
                    msg.isError
                      ? 'bg-rose-500/15 border-rose-500/35 text-rose-300'
                      : 'bg-indigo-500/15 border-indigo-500/35 text-cyan-300'
                  }`}
                >
                  {msg.isError ? (
                    <AlertCircle className="w-3.5 h-3.5" />
                  ) : (
                    <Bot className="w-3.5 h-3.5" />
                  )}
                </div>
              )}

              <div
                className={`max-w-[86%] rounded-2xl px-3.5 py-2.5 text-[12.5px] leading-relaxed border ${
                  isUser
                    ? 'bg-gradient-to-br from-indigo-600/90 to-indigo-700/85 border-indigo-400/30 text-white rounded-tr-md shadow-md shadow-indigo-950/40'
                    : msg.isError
                      ? 'bg-rose-950/40 border-rose-500/30 text-rose-200 rounded-tl-md'
                      : 'bg-slate-900/80 border-slate-800/90 text-slate-200 rounded-tl-md'
                }`}
              >
                {msg.inputType === 'voice' && (
                  <div className="flex items-center gap-1.5 text-[10px] font-medium text-cyan-200/90 mb-1">
                    <Mic className="w-3 h-3" />
                    <span>Sesli Komut</span>
                  </div>
                )}

                <div className="whitespace-pre-wrap">{renderInlineMarkdown(msg.content)}</div>

                {msg.transcript && isUser && msg.transcript !== msg.content && (
                  <div className="mt-1.5 pt-1.5 border-t border-white/15 text-[11px] italic text-indigo-100/80">
                    “{msg.transcript}”
                  </div>
                )}

                {/* Change tags */}
                {!isUser && msg.changeTags && msg.changeTags.length > 0 && (
                  <div className="mt-2.5 flex flex-wrap gap-1.5">
                    {msg.changeTags.map((tag, i) => (
                      <span
                        key={i}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium bg-cyan-500/10 text-cyan-300 border border-cyan-500/25"
                      >
                        <Sparkles className="w-2.5 h-2.5" />
                        {tag}
                      </span>
                    ))}
                  </div>
                )}

                {/* Clickable Version pill */}
                {!isUser && linkedVersion && (
                  <div className="mt-2.5 pt-2 border-t border-slate-800/80 flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => onSelectVersion(linkedVersion.id)}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[10.5px] font-medium border transition cursor-pointer ${
                        linkedVersion.id === activeVersionId
                          ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35'
                          : 'bg-slate-800/80 text-slate-300 border-slate-700 hover:border-indigo-400/50 hover:text-white'
                      }`}
                    >
                      <History className="w-3 h-3" />
                      <span>
                        v{linkedVersion.versionNumber} · {linkedVersion.label}
                      </span>
                      {linkedVersion.id === activeVersionId && (
                        <span className="text-[9px] uppercase tracking-wider opacity-80">
                          (Aktif)
                        </span>
                      )}
                    </button>
                  </div>
                )}
              </div>

              {isUser && (
                <div className="shrink-0 h-7 w-7 rounded-lg bg-slate-800 border border-slate-700 flex items-center justify-center text-slate-300 mt-0.5">
                  <User className="w-3.5 h-3.5" />
                </div>
              )}
            </motion.div>
          );
        })}

        {/* Generating indicator */}
        {isGenerating && (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            className="flex gap-2.5 items-start"
          >
            <div className="h-7 w-7 rounded-lg bg-cyan-500/15 border border-cyan-500/35 flex items-center justify-center text-cyan-300">
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            </div>
            <div className="rounded-2xl rounded-tl-md px-3.5 py-2.5 bg-slate-900/85 border border-cyan-500/25 text-xs text-cyan-200 flex items-center gap-2">
              <span className="flex gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-cyan-400 animate-bounce" />
                <span className="w-1.5 h-1.5 rounded-full bg-indigo-400 animate-bounce [animation-delay:120ms]" />
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-bounce [animation-delay:240ms]" />
              </span>
              <span>Canlı prototip güncelleniyor...</span>
            </div>
          </motion.div>
        )}

        <div ref={scrollEndRef} />
      </div>

      {/* Quick Sales Revision Chips */}
      <div className="shrink-0 px-3 pt-2 pb-1.5 border-t border-slate-800/60">
        <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-1">
          {QUICK_CHIPS.map((chip) => (
            <button
              key={chip}
              type="button"
              disabled={isGenerating}
              onClick={() => onSendText(chip)}
              className="shrink-0 px-2.5 py-1 rounded-full text-[11px] font-medium bg-slate-900/80 hover:bg-indigo-500/18 text-slate-300 hover:text-indigo-200 border border-slate-700/70 hover:border-indigo-400/45 transition disabled:opacity-50 cursor-pointer"
            >
              {chip}
            </button>
          ))}
        </div>
      </div>

      {/* Voice Recording Live Overlay */}
      <AnimatePresence>
        {voice.isRecording && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="shrink-0 overflow-hidden px-3 pb-2"
          >
            <div className="rounded-2xl p-3 bg-gradient-to-r from-rose-950/60 via-slate-900/90 to-indigo-950/60 border border-rose-500/40">
              <div className="flex items-center justify-between gap-2 mb-2">
                <div className="flex items-center gap-2">
                  <span className="relative flex h-2.5 w-2.5">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-rose-400 opacity-75" />
                    <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-rose-500" />
                  </span>
                  <span className="text-xs font-semibold text-rose-200">
                    Dinleniyor · {formatDuration(voice.durationSec)}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={voice.cancelRecording}
                  className="text-[11px] text-slate-400 hover:text-white flex items-center gap-1 cursor-pointer"
                >
                  <X className="w-3 h-3" />
                  İptal
                </button>
              </div>

              {/* Waveform Bars */}
              <div className="flex items-center justify-center gap-1 h-9 px-2">
                {voice.audioLevels.map((lvl, idx) => (
                  <motion.div
                    key={idx}
                    animate={{ height: `${Math.round(lvl * 100)}%` }}
                    transition={{ duration: 0.08 }}
                    className="w-1.5 min-h-[4px] rounded-full bg-gradient-to-t from-rose-500 via-cyan-400 to-indigo-400"
                  />
                ))}
              </div>

              <div className="mt-1.5 text-[11px] text-slate-300 text-center min-h-[16px] truncate">
                {voice.liveTranscript
                  ? `“${voice.liveTranscript}”`
                  : 'Müşteri talebini söyleyin, bitince tekrar mikrofon butonuna basın...'}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Voice Error Toast */}
      <AnimatePresence>
        {voice.error && (
          <motion.div
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 6 }}
            className="mx-3 mb-2 px-3 py-2 rounded-xl bg-rose-500/12 border border-rose-500/30 text-[11px] text-rose-200 flex items-center justify-between gap-2"
          >
            <span>{voice.error}</span>
            <button
              type="button"
              onClick={voice.clearError}
              className="text-rose-300 hover:text-white cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Composer */}
      <div className="shrink-0 p-3 pt-1">
        <div className="flex items-end gap-2 p-2 rounded-2xl bg-slate-900/90 border border-slate-700/80 focus-within:border-indigo-500/60 focus-within:ring-2 focus-within:ring-indigo-500/15 transition">
          {/* Push-to-Talk Mic */}
          <button
            type="button"
            onClick={handleMicToggle}
            disabled={isGenerating}
            title={voice.isRecording ? 'Kaydı durdur ve uygula' : 'Sesli komut ver'}
            className={`relative shrink-0 h-10 w-10 rounded-xl flex items-center justify-center transition cursor-pointer disabled:opacity-50 ${
              voice.isRecording
                ? 'bg-rose-500 hover:bg-rose-400 text-white shadow-lg shadow-rose-500/30'
                : 'bg-slate-800 hover:bg-slate-700 text-cyan-300 border border-slate-700'
            }`}
          >
            {voice.isRecording && (
              <span className="absolute inset-0 rounded-xl bg-rose-500 animate-pulse-ring pointer-events-none" />
            )}
            {voice.isRecording ? (
              <Square className="w-4 h-4 fill-current relative z-10" />
            ) : (
              <Mic className="w-4 h-4 relative z-10" />
            )}
          </button>

          {/* Input */}
          <textarea
            ref={textareaRef}
            rows={2}
            value={draft}
            disabled={isGenerating}
            onChange={(e) => {
              setDraft(e.target.value);
              e.target.style.height = 'auto';
              e.target.style.height = `${Math.min(120, Math.max(56, e.target.scrollHeight))}px`;
            }}
            onKeyDown={handleKeyDown}
            placeholder="Revizyon yazın veya konuşun... (Örn: Lacivert tema yap, vade takibi ekle)"
            className="flex-1 bg-transparent text-[13px] text-slate-100 placeholder:text-slate-500 resize-none focus:outline-none py-2 px-1.5 min-h-[56px] max-h-[120px] leading-snug"
          />

          {/* Send */}
          <button
            type="button"
            onClick={handleSubmit}
            disabled={isGenerating || !draft.trim()}
            title="Gönder (Enter)"
            className="shrink-0 h-10 w-10 rounded-xl bg-gradient-to-br from-indigo-500 to-cyan-500 hover:from-indigo-400 hover:to-cyan-400 disabled:from-slate-800 disabled:to-slate-800 disabled:text-slate-600 text-white flex items-center justify-center shadow-md shadow-indigo-500/20 transition cursor-pointer disabled:cursor-not-allowed"
          >
            <Send className="w-4 h-4" />
          </button>
        </div>
        <div className="mt-1.5 px-1 flex items-center justify-between text-[10px] text-slate-500">
          <span>Enter: Gönder · Shift+Enter: Yeni satır</span>
          <span>Mikrofon ile Türkçe sesli revizyon</span>
        </div>
      </div>
    </section>
  );
}
