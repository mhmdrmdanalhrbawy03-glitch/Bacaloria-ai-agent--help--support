import { useRef, useState } from 'react';
import {
  Brain,
  Check,
  Copy,
  FileText,
  Film,
  Globe,
  Lightbulb,
  ListChecks,
  Loader2,
  Mic,
  Repeat,
  RotateCcw,
  Square,
  User as UserIcon,
  Volume2,
  X,
} from 'lucide-react';
import type { ChatMessageItem } from '../types/chat';
import { MarkdownRenderer } from './MarkdownRenderer';

interface MessageBubbleProps {
  message: ChatMessageItem;
  onQuickFollowUp?: (prompt: string) => void;
  onRetry?: () => void;
}

const MODEL_NAMES: Record<string, string> = {
  'gemini-3.5-flash-lite': 'استجابة فورية ذكية',
  'gemini-4-hydrogen': 'تحقق متقدم سريع',
  'gemini-3.8-flash': 'استجابة سريعة دقيقة',
  'gemini-4-neon': 'النموذج المتفوق',
  'gemini-4-carbon': 'التفكير العميق',
};

function cleanForSpeechChunks(rawText: string): string[] {
  const normalized = rawText
    .replace(/```[\s\S]*?```/g, ' تم إرفاق كود برمجي. ')
    .replace(/\\frac\{([^{}]+)\}\{([^{}]+)\}/g, '$1 على $2')
    .replace(/\\int[^a-zA-Z\u0600-\u06FF]*/g, ' تكامل ')
    .replace(/\\sqrt\{([^{}]+)\}/g, ' الجذر التربيعي لـ $1 ')
    .replace(/[$#*`>_~|\\{}]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 1800);

  if (!normalized) return [];
  if (normalized.length <= 260) return [normalized];

  const parts = normalized.split(/(?<=[.!?؟\n])\s+|(?<=،)\s+(?=.{40,})/);
  const chunks: string[] = [];
  let current = '';

  for (const part of parts) {
    const piece = part.trim();
    if (!piece) continue;
    const maxLen = chunks.length === 0 ? 220 : 340;
    if (current && current.length + piece.length + 1 > maxLen) {
      chunks.push(current.trim());
      current = piece;
    } else {
      current = current ? `${current} ${piece}` : piece;
    }
  }
  if (current.trim()) {
    chunks.push(current.trim());
  }
  return chunks.length > 0 ? chunks : [normalized.slice(0, 260)];
}

export function MessageBubble({ message, onQuickFollowUp, onRetry }: MessageBubbleProps) {
  const [copied, setCopied] = useState(false);
  const [ttsState, setTtsState] = useState<'idle' | 'loading' | 'playing'>('idle');
  const [ttsError, setTtsError] = useState<string | null>(null);
  const [zoomedImage, setZoomedImage] = useState<{ src: string; alt: string } | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const ttsAbortRef = useRef<AbortController | null>(null);
  const ttsSessionRef = useRef<number>(0);

  const isUser = message.role === 'user';

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(message.content);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard failure
    }
  };

  const stopTtsPlayback = () => {
    ttsSessionRef.current += 1;
    ttsAbortRef.current?.abort();
    ttsAbortRef.current = null;
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
      audioRef.current = null;
    }
    setTtsState('idle');
  };

  const fetchTtsAudio = async (chunkText: string, signal: AbortSignal): Promise<string> => {
    const res = await fetch('/api/tts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal,
      body: JSON.stringify({ text: chunkText }),
    });
    const data = await res.json();
    if (!res.ok || !data.audioDataUrl) {
      throw new Error(data.error || 'تعذر تشغيل الصوت.');
    }
    return data.audioDataUrl as string;
  };

  const speakWithBrowserInstant = (chunks: string[], sessionId: number): Promise<boolean> => {
    return new Promise((resolve) => {
      if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
        resolve(false);
        return;
      }
      const synth = window.speechSynthesis;
      const voices = synth.getVoices();
      const hasArabic = /[\u0600-\u06FF]/.test(chunks[0] || '');
      const preferredVoice =
        voices.find((v) =>
          hasArabic ? v.lang.toLowerCase().startsWith('ar') : v.lang.toLowerCase().startsWith('en')
        ) || null;

      // If no voices are registered at all and browser is not ready, allow server fallback
      if (voices.length === 0 && !preferredVoice) {
        // Still try once if Chromium populates voices lazily on first speak, except headless Linux where onstart won't fire
      }

      synth.cancel();
      let idx = 0;
      let startedOnce = false;

      const speakNext = () => {
        if (ttsSessionRef.current !== sessionId) {
          resolve(true);
          return;
        }
        if (idx >= chunks.length) {
          setTtsState('idle');
          resolve(true);
          return;
        }

        const utt = new SpeechSynthesisUtterance(chunks[idx]);
        utt.lang = hasArabic ? 'ar-EG' : 'en-US';
        utt.rate = 1.04;
        if (preferredVoice) utt.voice = preferredVoice;

        let safetyTimer: number | null = null;
        if (!startedOnce) {
          safetyTimer = window.setTimeout(() => {
            if (!startedOnce && ttsSessionRef.current === sessionId) {
              synth.cancel();
              resolve(false);
            }
          }, 700);
        }

        utt.onstart = () => {
          startedOnce = true;
          if (safetyTimer) window.clearTimeout(safetyTimer);
          if (ttsSessionRef.current === sessionId) {
            setTtsState('playing');
          }
        };

        utt.onend = () => {
          if (safetyTimer) window.clearTimeout(safetyTimer);
          idx += 1;
          speakNext();
        };

        utt.onerror = () => {
          if (safetyTimer) window.clearTimeout(safetyTimer);
          if (!startedOnce) {
            resolve(false);
          } else {
            idx += 1;
            speakNext();
          }
        };

        synth.speak(utt);
      };

      speakNext();
    });
  };

  const handleSpeak = async () => {
    if (ttsState === 'playing' || ttsState === 'loading') {
      stopTtsPlayback();
      return;
    }

    const chunks = cleanForSpeechChunks(message.content);
    if (chunks.length === 0) return;

    const sessionId = ++ttsSessionRef.current;
    setTtsError(null);
    setTtsState('playing');

    // 1. Try instant (<100ms) native Web Speech API first
    const instantPlayed = await speakWithBrowserInstant(chunks, sessionId);
    if (instantPlayed || ttsSessionRef.current !== sessionId) {
      return;
    }

    // 2. Fallback to fast server neural TTS if browser SpeechSynthesis unavailable
    const controller = new AbortController();
    ttsAbortRef.current = controller;
    setTtsState('loading');

    try {
      let nextPromise: Promise<string> | null = fetchTtsAudio(chunks[0], controller.signal);

      for (let i = 0; i < chunks.length; i += 1) {
        if (ttsSessionRef.current !== sessionId || !nextPromise) break;
        const audioDataUrl = await nextPromise;
        if (ttsSessionRef.current !== sessionId) break;

        nextPromise =
          i + 1 < chunks.length
            ? fetchTtsAudio(chunks[i + 1], controller.signal).catch(() => '')
            : null;

        if (!audioDataUrl) continue;

        await new Promise<void>((resolve, reject) => {
          const audio = new Audio(audioDataUrl);
          audioRef.current = audio;
          audio.onended = () => resolve();
          audio.onerror = () => reject(new Error('تعذر تشغيل المقطع الصوتي.'));
          setTtsState('playing');
          void audio.play().catch(reject);
        });
      }

      if (ttsSessionRef.current === sessionId) {
        setTtsState('idle');
      }
    } catch (err) {
      if (ttsSessionRef.current === sessionId && !(err instanceof DOMException && err.name === 'AbortError')) {
        setTtsError(err instanceof Error ? err.message : 'تعذر تحويل النص لصوت.');
        setTtsState('idle');
      }
    }
  };

  const formattedTime = new Date(message.createdAtMs).toLocaleTimeString('ar-EG', {
    hour: '2-digit',
    minute: '2-digit',
  });

  if (isUser) {
    return (
      <>
        <div className="flex items-start gap-2.5 justify-start">
          <div className="w-8 h-8 rounded-full bg-indigo-100 dark:bg-indigo-950 text-[#5028E0] dark:text-indigo-300 flex items-center justify-center shrink-0 mt-0.5">
            <UserIcon className="w-4 h-4" />
          </div>

          <div className="max-w-[85%] sm:max-w-2xl bg-[#EAE8FF] dark:bg-indigo-950/65 text-slate-900 dark:text-slate-100 rounded-2xl px-4 py-3 border border-indigo-200/70 dark:border-indigo-800/60 space-y-2.5">
            {message.localAttachments && message.localAttachments.length > 0 && (
              <div className="flex flex-wrap gap-2.5">
                {message.localAttachments.map((att) =>
                  att.kind === 'image' && att.previewUrl ? (
                    <button
                      key={att.id}
                      type="button"
                      onClick={() => setZoomedImage({ src: att.previewUrl!, alt: att.name })}
                      className="block rounded-xl overflow-hidden border border-indigo-200 dark:border-slate-700 hover:opacity-95 transition-opacity focus:outline-none focus:ring-2 focus:ring-indigo-600"
                    >
                      <img
                        src={att.previewUrl}
                        alt={att.name}
                        referrerPolicy="no-referrer"
                        className="max-h-52 object-cover"
                      />
                    </button>
                  ) : att.kind === 'video' && att.previewUrl ? (
                    <div
                      key={att.id}
                      className="rounded-xl overflow-hidden border border-indigo-200 dark:border-slate-700 bg-black max-w-sm"
                    >
                      <video
                        src={att.previewUrl}
                        controls
                        playsInline
                        className="max-h-48 w-full"
                      />
                      <div className="px-3 py-1.5 bg-white dark:bg-slate-900 text-[11px] text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
                        <Film className="w-3.5 h-3.5 text-[#5028E0] dark:text-indigo-400 shrink-0" />
                        <span className="truncate">{att.name}</span>
                      </div>
                    </div>
                  ) : att.kind === 'audio' && att.previewUrl ? (
                    <div
                      key={att.id}
                      className="flex items-center gap-2 bg-white dark:bg-slate-900 border border-indigo-200 dark:border-slate-700 rounded-xl px-3 py-1.5"
                    >
                      <Mic className="w-4 h-4 text-[#5028E0] dark:text-indigo-400 shrink-0" />
                      <audio controls src={att.previewUrl} className="h-8 max-w-[220px]" />
                    </div>
                  ) : (
                    <div
                      key={att.id}
                      className="flex items-center gap-2 bg-white dark:bg-slate-900 border border-indigo-200 dark:border-slate-700 rounded-xl px-3 py-1.5 text-xs text-slate-700 dark:text-slate-200"
                    >
                      <FileText className="w-4 h-4 text-[#5028E0] dark:text-indigo-400 shrink-0" />
                      <span className="truncate max-w-[200px]">{att.name}</span>
                    </div>
                  )
                )}
              </div>
            )}

            {!message.localAttachments?.length && message.attachmentNames.length > 0 && (
              <div className="flex flex-wrap gap-3 text-xs text-slate-600 dark:text-slate-300">
                {message.attachmentNames.map((name, i) => (
                  <span key={`${name}-${i}`} className="inline-flex items-center gap-1.5">
                    <FileText className="w-3.5 h-3.5 text-[#5028E0] dark:text-indigo-400" />
                    <span>{name}</span>
                  </span>
                ))}
              </div>
            )}

            {message.content && (
              <p className="text-[0.94rem] leading-relaxed whitespace-pre-wrap">{message.content}</p>
            )}

            <div className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
              أنت · {formattedTime}
            </div>
          </div>
        </div>

        {zoomedImage && (
          <div
            className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-xs flex items-center justify-center p-4"
            onClick={() => setZoomedImage(null)}
          >
            <button
              type="button"
              onClick={() => setZoomedImage(null)}
              className="absolute top-4 left-4 p-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white transition-colors"
              aria-label="إغلاق المعاينة"
            >
              <X className="w-5 h-5" />
            </button>
            <img
              src={zoomedImage.src}
              alt={zoomedImage.alt}
              referrerPolicy="no-referrer"
              onClick={(e) => e.stopPropagation()}
              className="max-h-[88vh] max-w-[92vw] rounded-2xl object-contain"
            />
          </div>
        )}
      </>
    );
  }

  return (
    <div className="flex items-start gap-2.5 justify-end">
      <div className="w-fit max-w-[90%] sm:max-w-2xl min-w-0 space-y-3 bg-[#F6F7FC] dark:bg-slate-900/90 border border-indigo-100/90 dark:border-slate-800 rounded-2xl p-4 sm:p-5">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            <span className="font-semibold text-[#4722D6] dark:text-indigo-300">مُعِين AI</span>
            <span aria-hidden="true">·</span>
            <span>{MODEL_NAMES[message.modelUsed] || message.modelUsed}</span>
            <span aria-hidden="true">·</span>
            <span>{formattedTime}</span>
          </div>

          {!message.isStreaming && onRetry && (
            <button
              type="button"
              onClick={onRetry}
              title="إعادة المحاولة / توليد إجابة جديدة"
              aria-label="إعادة المحاولة"
              className="w-8 h-8 rounded-full border border-indigo-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-[#5028E0] hover:border-[#5028E0] text-[#5028E0] dark:text-indigo-300 hover:text-white flex items-center justify-center transition-all shrink-0 shadow-xs"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {message.content ? (
          <MarkdownRenderer content={message.content} />
        ) : message.isStreaming ? (
          <div className="flex items-center gap-2.5 text-sm text-slate-600 dark:text-slate-300 py-1">
            <Loader2 className="w-4 h-4 animate-spin text-[#5028E0] dark:text-indigo-400" />
            <span>جاري القراءة والتحقق من الإجابة الصحيحة...</span>
          </div>
        ) : null}

        {message.sources && message.sources.length > 0 && (
          <div className="pt-2.5 border-t border-indigo-100 dark:border-slate-800 space-y-1.5">
            <div className="flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-slate-400">
              <Globe className="w-3.5 h-3.5" />
              <span>مصادر البحث</span>
            </div>
            <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs">
              {message.sources.map((src, idx) => (
                <a
                  key={`${src.uri}-${idx}`}
                  href={src.uri}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[#5028E0] dark:text-indigo-400 hover:underline truncate max-w-[260px]"
                >
                  [{idx + 1}] {src.title}
                </a>
              ))}
            </div>
          </div>
        )}

        {!message.isStreaming && message.content && (
          <div className="pt-2.5 border-t border-indigo-100/80 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex items-center gap-1.5 hover:text-[#5028E0] dark:hover:text-indigo-300 transition-colors"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copied ? 'تم النسخ' : 'نسخ'}</span>
              </button>

              <button
                type="button"
                onClick={handleSpeak}
                className="inline-flex items-center gap-1.5 hover:text-[#5028E0] dark:hover:text-indigo-300 transition-colors"
              >
                {ttsState === 'loading' ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-[#5028E0]" />
                ) : ttsState === 'playing' ? (
                  <Square className="w-3.5 h-3.5 text-rose-600" />
                ) : (
                  <Volume2 className="w-3.5 h-3.5" />
                )}
                <span>
                  {ttsState === 'loading' ? 'جاري التحضير...' : ttsState === 'playing' ? 'إيقاف الصوت' : 'استماع'}
                </span>
              </button>

              {onRetry && (
                <button
                  type="button"
                  onClick={onRetry}
                  className="inline-flex items-center gap-1.5 hover:text-[#5028E0] dark:hover:text-indigo-300 transition-colors"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>إعادة المحاولة</span>
                </button>
              )}

              {ttsError && <span className="text-rose-600 dark:text-rose-400">{ttsError}</span>}
            </div>

            {onQuickFollowUp && (
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => onQuickFollowUp('اشرح هذا الحل بأسلوب أبسط وخطوات أوضح للفهم السريع.')}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white dark:bg-slate-800 border border-indigo-100 dark:border-slate-700 hover:border-indigo-400 text-slate-700 dark:text-slate-300 hover:text-[#5028E0] dark:hover:text-indigo-300 transition-colors whitespace-nowrap"
                >
                  <Lightbulb className="w-3 h-3" />
                  <span>تبسيط</span>
                </button>
                <button
                  type="button"
                  onClick={() => onQuickFollowUp('أعطني تمريناً مشابهاً لهذا السؤال لأتدرب عليه مع الحل للتحقق لاحقاً.')}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white dark:bg-slate-800 border border-indigo-100 dark:border-slate-700 hover:border-indigo-400 text-slate-700 dark:text-slate-300 hover:text-[#5028E0] dark:hover:text-indigo-300 transition-colors whitespace-nowrap"
                >
                  <Repeat className="w-3 h-3" />
                  <span>تمرين مشابه</span>
                </button>
                <button
                  type="button"
                  onClick={() => onQuickFollowUp('لخّص هذه الإجابة في نقاط مركزة للمراجعة السريعة.')}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white dark:bg-slate-800 border border-indigo-100 dark:border-slate-700 hover:border-indigo-400 text-slate-700 dark:text-slate-300 hover:text-[#5028E0] dark:hover:text-indigo-300 transition-colors whitespace-nowrap"
                >
                  <ListChecks className="w-3 h-3" />
                  <span>تلخيص</span>
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      <div className="w-8 h-8 rounded-full bg-gradient-to-br from-[#5028E0] to-[#744BF7] text-white flex items-center justify-center shrink-0 mt-0.5 shadow-xs">
        <Brain className="w-4 h-4" />
      </div>
    </div>
  );
}
