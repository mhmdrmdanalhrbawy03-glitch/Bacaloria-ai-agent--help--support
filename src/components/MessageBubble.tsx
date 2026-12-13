import { useRef, useState } from 'react';
import {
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
  Square,
  Volume2,
  X,
} from 'lucide-react';
import type { ChatMessageItem } from '../types/chat';
import { MarkdownRenderer } from './MarkdownRenderer';

interface MessageBubbleProps {
  message: ChatMessageItem;
  onQuickFollowUp?: (prompt: string) => void;
}

const MODEL_NAMES: Record<string, string> = {
  'gemini-4-hydrogen': 'النموذج السريع',
  'gemini-4-neon': 'النموذج المتفوق',
  'gemini-4-carbon': 'التفكير العميق',
};

export function MessageBubble({ message, onQuickFollowUp }: MessageBubbleProps) {
  const [copied, setCopied] = useState(false);
  const [ttsState, setTtsState] = useState<'idle' | 'loading' | 'playing'>('idle');
  const [ttsError, setTtsError] = useState<string | null>(null);
  const [zoomedImage, setZoomedImage] = useState<{ src: string; alt: string } | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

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

  const handleSpeak = async () => {
    if (ttsState === 'playing') {
      audioRef.current?.pause();
      if (audioRef.current) audioRef.current.currentTime = 0;
      setTtsState('idle');
      return;
    }

    setTtsError(null);
    setTtsState('loading');
    try {
      const res = await fetch('/api/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: message.content }),
      });
      const data = await res.json();
      if (!res.ok || !data.audioDataUrl) {
        throw new Error(data.error || 'تعذر تشغيل الصوت.');
      }

      const audio = new Audio(data.audioDataUrl);
      audioRef.current = audio;
      audio.onended = () => setTtsState('idle');
      audio.onerror = () => setTtsState('idle');
      await audio.play();
      setTtsState('playing');
    } catch (err) {
      setTtsError(err instanceof Error ? err.message : 'تعذر تحويل النص لصوت.');
      setTtsState('idle');
    }
  };

  const formattedTime = new Date(message.createdAtMs).toLocaleTimeString('ar-EG', {
    hour: '2-digit',
    minute: '2-digit',
  });

  if (isUser) {
    return (
      <>
        <div className="flex justify-start">
          <div className="max-w-3xl w-fit bg-slate-100 dark:bg-slate-800/85 text-slate-900 dark:text-slate-100 rounded-2xl px-4 py-3.5 border border-slate-200/90 dark:border-slate-700/70 space-y-3">
            {message.localAttachments && message.localAttachments.length > 0 && (
              <div className="flex flex-wrap gap-2.5">
                {message.localAttachments.map((att) =>
                  att.kind === 'image' && att.previewUrl ? (
                    <button
                      key={att.id}
                      type="button"
                      onClick={() => setZoomedImage({ src: att.previewUrl!, alt: att.name })}
                      className="block rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700 hover:opacity-95 transition-opacity focus:outline-none focus:ring-2 focus:ring-teal-600"
                    >
                      <img
                        src={att.previewUrl}
                        alt={att.name}
                        referrerPolicy="no-referrer"
                        className="max-h-56 object-cover"
                      />
                    </button>
                  ) : att.kind === 'video' && att.previewUrl ? (
                    <div
                      key={att.id}
                      className="rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700 bg-black max-w-sm"
                    >
                      <video
                        src={att.previewUrl}
                        controls
                        playsInline
                        className="max-h-52 w-full"
                      />
                      <div className="px-3 py-1.5 bg-white dark:bg-slate-900 text-[11px] text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
                        <Film className="w-3.5 h-3.5 text-teal-700 dark:text-teal-400 shrink-0" />
                        <span className="truncate">{att.name}</span>
                      </div>
                    </div>
                  ) : att.kind === 'audio' && att.previewUrl ? (
                    <div
                      key={att.id}
                      className="flex items-center gap-2.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2"
                    >
                      <Mic className="w-4 h-4 text-teal-700 dark:text-teal-400 shrink-0" />
                      <audio controls src={att.previewUrl} className="h-8 max-w-[230px]" />
                    </div>
                  ) : (
                    <div
                      key={att.id}
                      className="flex items-center gap-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-xs text-slate-700 dark:text-slate-200"
                    >
                      <FileText className="w-4 h-4 text-teal-700 dark:text-teal-400 shrink-0" />
                      <span className="truncate max-w-[200px]">{att.name}</span>
                    </div>
                  )
                )}
              </div>
            )}

            {!message.localAttachments?.length && message.attachmentNames.length > 0 && (
              <div className="flex flex-wrap gap-3 text-xs text-slate-500 dark:text-slate-400">
                {message.attachmentNames.map((name, i) => (
                  <span key={`${name}-${i}`} className="inline-flex items-center gap-1.5">
                    <FileText className="w-3.5 h-3.5 text-teal-700 dark:text-teal-400" />
                    <span>{name}</span>
                  </span>
                ))}
              </div>
            )}

            {message.content && (
              <p className="text-[0.95rem] leading-relaxed whitespace-pre-wrap">{message.content}</p>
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
    <div className="flex items-start gap-3.5 max-w-3xl">
      <div className="w-8 h-8 rounded-xl bg-teal-700 text-white flex items-center justify-center shrink-0 mt-0.5">
        <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M12 3l8 4.5v9L12 21l-8-4.5v-9L12 3z" />
          <circle cx="12" cy="12" r="2.2" fill="currentColor" />
        </svg>
      </div>

      <div className="flex-1 min-w-0 space-y-3 bg-white dark:bg-slate-900/60 border border-slate-200/90 dark:border-slate-800/80 rounded-2xl p-4 sm:p-5">
        <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
          <span className="font-semibold text-slate-800 dark:text-slate-200">مُعِين AI</span>
          <span aria-hidden="true">·</span>
          <span>{MODEL_NAMES[message.modelUsed] || message.modelUsed}</span>
          <span aria-hidden="true">·</span>
          <span>{formattedTime}</span>
        </div>

        {message.content ? (
          <MarkdownRenderer content={message.content} />
        ) : message.isStreaming ? (
          <div className="flex items-center gap-2.5 text-sm text-slate-500 dark:text-slate-400 py-1.5">
            <Loader2 className="w-4 h-4 animate-spin text-teal-700 dark:text-teal-400" />
            <span>يقرأ السؤال والمرفقات ويتحقق من صحة الحل...</span>
          </div>
        ) : null}

        {message.sources && message.sources.length > 0 && (
          <div className="pt-2.5 border-t border-slate-200/80 dark:border-slate-800/80 space-y-1.5">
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
                  className="text-teal-700 dark:text-teal-400 hover:underline truncate max-w-[260px]"
                >
                  [{idx + 1}] {src.title}
                </a>
              ))}
            </div>
          </div>
        )}

        {!message.isStreaming && message.content && (
          <div className="pt-2.5 border-t border-slate-100 dark:border-slate-800/80 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex items-center gap-1.5 hover:text-slate-900 dark:hover:text-slate-100 transition-colors"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-teal-600" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copied ? 'تم النسخ' : 'نسخ'}</span>
              </button>

              <button
                type="button"
                onClick={handleSpeak}
                disabled={ttsState === 'loading'}
                className="inline-flex items-center gap-1.5 hover:text-slate-900 dark:hover:text-slate-100 transition-colors disabled:opacity-60"
              >
                {ttsState === 'loading' ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : ttsState === 'playing' ? (
                  <Square className="w-3.5 h-3.5 text-rose-600" />
                ) : (
                  <Volume2 className="w-3.5 h-3.5" />
                )}
                <span>
                  {ttsState === 'loading' ? 'جاري التحويل...' : ttsState === 'playing' ? 'إيقاف الصوت' : 'استماع'}
                </span>
              </button>

              {ttsError && <span className="text-rose-600 dark:text-rose-400">{ttsError}</span>}
            </div>

            {onQuickFollowUp && (
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => onQuickFollowUp('اشرح هذا الحل بأسلوب أبسط وخطوات أوضح للفهم السريع.')}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-teal-50 dark:hover:bg-teal-950/50 text-slate-700 dark:text-slate-300 hover:text-teal-800 dark:hover:text-teal-300 transition-colors whitespace-nowrap"
                >
                  <Lightbulb className="w-3 h-3" />
                  <span>تبسيط</span>
                </button>
                <button
                  type="button"
                  onClick={() => onQuickFollowUp('أعطني تمريناً مشابهاً لهذا السؤال لأتدرب عليه مع الحل للتحقق لاحقاً.')}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-teal-50 dark:hover:bg-teal-950/50 text-slate-700 dark:text-slate-300 hover:text-teal-800 dark:hover:text-teal-300 transition-colors whitespace-nowrap"
                >
                  <Repeat className="w-3 h-3" />
                  <span>تمرين مشابه</span>
                </button>
                <button
                  type="button"
                  onClick={() => onQuickFollowUp('لخّص هذه الإجابة في نقاط مركزة للمراجعة السريعة.')}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-teal-50 dark:hover:bg-teal-950/50 text-slate-700 dark:text-slate-300 hover:text-teal-800 dark:hover:text-teal-300 transition-colors whitespace-nowrap"
                >
                  <ListChecks className="w-3 h-3" />
                  <span>تلخيص</span>
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
