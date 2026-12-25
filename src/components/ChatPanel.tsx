import { useEffect, useRef, useState } from 'react';
import { ArrowUp, Loader2, Mic, Square, X } from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import type { ChatMessage, RevisionVersion } from '../types/studio';
import { useVoiceRecorder } from '../hooks/useVoiceRecorder';

interface ChatPanelProps {
  messages: ChatMessage[];
  versions: RevisionVersion[];
  activeVersionId: string;
  pocCategory?: 'sap-portal' | 'field-mobile' | 'consumer-mobile' | 'custom';
  isGenerating: boolean;
  onSendText: (text: string) => void;
  onSendVoice: (audioBase64: string, mimeType: string, transcript: string, durationSec: number) => void;
  onSelectVersion: (versionId: string) => void;
}

const CHIPS_BY_CATEGORY: Record<string, string[]> = {
  'sap-portal': ['Koyu tema', 'Bloke onay uyarısı', 'İskonto %15 yap'],
  'field-mobile': ['Azercell mor tema', 'Koyu mod', 'Fotoğraf kanıtı ekle'],
  'consumer-mobile': ['Yaz kampanyası', 'Koyu espresso', 'Yeni ürün ekle'],
  custom: ['Koyu tema', 'Lacivert tema', 'Açık mod'],
};

