import { useEffect, useRef, useState } from 'react';
import { CheckCircle2, Loader2, Mic, Send, Square, FileAudio } from 'lucide-react';
import type { LocalAttachment } from '../types/chat';

interface VoiceControlsProps {
  disabled?: boolean;
  onAttachVoice: (attachment: LocalAttachment) => void;
  onSendRecitation?: (attachment: LocalAttachment) => void;
  onInsertTranscript: (text: string) => void;
  onError: (message: string) => void;
}

export function VoiceControls({
  disabled,
  onAttachVoice,
  onSendRecitation,
  onInsertTranscript,
  onError,
}: VoiceControlsProps) {
  const [recording, setRecording] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [transcribing, setTranscribing] = useState(false);
  const [recordedAudio, setRecordedAudio] = useState<{
    base64: string;
    mimeType: string;
    previewUrl: string;
    sizeBytes: number;
  } | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<BlobPart[]>([]);
  const streamRef = useRef<MediaStream | null>(null);
  const timerRef = useRef<number | null>(null);
  const isMountedRef = useRef(true);
  const pendingPreviewUrlRef = useRef<string | null>(null);

  const revokePendingUrlIfUnused = () => {
    if (pendingPreviewUrlRef.current) {
      URL.revokeObjectURL(pendingPreviewUrlRef.current);
      pendingPreviewUrlRef.current = null;
    }
  };

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      if (timerRef.current) window.clearInterval(timerRef.current);
      streamRef.current?.getTracks().forEach((t) => t.stop());
      revokePendingUrlIfUnused();
    };
  }, []);

  const formatTimer = (sec: number) => {
    const m = Math.floor(sec / 60).toString().padStart(2, '0');
    const s = (sec % 60).toString().padStart(2, '0');
    return `${m}:${s}`;
  };

  const startRecording = async () => {
    if (disabled || recording) return;
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      onError('متصفحك لا يدعم التسجيل الصوتي المباشر.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;

      const mimeType = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
        ? 'audio/webm;codecs=opus'
        : MediaRecorder.isTypeSupported('audio/webm')
          ? 'audio/webm'
          : 'audio/mp4';

      const recorder = new MediaRecorder(stream, { mimeType });
      mediaRecorderRef.current = recorder;
      chunksRef.current = [];

      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };

      recorder.onstop = () => {
        const cleanMime = mimeType.split(';')[0];
        const blob = new Blob(chunksRef.current, { type: cleanMime });
        stream.getTracks().forEach((t) => t.stop());

        if (!isMountedRef.current) return;

        if (blob.size < 250) {
          onError('لم يتم التقاط صوت كافٍ. تحدث بوضوح ثم أوقف التسجيل.');
          return;
        }
        if (blob.size > 2.8 * 1024 * 1024) {
          onError('التسجيل الصوتي طويل جداً. يرجى تقسيمه لمقاطع أقصر.');
          return;
        }

        revokePendingUrlIfUnused();
        const previewUrl = URL.createObjectURL(blob);
        pendingPreviewUrlRef.current = previewUrl;

        const reader = new FileReader();
        reader.onerror = () => {
          revokePendingUrlIfUnused();
          if (isMountedRef.current) onError('تعذر قراءة التسجيل الصوتي.');
        };
        reader.onloadend = () => {
          if (!isMountedRef.current) {
            revokePendingUrlIfUnused();
            return;
          }
          const result = String(reader.result || '');
          const base64 = result.includes(',') ? result.split(',')[1] : '';
          if (base64) {
            setRecordedAudio({
              base64,
              mimeType: cleanMime,
              previewUrl,
              sizeBytes: blob.size,
            });
          } else {
            revokePendingUrlIfUnused();
          }
        };
        reader.readAsDataURL(blob);
      };

      revokePendingUrlIfUnused();
      recorder.start();
      setRecording(true);
      setElapsedSec(0);
      setRecordedAudio(null);
      timerRef.current = window.setInterval(() => {
        setElapsedSec((prev) => {
          if (prev >= 119) {
            stopRecording();
          }
          return prev + 1;
        });
      }, 1000);
    } catch {
      onError('تعذر الوصول إلى الميكروفون. يرجى السماح بإذن الصوت في المتصفح.');
    }
  };

  const stopRecording = () => {
    if (!recording) return;
    if (timerRef.current) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    mediaRecorderRef.current?.stop();
    setRecording(false);
  };

  const buildAttachmentFromRecorded = (): LocalAttachment | null => {
    if (!recordedAudio) return null;
    // Hand ownership of previewUrl to the message attachment so it isn't revoked
    pendingPreviewUrlRef.current = null;
    return {
      id: `voice_${Date.now()}`,
      name: `رسالة_صوتية_${formatTimer(elapsedSec).replace(':', '-')}.webm`,
      mimeType: recordedAudio.mimeType,
      sizeBytes: recordedAudio.sizeBytes,
      data: recordedAudio.base64,
      previewUrl: recordedAudio.previewUrl,
      kind: 'audio',
    };
  };

  const handleAttachAsVoiceNote = () => {
    const att = buildAttachmentFromRecorded();
    if (!att) return;
    onAttachVoice(att);
    setRecordedAudio(null);
  };

  const handleSendRecitation = () => {
    const att = buildAttachmentFromRecorded();
    if (!att || !onSendRecitation) return;
    onSendRecitation(att);
    setRecordedAudio(null);
  };

  const handleDiscardRecorded = () => {
    revokePendingUrlIfUnused();
    setRecordedAudio(null);
  };

  const handleTranscribeToInput = async () => {
    if (!recordedAudio) return;
    setTranscribing(true);
    try {
      const res = await fetch('/api/transcribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          audioBase64: recordedAudio.base64,
          mimeType: recordedAudio.mimeType,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'فشل تحويل الصوت إلى نص.');
      }
      if (data.text) {
        onInsertTranscript(data.text);
      } else {
        onError('لم يتم التعرّف على كلام واضح في التسجيل.');
      }
      revokePendingUrlIfUnused();
      setRecordedAudio(null);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'تعذر تفريغ التسجيل الصوتي.');
    } finally {
      setTranscribing(false);
    }
  };

  if (recording) {
    return (
      <div className="flex items-center gap-2 px-2.5 py-1.5 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800/70">
        <span className="w-2 h-2 rounded-full bg-rose-500 animate-pulse" aria-hidden="true" />
        <span className="text-xs font-mono font-semibold text-rose-700 dark:text-rose-300 tabular-nums">
          {formatTimer(elapsedSec)}
        </span>
        <button
          type="button"
          onClick={stopRecording}
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-medium transition-colors whitespace-nowrap"
        >
          <Square className="w-3 h-3 fill-current" />
          <span>إيقاف</span>
        </button>
      </div>
    );
  }

  if (recordedAudio) {
    return (
      <div className="flex flex-wrap items-center gap-1.5 px-2 py-1.5 rounded-xl bg-indigo-50 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-800">
        <audio
          controls
          src={recordedAudio.previewUrl}
          className="h-7 max-w-[160px] sm:max-w-[190px]"
          aria-label="معاينة التسجيل الصوتي"
        />
        {onSendRecitation && (
          <button
            type="button"
            onClick={handleSendRecitation}
            disabled={transcribing}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-medium transition-colors whitespace-nowrap"
            title="إرسال التسجيل لتسميع الحفظ وتصحيح القراءة أو النطق"
          >
            <CheckCircle2 className="w-3 h-3" />
            <span>تسميع وتصحيح</span>
          </button>
        )}
        <button
          type="button"
          onClick={handleAttachAsVoiceNote}
          disabled={transcribing}
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#5028E0] hover:bg-[#4320C7] text-white text-xs font-medium transition-colors whitespace-nowrap"
          title="إرفاق الفويس مباشرة ليفهمه المساعد"
        >
          <Send className="w-3 h-3" />
          <span>إرفاق الفويس</span>
        </button>
        <button
          type="button"
          onClick={handleTranscribeToInput}
          disabled={transcribing}
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-medium transition-colors whitespace-nowrap"
          title="تحويل التسجيل إلى نص مكتوب"
        >
          {transcribing ? (
            <Loader2 className="w-3 h-3 animate-spin" />
          ) : (
            <FileAudio className="w-3 h-3" />
          )}
          <span>{transcribing ? 'جاري النسخ...' : 'تحويل لنص'}</span>
        </button>
        <button
          type="button"
          onClick={handleDiscardRecorded}
          disabled={transcribing}
          className="px-2 py-1 text-xs text-slate-500 hover:text-rose-600 dark:hover:text-rose-400"
        >
          إلغاء
        </button>
      </div>
    );
  }

  return (
    <button
      type="button"
      onClick={startRecording}
      disabled={disabled}
      title="تسجيل رسالة صوتية أو تسميع"
      aria-label="تسجيل رسالة صوتية أو تسميع"
      className="p-2.5 rounded-xl text-slate-500 hover:text-[#5028E0] dark:text-slate-400 dark:hover:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-slate-800 transition-colors disabled:opacity-50"
    >
      <Mic className="w-5 h-5" />
    </button>
  );
}
