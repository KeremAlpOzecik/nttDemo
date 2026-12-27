import { useEffect, useRef, useState } from 'react';
import { ArrowUp, ImagePlus, Loader2, Mic, Square, X } from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import type { ChatMessage, ReferenceImage, RevisionVersion } from '../types/studio';
import { useVoiceRecorder } from '../hooks/useVoiceRecorder';
import {
  extractClipboardImageFiles,
  MAX_REFERENCE_IMAGES,
  processImageFiles,
} from '../services/imageUtils';

interface ChatPanelProps {
  messages: ChatMessage[];
  versions: RevisionVersion[];
  activeVersionId: string;
  pocCategory?: 'sap-portal' | 'field-mobile' | 'consumer-mobile' | 'custom';
  isGenerating: boolean;
  generatingStatus?: string;
  onSendText: (text: string, images?: ReferenceImage[]) => void;
  onSendVoice: (
    audioBase64: string,
    mimeType: string,
    transcript: string,
    durationSec: number,
    images?: ReferenceImage[]
  ) => void;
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
  generatingStatus,
  onSendText,
  onSendVoice,
  onSelectVersion,
}: ChatPanelProps) {
  const [draft, setDraft] = useState('');
  const [attachedImages, setAttachedImages] = useState<ReferenceImage[]>([]);
  const [isDragging, setIsDragging] = useState(false);
  const scrollEndRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const voice = useVoiceRecorder();

  const initialChips =
    CHIPS_BY_CATEGORY[pocCategory ?? 'sap-portal'] ?? CHIPS_BY_CATEGORY.custom!;

  useEffect(() => {
    scrollEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isGenerating]);

  const addImages = async (files: FileList | File[]) => {
    const processed = await processImageFiles(files, attachedImages.length);
    if (processed.length > 0) {
      setAttachedImages((prev) => [...prev, ...processed].slice(0, MAX_REFERENCE_IMAGES));
    }
  };

  const handleSubmit = () => {
    const trimmed = draft.trim();
    if ((!trimmed && attachedImages.length === 0) || isGenerating) return;
    const textToSend = trimmed || 'Eklediğim referans görsele göre tasarımı güncelle.';
    onSendText(textToSend, attachedImages.length > 0 ? attachedImages : undefined);
    setDraft('');
    setAttachedImages([]);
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

  const handlePaste = (e: React.ClipboardEvent<HTMLTextAreaElement>) => {
    const imgFiles = extractClipboardImageFiles(e);
    if (imgFiles.length > 0) {
      e.preventDefault();
      void addImages(imgFiles);
    }
  };

  const handleMicToggle = async () => {
    if (isGenerating) return;
    if (voice.isRecording) {
      const result = await voice.stopRecording();
      if (result) {
        onSendVoice(
          result.audioBase64,
          result.mimeType,
          result.transcript,
          result.durationSec,
          attachedImages.length > 0 ? attachedImages : undefined
        );
        setAttachedImages([]);
      }
    } else {
      await voice.startRecording();
    }
  };

  const showInitialChips = messages.length === 1 && !isGenerating;

  return (
    <section
      className="flex flex-col h-full min-h-0 bg-[#111113] md:border-r md:border-white/[0.08] relative"
      onDragOver={(e) => {
        e.preventDefault();
        if (!isDragging) setIsDragging(true);
      }}
      onDragLeave={(e) => {
        if (e.currentTarget === e.target) setIsDragging(false);
      }}
      onDrop={(e) => {
        e.preventDefault();
        setIsDragging(false);
        if (e.dataTransfer.files?.length) {
          void addImages(e.dataTransfer.files);
        }
      }}
    >
      {/* Drag overlay */}
      <AnimatePresence>
        {isDragging && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-2 z-30 rounded-xl border-2 border-dashed border-white/30 bg-[#09090b]/85 flex items-center justify-center pointer-events-none"
          >
            <div className="text-xs font-medium text-zinc-200 flex items-center gap-2">
              <ImagePlus className="w-4 h-4" />
              <span>Referans görseli bırakın (maks. {MAX_REFERENCE_IMAGES})</span>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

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

                {msg.isError && !isGenerating && (() => {
                  const prevUser = [...messages.slice(0, messages.indexOf(msg))]
                    .reverse()
                    .find((m) => m.role === 'user' && m.content.trim());
                  if (!prevUser) return null;
                  return (
                    <button
                      type="button"
                      onClick={() => onSendText(prevUser.content)}
                      className="mt-2 inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-medium bg-rose-500/20 hover:bg-rose-500/30 text-rose-100 border border-rose-400/30 transition cursor-pointer"
                    >
                      Tekrar Dene
                    </button>
                  );
                })()}

                {!isUser && linkedVersion && linkedVersion.versionNumber > 1 && (
                  <div className="mt-1.5 flex items-center gap-1.5 flex-wrap">
                    <button
                      type="button"
                      onClick={() => onSelectVersion(linkedVersion.id)}
                      className={`inline-flex items-center px-1.5 py-0.5 rounded text-[10.5px] font-mono tabular-nums border transition cursor-pointer ${
                        isActiveVer
                          ? 'bg-white/[0.1] text-zinc-100 border-white/[0.16]'
                          : 'bg-transparent text-zinc-500 border-white/[0.08] hover:text-zinc-200 hover:border-white/[0.18]'
                      }`}
                    >
                      v{linkedVersion.versionNumber}
                    </button>
                    {msg.usedModel && (
                      <span
                        title={`Üreten model: ${msg.usedModel}`}
                        className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-mono text-zinc-500 bg-white/[0.03] border border-white/[0.06]"
                      >
                        {msg.usedModel.replace(/^gemini-/, '')}
                      </span>
                    )}
                    {msg.usedTier === 'free' && (
                      <span
                        title="Ücretsiz yedek kota ile üretildi"
                        className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-mono text-sky-400/90 bg-sky-500/10 border border-sky-500/20"
                      >
                        ücretsiz
                      </span>
                    )}
                    {msg.appliedMode === 'patch' && (
                      <span
                        title="Hızlı yama ile uygulandı (düşük token tüketimi)"
                        className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-mono text-emerald-400/90 bg-emerald-500/10 border border-emerald-500/20"
                      >
                        yama
                      </span>
                    )}
                  </div>
                )}
              </div>
            </motion.div>
          );
        })}

        {isGenerating && (
          <div className="flex items-center gap-2 text-xs text-zinc-400 py-1">
            <Loader2 className="w-3.5 h-3.5 animate-spin text-zinc-300 shrink-0" />
            <span className="font-mono text-[11.5px] truncate tabular-nums">
              {generatingStatus || 'Tasarlanıyor...'}
            </span>
          </div>
        )}

        <div ref={scrollEndRef} />
      </div>

      {/* Initial quiet chips */}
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

      {/* Composer with Attached Reference Thumbnails */}
      <div className="shrink-0 p-3 pt-1">
        {attachedImages.length > 0 && (
          <div className="flex items-center gap-2 mb-2 px-1">
            {attachedImages.map((img) => (
              <div
                key={img.id}
                className="relative group w-12 h-12 rounded-lg overflow-hidden border border-white/[0.14] bg-[#09090b] shrink-0"
                title={img.name}
              >
                <img src={img.dataUrl} alt={img.name} className="w-full h-full object-cover" />
                <button
                  type="button"
                  onClick={() =>
                    setAttachedImages((prev) => prev.filter((item) => item.id !== img.id))
                  }
                  className="absolute top-0.5 right-0.5 h-4 w-4 rounded-full bg-black/80 text-white flex items-center justify-center opacity-0 group-hover:opacity-100 transition cursor-pointer"
                  title="Kaldır"
                >
                  <X className="w-2.5 h-2.5" />
                </button>
              </div>
            ))}
          </div>
        )}

        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          multiple
          className="hidden"
          onChange={(e) => {
            if (e.target.files?.length) {
              void addImages(e.target.files);
            }
            e.target.value = '';
          }}
        />

        <div className="flex items-end gap-1 p-1.5 rounded-xl bg-[#09090b] border border-white/[0.1] focus-within:border-white/[0.24] transition">
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={isGenerating || attachedImages.length >= MAX_REFERENCE_IMAGES}
            title="Referans görsel / ekran ekle (Ctrl+V desteklenir)"
            className="shrink-0 h-8 w-8 rounded-lg flex items-center justify-center text-zinc-400 hover:text-zinc-100 hover:bg-white/[0.06] transition cursor-pointer disabled:opacity-35"
          >
            <ImagePlus className="w-4 h-4" />
          </button>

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
              e.target.style.height = `${Math.min(120, Math.max(36, e.target.scrollHeight))}px`;
            }}
            onKeyDown={handleKeyDown}
            onPaste={handlePaste}
            placeholder="Değişiklik yaz veya görsel ekle..."
            className="flex-1 bg-transparent text-[12.5px] text-zinc-100 placeholder:text-zinc-500 placeholder:whitespace-nowrap resize-none focus:outline-none py-2 px-1.5 min-h-[36px] max-h-[120px] leading-5"
          />

          <button
            type="button"
            onClick={handleSubmit}
            disabled={isGenerating || (!draft.trim() && attachedImages.length === 0)}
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