function formatDuration(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function ChatPanel({
  messages,
  versions,
  activeVersionId,
  pocCategory,
  isGenerating,
  onSendText,
  onSendVoice,
  onSelectVersion,
}: ChatPanelProps) {
  const initialChips =
    CHIPS_BY_CATEGORY[pocCategory ?? 'sap-portal'] ?? CHIPS_BY_CATEGORY.custom!;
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

  const showInitialChips = messages.length === 1 && !isGenerating;

  return (
    <section className="flex flex-col h-full min-h-0 bg-[#111113] border-r border-white/[0.08]">
      {/* Messages */}
      <div className="flex-1 overflow-y-auto px-4 py-4 space-y-3 min-h-0">
        {messages.map((msg) => {
          const isUser = msg.role === 'user';
          const linkedVersion = msg.versionId
            ? versions.find((v) => v.id === msg.versionId)
            : undefined;
          const isActiveVer = linkedVersion?.id === activeVersionId;

          return (
            <motion.div
              key={msg.id}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.16 }}
              className={`flex ${isUser ? 'justify-end' : 'justify-start'}`}
            >
              <div
                className={`max-w-[88%] text-[13px] leading-relaxed ${
                  isUser
                    ? 'px-3 py-2 rounded-xl rounded-br-sm bg-white/[0.1] text-zinc-100 border border-white/[0.08]'
                    : msg.isError
                      ? 'px-3 py-2 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-300'
                      : 'py-0.5 text-zinc-300'
                }`}
              >
                <div className="whitespace-pre-wrap">{msg.content}</div>

                {!isUser && linkedVersion && linkedVersion.versionNumber > 1 && (
                  <button
                    type="button"
                    onClick={() => onSelectVersion(linkedVersion.id)}
                    className={`mt-1.5 inline-flex items-center px-1.5 py-0.5 rounded text-[10.5px] font-mono tabular-nums border transition cursor-pointer ${
                      isActiveVer
                        ? 'bg-white/[0.1] text-zinc-100 border-white/[0.16]'
                        : 'bg-transparent text-zinc-500 border-white/[0.08] hover:text-zinc-200 hover:border-white/[0.18]'
                    }`}
                  >
                    v{linkedVersion.versionNumber}
                  </button>
                )}
              </div>
            </motion.div>
          );
        })}

        {isGenerating && (
          <div className="flex items-center gap-2 text-xs text-zinc-500 py-1">
            <Loader2 className="w-3.5 h-3.5 animate-spin text-zinc-400" />
            <span>Güncelleniyor...</span>
          </div>
        )}

        <div ref={scrollEndRef} />
      </div>

      {/* Initial quiet chips (only on untouched session) */}
      <AnimatePresence>
        {showInitialChips && (
          <motion.div
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 4 }}
            className="shrink-0 px-3.5 pb-2 flex flex-wrap gap-1.5"
          >
            {initialChips.map((chip) => (
              <button
                key={chip}
                type="button"
                onClick={() => onSendText(chip)}
                className="px-2.5 py-1 rounded-full text-[11.5px] text-zinc-400 hover:text-zinc-100 bg-white/[0.04] hover:bg-white/[0.09] border border-white/[0.07] transition cursor-pointer"
              >
                {chip}
              </button>
            ))}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Voice Recording Strip */}
      <AnimatePresence>
        {voice.isRecording && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="shrink-0 overflow-hidden px-3.5 pb-2"
          >
            <div className="rounded-xl px-3 py-2.5 bg-[#18181b] border border-rose-500/30">
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <div className="flex items-center gap-2">
                  <span className="relative flex h-2 w-2">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-rose-400 opacity-75" />
                    <span className="relative inline-flex rounded-full h-2 w-2 bg-rose-500" />
                  </span>
                  <span className="text-[11px] font-mono text-zinc-200 tabular-nums">
                    {formatDuration(voice.durationSec)}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={voice.cancelRecording}
                  className="text-zinc-500 hover:text-zinc-200 cursor-pointer"
                  title="İptal"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
              <div className="flex items-center justify-center gap-1 h-6">
                {voice.audioLevels.map((lvl, idx) => (
                  <motion.div
                    key={idx}
                    animate={{ height: `${Math.round(lvl * 100)}%` }}
                    transition={{ duration: 0.08 }}
                    className="w-1 min-h-[3px] rounded-full bg-rose-400/90"
                  />
                ))}
              </div>
              {voice.liveTranscript && (
                <div className="mt-1.5 text-[11px] text-zinc-400 truncate">
                  {voice.liveTranscript}
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Voice error */}
      <AnimatePresence>
        {voice.error && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="mx-3.5 mb-2 px-3 py-1.5 rounded-lg bg-rose-500/10 border border-rose-500/25 text-[11px] text-rose-300 flex items-center justify-between gap-2"
          >
            <span className="truncate">{voice.error}</span>
            <button
              type="button"
              onClick={voice.clearError}
              className="text-rose-300 hover:text-white cursor-pointer"
            >
              <X className="w-3 h-3" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Minimal Floating Composer */}
      <div className="shrink-0 p-3 pt-1">
        <div className="flex items-end gap-1.5 p-1.5 rounded-xl bg-[#09090b] border border-white/[0.1] focus-within:border-white/[0.24] transition">
          <button
            type="button"
            onClick={handleMicToggle}
            disabled={isGenerating}
            title={voice.isRecording ? 'Kaydı durdur' : 'Sesli komut'}
            className={`relative shrink-0 h-8 w-8 rounded-lg flex items-center justify-center transition cursor-pointer disabled:opacity-40 ${
              voice.isRecording
                ? 'bg-rose-500 text-white'
                : 'text-zinc-400 hover:text-zinc-100 hover:bg-white/[0.06]'
            }`}
          >
            {voice.isRecording && (
              <span className="absolute inset-0 rounded-lg bg-rose-500 animate-pulse-ring pointer-events-none" />
            )}
            {voice.isRecording ? (
              <Square className="w-3.5 h-3.5 fill-current relative z-10" />
            ) : (
              <Mic className="w-3.5 h-3.5 relative z-10" />
            )}
          </button>

          <textarea
            ref={textareaRef}
            rows={1}
            value={draft}
            disabled={isGenerating}
            onChange={(e) => {
              setDraft(e.target.value);
              e.target.style.height = 'auto';
              e.target.style.height = `${Math.min(120, e.target.scrollHeight)}px`;
            }}
            onKeyDown={handleKeyDown}
            placeholder="Değişiklik yaz veya konuş..."
            className="flex-1 bg-transparent text-[13px] text-zinc-100 placeholder:text-zinc-500 resize-none focus:outline-none py-1.5 px-1 min-h-[34px] max-h-[120px] leading-snug"
          />

          <button
            type="button"
            onClick={handleSubmit}
            disabled={isGenerating || !draft.trim()}
            title="Gönder"
            className="shrink-0 h-8 w-8 rounded-lg bg-white hover:bg-zinc-200 disabled:bg-white/[0.06] disabled:text-zinc-600 text-zinc-950 flex items-center justify-center transition cursor-pointer disabled:cursor-not-allowed"
          >
            <ArrowUp className="w-4 h-4" />
          </button>
        </div>
      </div>
    </section>
  );
}
