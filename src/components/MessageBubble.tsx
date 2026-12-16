import { lazy, memo, Suspense, useEffect, useRef, useState } from 'react';
import {
  Brain,
  Check,
  Copy,
  FileText,
  Film,
  Globe,
  GraduationCap,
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
import { UserAvatar } from './UserAvatar';

const LazyMarkdownRenderer = lazy(() =>
  import('./MarkdownRenderer').then((m) => ({ default: m.MarkdownRenderer }))
);

const ttsAudioCache = new Map<string, string>();
const MAX_TTS_CACHE = 25;

interface MessageBubbleProps {
  message: ChatMessageItem;
  userPhotoUrl?: string | null;
  userName?: string | null;
  onQuickFollowUp?: (prompt: string) => void;
  onRetry?: () => void;
}

function cleanForSpeechChunks(rawText: string): string[] {
  const normalized = rawText
    .replace(/```[\s\S]*?```/g, ' تم إرفاق كود برمجي. ')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/\\text\{([^{}]+)\}/g, '$1')
    .replace(/\\frac\{([^{}]+)\}\{([^{}]+)\}/g, ' $1 على $2 ')
    .replace(/\\sqrt\{([^{}]+)\}/g, ' الجذر التربيعي لـ $1 ')
    .replace(/\\int[^a-zA-Z\u0600-\u06FF]*/g, ' تكامل ')
    .replace(/\\sum[^a-zA-Z\u0600-\u06FF]*/g, ' مجموع ')
    .replace(/\\Delta/g, ' دلتا ')
    .replace(/\\pi/g, ' باي ')
    .replace(/\\alpha/g, ' ألفا ')
    .replace(/\\beta/g, ' بيتا ')
    .replace(/\\gamma/g, ' جاما ')
    .replace(/\\theta/g, ' ثيتا ')
    .replace(/\\neq/g, ' لا يساوي ')
    .replace(/\\leq?/g, ' أصغر من أو يساوي ')
    .replace(/\\geq?/g, ' أكبر من أو يساوي ')
    .replace(/\\approx/g, ' يساوي تقريباً ')
    .replace(/\\pm/g, ' زائد أو ناقص ')
    .replace(/\\times|×/g, ' ضرب ')
    .replace(/\\div|÷/g, ' قسمة ')
    .replace(/\\(?:to|rightarrow)|→|←/g, ' يؤدي إلى ')
    .replace(/\^2\b/g, ' تربيع ')
    .replace(/\^3\b/g, ' تكعيب ')
    .replace(/\^\{([^{}]+)\}/g, ' أس $1 ')
    .replace(/=/g, ' يساوي ')
    .replace(/[$#*`>_~|\\{}]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 2000);

  if (!normalized) return [];
  if (normalized.length <= 260) return [normalized];

  const parts = normalized.split(/(?<=[.!?؟\n])\s+|(?<=،)\s+(?=.{40,})/);
  const chunks: string[] = [];
  let current = '';

  for (const part of parts) {
    const piece = part.trim();
    if (!piece) continue;
    const maxLen = chunks.length === 0 ? 220 : 360;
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

function splitBilingualSegments(text: string): Array<{ text: string; isArabic: boolean }> {
  const segments: Array<{ text: string; isArabic: boolean }> = [];
  const regex = /([\u0600-\u06FF][\u0600-\u06FF\s0-9.,،؛؟!٪()\-]*)|([A-Za-z][A-Za-z0-9\s.,?!'"():;\-+/=]*)/g;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(text)) !== null) {
    const part = match[0].trim();
    if (!part) continue;
    const isArabic = /[\u0600-\u06FF]/.test(part);
    const prev = segments[segments.length - 1];
    if (prev && prev.isArabic === isArabic && prev.text.length + part.length < 220) {
      prev.text = `${prev.text} ${part}`;
    } else {
      segments.push({ text: part, isArabic });
    }
  }
  if (segments.length === 0 && text.trim()) {
    segments.push({ text: text.trim(), isArabic: /[\u0600-\u06FF]/.test(text) });
  }
  return segments;
}

async function resolveSpeechVoices(synth: SpeechSynthesis): Promise<SpeechSynthesisVoice[]> {
  const immediate = synth.getVoices();
  if (immediate.length > 0) return immediate;
  return new Promise((resolve) => {
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      synth.removeEventListener('voiceschanged', finish);
      resolve(synth.getVoices());
    };
    synth.addEventListener('voiceschanged', finish);
    window.setTimeout(finish, 120);
  });
}

function MessageBubbleBase({
  message,
  userPhotoUrl,
  userName,
  onQuickFollowUp,
  onRetry,
}: MessageBubbleProps) {
  const [copied, setCopied] = useState(false);
  const [ttsState, setTtsState] = useState<'idle' | 'loading' | 'playing'>('idle');
  const [speechRate, setSpeechRate] = useState<number>(1);
  const [ttsError, setTtsError] = useState<string | null>(null);
  const [zoomedImage, setZoomedImage] = useState<{ src: string; alt: string } | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const ttsAbortRef = useRef<AbortController | null>(null);
  const ttsSessionRef = useRef<number>(0);
  const activeUtteranceRef = useRef<SpeechSynthesisUtterance | null>(null);
  const speechRateRef = useRef<number>(1);
  const browserPlayingRef = useRef<boolean>(false);

  const isUser = message.role === 'user';

  useEffect(() => {
    speechRateRef.current = speechRate;
  }, [speechRate]);

  useEffect(() => {
    return () => {
      ttsSessionRef.current += 1;
      ttsAbortRef.current?.abort();
      browserPlayingRef.current = false;
      activeUtteranceRef.current = null;
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
    };
  }, []);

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
    browserPlayingRef.current = false;
    activeUtteranceRef.current = null;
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
    const cached = ttsAudioCache.get(chunkText);
    if (cached) return cached;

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
    const url = data.audioDataUrl as string;
    if (ttsAudioCache.size >= MAX_TTS_CACHE) {
      const oldestKey = ttsAudioCache.keys().next().value;
      if (oldestKey) ttsAudioCache.delete(oldestKey);
    }
    ttsAudioCache.set(chunkText, url);
    return url;
  };

  const speakWithBrowserInstant = async (chunks: string[], sessionId: number): Promise<boolean> => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      return false;
    }
    const synth = window.speechSynthesis;
    const voices = await resolveSpeechVoices(synth);
    if (ttsSessionRef.current !== sessionId) return true;

    const arVoice =
      voices.find((v) => v.lang.toLowerCase().startsWith('ar-eg')) ||
      voices.find((v) => v.lang.toLowerCase().startsWith('ar-sa')) ||
      voices.find((v) => v.lang.toLowerCase().startsWith('ar')) ||
      null;
    const enVoice =
      voices.find((v) => v.lang.toLowerCase().startsWith('en-us')) ||
      voices.find((v) => v.lang.toLowerCase().startsWith('en-gb')) ||
      voices.find((v) => v.lang.toLowerCase().startsWith('en')) ||
      null;

    // Require an installed Arabic voice when message contains Arabic so we jump straight to Cloud TTS without waiting 900ms
    const queue = chunks.flatMap((chunk) => splitBilingualSegments(chunk));
    if (queue.length === 0) return false;
    const hasArabicSegment = queue.some((s) => s.isArabic);
    if (hasArabicSegment && !arVoice) {
      return false;
    }

    return new Promise((resolve) => {
      synth.cancel();
      let idx = 0;
      let startedOnce = false;
      browserPlayingRef.current = true;

      const speakNext = () => {
        if (ttsSessionRef.current !== sessionId) {
          browserPlayingRef.current = false;
          activeUtteranceRef.current = null;
          resolve(true);
          return;
        }
        if (idx >= queue.length) {
          browserPlayingRef.current = false;
          activeUtteranceRef.current = null;
          setTtsState('idle');
          resolve(true);
          return;
        }

        const seg = queue[idx];
        const utt = new SpeechSynthesisUtterance(seg.text);
        activeUtteranceRef.current = utt;
        utt.lang = seg.isArabic ? 'ar-EG' : 'en-US';
        utt.rate = speechRateRef.current;
        if (seg.isArabic && arVoice) utt.voice = arVoice;
        if (!seg.isArabic && enVoice) utt.voice = enVoice;

        let safetyTimer: number | null = null;
        if (!startedOnce) {
          safetyTimer = window.setTimeout(() => {
            if (!startedOnce && ttsSessionRef.current === sessionId) {
              browserPlayingRef.current = false;
              activeUtteranceRef.current = null;
              synth.cancel();
              resolve(false);
            }
          }, 900);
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
            browserPlayingRef.current = false;
            activeUtteranceRef.current = null;
            resolve(false);
          } else {
            idx += 1;
            speakNext();
          }
        };

        synth.speak(utt);
      };

      window.setTimeout(() => {
        if (ttsSessionRef.current === sessionId) {
          speakNext();
        }
      }, 45);
    });
  };

  const handleCycleSpeechRate = () => {
    const next = speechRate === 1 ? 1.2 : speechRate === 1.2 ? 0.85 : 1;
    speechRateRef.current = next;
    setSpeechRate(next);
    if (audioRef.current) {
      audioRef.current.playbackRate = next;
    } else if (browserPlayingRef.current && ttsState === 'playing') {
      stopTtsPlayback();
      window.setTimeout(() => {
        void handleSpeak();
      }, 60);
    }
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

    const instantPlayed = await speakWithBrowserInstant(chunks, sessionId);
    if (instantPlayed || ttsSessionRef.current !== sessionId) {
      return;
    }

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
          audio.playbackRate = speechRateRef.current;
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
        <div className="flex items-start justify-end gap-2.5">
          <div className="max-w-[85%] sm:max-w-xl bg-gradient-to-l from-[#5028E0] to-[#633FF4] text-white rounded-2xl rounded-tl-md px-4 py-3 shadow-xs space-y-2.5">
            {message.localAttachments && message.localAttachments.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {message.localAttachments.map((att) =>
                  att.kind === 'image' && att.previewUrl ? (
                    <button
                      key={att.id}
                      type="button"
                      onClick={() => setZoomedImage({ src: att.previewUrl!, alt: att.name })}
                      className="block rounded-xl overflow-hidden border border-white/25 hover:opacity-95 transition-opacity focus:outline-none focus:ring-2 focus:ring-white/60"
                    >
                      <img
                        src={att.previewUrl}
                        alt={att.name}
                        referrerPolicy="no-referrer"
                        loading="lazy"
                        onError={(e) => {
                          e.currentTarget.style.display = 'none';
                        }}
                        className="max-h-52 object-cover"
                      />
                    </button>
                  ) : att.kind === 'video' && att.previewUrl ? (
                    <div
                      key={att.id}
                      className="rounded-xl overflow-hidden border border-white/25 bg-black max-w-sm"
                    >
                      <video
                        src={att.previewUrl}
                        controls
                        playsInline
                        className="max-h-48 w-full"
                      />
                      <div className="px-3 py-1.5 bg-slate-950/90 text-[11px] text-slate-200 flex items-center gap-1.5">
                        <Film className="w-3.5 h-3.5 text-indigo-300 shrink-0" />
                        <span className="truncate">{att.name}</span>
                      </div>
                    </div>
                  ) : att.kind === 'audio' && att.previewUrl ? (
                    <div
                      key={att.id}
                      className="flex items-center gap-2 bg-white/15 border border-white/25 rounded-xl px-3 py-1.5"
                    >
                      <Mic className="w-4 h-4 text-white shrink-0" />
                      <audio controls src={att.previewUrl} className="h-8 max-w-[220px]" />
                    </div>
                  ) : (
                    <div
                      key={att.id}
                      className="flex items-center gap-2 bg-white/15 border border-white/25 rounded-xl px-3 py-1.5 text-xs text-white"
                    >
                      <FileText className="w-4 h-4 shrink-0" />
                      <span className="truncate max-w-[200px]">{att.name}</span>
                    </div>
                  )
                )}
              </div>
            )}

            {!message.localAttachments?.length && message.attachmentNames.length > 0 && (
              <div className="flex flex-wrap gap-2.5 text-xs text-indigo-100">
                {message.attachmentNames.map((name, i) => (
                  <span key={`${name}-${i}`} className="inline-flex items-center gap-1.5">
                    <FileText className="w-3.5 h-3.5" />
                    <span>{name}</span>
                  </span>
                ))}
              </div>
            )}

            {message.content && (
              <p className="text-[0.94rem] leading-relaxed whitespace-pre-wrap">{message.content}</p>
            )}

            <div className="text-[11px] text-indigo-100/80 tabular-nums text-left">
              {formattedTime}
            </div>
          </div>

          <UserAvatar
            src={userPhotoUrl}
            name={userName || 'أنت'}
            alt="أنت"
            sizeClass="w-8 h-8"
            className="mt-0.5 border border-indigo-200 dark:border-slate-700"
            fallbackIcon={<UserIcon className="w-4 h-4" />}
          />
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
    <div className="flex items-start gap-3">
      <div className="w-8 h-8 rounded-full bg-gradient-to-br from-[#5028E0] to-[#744BF7] text-white flex items-center justify-center shrink-0 mt-1 shadow-xs">
        <Brain className="w-4 h-4" />
      </div>

      <div className="flex-1 min-w-0 bg-[#FAFBFD] dark:bg-slate-900/80 border border-indigo-100/90 dark:border-slate-800 rounded-2xl rounded-tr-md p-4 sm:p-5 space-y-3.5">
        {/* Clean Single Header Row */}
        <div className="flex items-center justify-between gap-3 pb-2.5 border-b border-indigo-100/70 dark:border-slate-800/90">
          <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            <span className="font-bold text-[#4722D6] dark:text-indigo-300">مُعِين AI</span>
            <span aria-hidden="true">·</span>
            <span>{formattedTime}</span>
          </div>

          {!message.isStreaming && message.content && (
            <div className="flex items-center gap-1.5 text-xs">
              <button
                type="button"
                onClick={handleCycleSpeechRate}
                title="تغيير سرعة قراءة الصوت"
                className="px-2 py-1 rounded-lg hover:bg-indigo-50 dark:hover:bg-slate-800 text-slate-500 dark:text-slate-400 hover:text-[#5028E0] text-[11px] font-mono tabular-nums transition-colors"
              >
                {speechRate}x
              </button>

              <button
                type="button"
                onClick={handleSpeak}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg hover:bg-indigo-50 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 hover:text-[#5028E0] dark:hover:text-indigo-300 transition-colors"
                title={ttsState === 'playing' ? 'إيقاف الصوت' : 'استماع لقراءة الحل'}
              >
                {ttsState === 'loading' ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-[#5028E0]" />
                ) : ttsState === 'playing' ? (
                  <Square className="w-3.5 h-3.5 text-rose-600" />
                ) : (
                  <Volume2 className="w-3.5 h-3.5" />
                )}
                <span>
                  {ttsState === 'loading' ? 'تحضير...' : ttsState === 'playing' ? 'إيقاف' : 'استماع'}
                </span>
              </button>

              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg hover:bg-indigo-50 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 hover:text-[#5028E0] dark:hover:text-indigo-300 transition-colors"
                title="نسخ الإجابة"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copied ? 'نُسخ' : 'نسخ'}</span>
              </button>

              {onRetry && (
                <button
                  type="button"
                  onClick={onRetry}
                  title="إعادة المحاولة"
                  aria-label="إعادة المحاولة"
                  className="w-7 h-7 rounded-full border border-indigo-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-[#5028E0] hover:border-[#5028E0] text-[#5028E0] dark:text-indigo-300 hover:text-white flex items-center justify-center transition-all shrink-0"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          )}
        </div>

        {ttsError && (
          <div className="text-xs text-rose-600 dark:text-rose-400">{ttsError}</div>
        )}

        {/* Structured Answer Body */}
        {message.content ? (
          <Suspense
            fallback={
              <div className="whitespace-pre-wrap text-[0.95rem] leading-relaxed text-slate-800 dark:text-slate-100">
                {message.content}
              </div>
            }
          >
            <LazyMarkdownRenderer content={message.content} />
          </Suspense>
        ) : message.isStreaming ? (
          <div className="flex items-center gap-2.5 text-sm text-slate-600 dark:text-slate-300 py-2">
            <Loader2 className="w-4 h-4 animate-spin text-[#5028E0] dark:text-indigo-400" />
            <span>جاري التحليل والتحقق من الخطوات بدقة...</span>
          </div>
        ) : null}

        {message.sources && message.sources.length > 0 && (
          <div className="pt-2.5 border-t border-indigo-100/80 dark:border-slate-800 space-y-1.5">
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

        {/* Quick Follow-Up Actions */}
        {!message.isStreaming && message.content && onQuickFollowUp && (
          <div className="pt-2.5 border-t border-indigo-100/80 dark:border-slate-800 flex flex-wrap items-center gap-2 text-xs">
            <button
              type="button"
              onClick={() => onQuickFollowUp('اشرح هذا الحل بأسلوب أبسط وخطوات أوضح للفهم السريع.')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white dark:bg-slate-800/90 border border-indigo-100 dark:border-slate-700 hover:border-[#5028E0] text-slate-700 dark:text-slate-300 hover:text-[#5028E0] dark:hover:text-indigo-300 transition-colors whitespace-nowrap"
            >
              <Lightbulb className="w-3.5 h-3.5" />
              <span>تبسيط</span>
            </button>
            <button
              type="button"
              onClick={() => onQuickFollowUp('أعطني تمريناً مشابهاً لهذا السؤال لأتدرب عليه مع الحل للتحقق لاحقاً.')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white dark:bg-slate-800/90 border border-indigo-100 dark:border-slate-700 hover:border-[#5028E0] text-slate-700 dark:text-slate-300 hover:text-[#5028E0] dark:hover:text-indigo-300 transition-colors whitespace-nowrap"
            >
              <Repeat className="w-3.5 h-3.5" />
              <span>تمرين مشابه</span>
            </button>
            <button
              type="button"
              onClick={() => onQuickFollowUp('اختبرني بسؤال قصير (اختيار من متعدد) على نفس الفكرة، وضع مفتاح الإجابة في آخر الرد فقط.')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white dark:bg-slate-800/90 border border-indigo-100 dark:border-slate-700 hover:border-[#5028E0] text-slate-700 dark:text-slate-300 hover:text-[#5028E0] dark:hover:text-indigo-300 transition-colors whitespace-nowrap"
            >
              <GraduationCap className="w-3.5 h-3.5" />
              <span>اختبرني</span>
            </button>
            <button
              type="button"
              onClick={() => onQuickFollowUp('أنشئ 3 أسئلة امتحانية متدرجة (اختر من متعدد ومسألة تطبيقية) على هذا الموضوع مع وضع نموذج الإجابة والتعليل في نهاية الرد.')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white dark:bg-slate-800/90 border border-indigo-100 dark:border-slate-700 hover:border-[#5028E0] text-slate-700 dark:text-slate-300 hover:text-[#5028E0] dark:hover:text-indigo-300 transition-colors whitespace-nowrap"
            >
              <FileText className="w-3.5 h-3.5" />
              <span>أسئلة امتحانية</span>
            </button>
            <button
              type="button"
              onClick={() => onQuickFollowUp('لخّص هذه الإجابة في نقاط مركزة للمراجعة السريعة.')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white dark:bg-slate-800/90 border border-indigo-100 dark:border-slate-700 hover:border-[#5028E0] text-slate-700 dark:text-slate-300 hover:text-[#5028E0] dark:hover:text-indigo-300 transition-colors whitespace-nowrap"
            >
              <ListChecks className="w-3.5 h-3.5" />
              <span>تلخيص</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

export const MessageBubble = memo(
  MessageBubbleBase,
  (prev, next) =>
    prev.message.id === next.message.id &&
    prev.message.content === next.message.content &&
    prev.message.isStreaming === next.message.isStreaming &&
    prev.message.sources === next.message.sources &&
    prev.message.localAttachments === next.message.localAttachments &&
    prev.userPhotoUrl === next.userPhotoUrl &&
    prev.userName === next.userName
);

