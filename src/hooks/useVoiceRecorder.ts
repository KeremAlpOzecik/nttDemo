import { useCallback, useEffect, useRef, useState } from 'react';

export interface VoiceRecordingResult {
  audioBase64: string;
  mimeType: string;
  transcript: string;
  durationSec: number;
}

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  0: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  start: () => void;
  stop: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const base64 = result.includes(',') ? result.split(',')[1] ?? '' : result;
      resolve(base64);
    };
    reader.onerror = () => reject(new Error('Ses dosyası dönüştürülemedi.'));
    reader.readAsDataURL(blob);
  });
}

const BAR_COUNT = 16;

export function useVoiceRecorder() {
  const [isRecording, setIsRecording] = useState(false);
  const [durationSec, setDurationSec] = useState(0);
  const [audioLevels, setAudioLevels] = useState<number[]>(() => Array(BAR_COUNT).fill(0.14));
  const [liveTranscript, setLiveTranscript] = useState('');
  const [error, setError] = useState<string | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const audioContextRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const rafRef = useRef<number | null>(null);
  const timerRef = useRef<number | null>(null);
  const startTimeRef = useRef<number>(0);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const transcriptRef = useRef<string>('');
  const mimeTypeRef = useRef<string>('audio/webm');

  const isSupported =
    typeof navigator !== 'undefined' &&
    Boolean(navigator.mediaDevices?.getUserMedia) &&
    typeof MediaRecorder !== 'undefined';

  const cleanupStreams = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // Ignore
      }
      recognitionRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (audioContextRef.current) {
      void audioContextRef.current.close().catch(() => {});
      audioContextRef.current = null;
    }
    analyserRef.current = null;
    setAudioLevels(Array(BAR_COUNT).fill(0.14));
  }, []);

  useEffect(() => cleanupStreams, [cleanupStreams]);

  const startRecording = useCallback(async () => {
    setError(null);
    setLiveTranscript('');
    transcriptRef.current = '';
    chunksRef.current = [];
    setDurationSec(0);

    if (!isSupported) {
      setError('Bu ortamda mikrofon kaydı desteklenmiyor.');
      return false;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;

      const preferredTypes = [
        'audio/webm;codecs=opus',
        'audio/webm',
        'audio/mp4',
        'audio/ogg;codecs=opus',
      ];
      const chosenMime =
        preferredTypes.find((type) => MediaRecorder.isTypeSupported(type)) ?? '';
      const recorder = chosenMime
        ? new MediaRecorder(stream, { mimeType: chosenMime })
        : new MediaRecorder(stream);

      mimeTypeRef.current = recorder.mimeType || chosenMime || 'audio/webm';
      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) chunksRef.current.push(ev.data);
      };

      mediaRecorderRef.current = recorder;
      recorder.start(150);

      // Web Audio analyser for live waveform bars
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        const ctx = new AudioCtx();
        const source = ctx.createMediaStreamSource(stream);
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 64;
        analyser.smoothingTimeConstant = 0.72;
        source.connect(analyser);
        audioContextRef.current = ctx;
        analyserRef.current = analyser;

        const dataArray = new Uint8Array(analyser.frequencyBinCount);
        const updateLevels = () => {
          if (!analyserRef.current) return;
          analyserRef.current.getByteFrequencyData(dataArray);
          const nextLevels: number[] = [];
          const step = Math.max(1, Math.floor(dataArray.length / BAR_COUNT));
          for (let i = 0; i < BAR_COUNT; i++) {
            const val = dataArray[Math.min(i * step, dataArray.length - 1)] ?? 0;
            const normalized = Math.max(0.14, Math.min(1, val / 210));
            nextLevels.push(normalized);
          }
          setAudioLevels(nextLevels);
          rafRef.current = requestAnimationFrame(updateLevels);
        };
        rafRef.current = requestAnimationFrame(updateLevels);
      }

      // Live Turkish SpeechRecognition preview (optional, graceful fallback)
      const SpeechCtor = getSpeechRecognitionCtor();
      if (SpeechCtor) {
        try {
          const recognition = new SpeechCtor();
          recognition.lang = 'tr-TR';
          recognition.continuous = true;
          recognition.interimResults = true;
          let finalAccum = '';
          recognition.onresult = (event) => {
            let interim = '';
            for (let i = event.resultIndex; i < event.results.length; i++) {
              const res = event.results[i];
              const chunk = res?.[0]?.transcript ?? '';
              if (res?.isFinal) finalAccum += `${chunk} `;
              else interim += chunk;
            }
            const combined = `${finalAccum}${interim}`.trim();
            transcriptRef.current = combined;
            setLiveTranscript(combined);
          };
          recognition.onerror = () => {
            // Silently ignore; Gemini multimodal audio still receives full recording
          };
          recognition.start();
          recognitionRef.current = recognition;
        } catch {
          // Optional feature
        }
      }

      startTimeRef.current = Date.now();
      timerRef.current = window.setInterval(() => {
        setDurationSec(Math.floor((Date.now() - startTimeRef.current) / 1000));
      }, 250);

      setIsRecording(true);
      return true;
    } catch (err) {
      cleanupStreams();
      const msg = err instanceof Error ? err.message : '';
      if (msg.toLowerCase().includes('denied') || msg.toLowerCase().includes('permission')) {
        setError('Mikrofon izni reddedildi. Lütfen sistem ayarlarından mikrofon izni verin.');
      } else if (msg.toLowerCase().includes('not found') || msg.toLowerCase().includes('device')) {
        setError('Bağlı bir mikrofon cihazı bulunamadı.');
      } else {
        setError('Mikrofon başlatılamadı. Metin girişiyle devam edebilirsiniz.');
      }
      return false;
    }
  }, [cleanupStreams, isSupported]);

  const stopRecording = useCallback(async (): Promise<VoiceRecordingResult | null> => {
    const recorder = mediaRecorderRef.current;
    if (!recorder || recorder.state === 'inactive') {
      cleanupStreams();
      setIsRecording(false);
      return null;
    }

    const elapsed = Math.max(1, Math.round((Date.now() - startTimeRef.current) / 1000));
    const finalTranscript = transcriptRef.current.trim();
    const mimeType = mimeTypeRef.current.split(';')[0] || 'audio/webm';

    const blob = await new Promise<Blob>((resolve) => {
      recorder.onstop = () => {
        resolve(new Blob(chunksRef.current, { type: mimeType }));
      };
      recorder.stop();
    });

    mediaRecorderRef.current = null;
    cleanupStreams();
    setIsRecording(false);
    setLiveTranscript('');

    if (blob.size < 120) {
      setError('Ses kaydı çok kısa algılandı. Lütfen biraz daha uzun konuşun.');
      return null;
    }

    try {
      const audioBase64 = await blobToBase64(blob);
      return {
        audioBase64,
        mimeType,
        transcript: finalTranscript,
        durationSec: elapsed,
      };
    } catch {
      setError('Ses kaydı işlenirken bir hata oluştu.');
      return null;
    }
  }, [cleanupStreams]);

  const cancelRecording = useCallback(() => {
    const recorder = mediaRecorderRef.current;
    if (recorder && recorder.state !== 'inactive') {
      recorder.onstop = null;
      recorder.stop();
    }
    mediaRecorderRef.current = null;
    chunksRef.current = [];
    cleanupStreams();
    setIsRecording(false);
    setDurationSec(0);
    setLiveTranscript('');
  }, [cleanupStreams]);

  const clearError = useCallback(() => setError(null), []);

  return {
    isRecording,
    durationSec,
    audioLevels,
    liveTranscript,
    error,
    isSupported,
    startRecording,
    stopRecording,
    cancelRecording,
    clearError,
  };
}
