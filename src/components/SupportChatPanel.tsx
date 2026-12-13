import {
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type KeyboardEvent,
} from 'react';
import type { User } from 'firebase/auth';
import {
  Download,
  FileText,
  Image as ImageIcon,
  Loader2,
  Mic,
  Paperclip,
  Send,
  ShieldCheck,
  Square,
  User as UserIcon,
  X,
} from 'lucide-react';
import {
  markSupportThreadRead,
  sendSupportChatMessage,
  subscribeSupportThreadMessages,
} from '../lib/firebase';
import type {
  SupportChatAttachment,
  SupportChatMessageItem,
} from '../types/chat';

interface SupportChatPanelProps {
  threadId: string;
  currentUser: User;
  viewerRole: 'user' | 'admin';
  headerTitle: string;
  headerSubtitle?: string;
  hasUnreadForViewer?: boolean;
  emptyStateText: string;
}

const MAX_SUPPORT_FILE_BYTES = 350 * 1024; // ~470KB data URL limit inside 520K rules bound

async function compressImageForSupport(file: File): Promise<SupportChatAttachment> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('تعذر قراءة الصورة.'));
    reader.onload = () => {
      const dataUrl = String(reader.result || '');
      const img = new Image();
      img.onerror = () => reject(new Error('تعذر معالجة الصورة المختارة.'));
      img.onload = () => {
        const maxDim = 1080;
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          if (width > height) {
            height = Math.round((height * maxDim) / width);
            width = maxDim;
          } else {
            width = Math.round((width * maxDim) / height);
            height = maxDim;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('تعذر ضغط الصورة.'));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);

        let quality = 0.78;
        let compressed = canvas.toDataURL('image/jpeg', quality);
        while (compressed.length > 490000 && quality > 0.35) {
          quality -= 0.12;
          compressed = canvas.toDataURL('image/jpeg', quality);
        }

        if (compressed.length > 515000) {
          reject(new Error('الصورة كبيرة جداً حتى بعد الضغط. جرب صورة أصغر.'));
          return;
        }

        resolve({
          kind: 'image',
          name: file.name || 'image.jpg',
          mimeType: 'image/jpeg',
          dataUrl: compressed,
          sizeBytes: Math.round((compressed.length * 3) / 4),
        });
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
  });
}

export function SupportChatPanel({
  threadId,
  currentUser,
  viewerRole,
  headerTitle,
  headerSubtitle,
  hasUnreadForViewer,
  emptyStateText,
}: SupportChatPanelProps) {
  const [messages, setMessages] = useState<SupportChatMessageItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [text, setText] = useState('');
  const [pendingAttachment, setPendingAttachment] = useState<SupportChatAttachment | null>(null);
  const [sending, setSending] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [zoomedImg, setZoomedImg] = useState<{ src: string; alt: string } | null>(null);

  // Voice recording state
  const [recording, setRecording] = useState(false);
  const [recordSec, setRecordSec] = useState(0);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<BlobPart[]>([]);
  const streamRef = useRef<MediaStream | null>(null);
  const timerRef = useRef<number | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setLoading(true);
    const unsub = subscribeSupportThreadMessages(
      threadId,
      (list) => {
        setMessages(list);
        setLoading(false);
      },
      (err) => {
        console.error(err);
        setLoading(false);
      }
    );
    return unsub;
  }, [threadId]);

  useEffect(() => {
    if (hasUnreadForViewer) {
      void markSupportThreadRead(threadId, viewerRole).catch(() => {});
    }
  }, [hasUnreadForViewer, threadId, viewerRole, messages.length]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearInterval(timerRef.current);
      streamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  const handleFilePick = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setErrorMsg(null);

    try {
      if (file.type.startsWith('image/')) {
        const compressed = await compressImageForSupport(file);
        setPendingAttachment(compressed);
        return;
      }

      if (file.size > MAX_SUPPORT_FILE_BYTES) {
        setErrorMsg('الحد الأقصى لحجم الملف أو الصوت في محادثة الدعم هو 350 كيلوبايت.');
        return;
      }

      const reader = new FileReader();
      reader.onerror = () => setErrorMsg('تعذر قراءة الملف المرفق.');
      reader.onload = () => {
        const dataUrl = String(reader.result || '');
        if (!dataUrl || dataUrl.length > 518000) {
          setErrorMsg('حجم الملف بعد الترميز يتجاوز الحد المسموح.');
          return;
        }
        const kind: SupportChatAttachment['kind'] = file.type.startsWith('audio/')
          ? 'audio'
          : 'file';
        setPendingAttachment({
          kind,
          name: file.name || 'file',
          mimeType: file.type || 'application/octet-stream',
          dataUrl,
          sizeBytes: file.size,
        });
      };
      reader.readAsDataURL(file);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'تعذر تجهيز المرفق.');
    }
  };

  const startVoiceRecord = async () => {
    if (recording || sending) return;
    setErrorMsg(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      const mimeType = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
        ? 'audio/webm;codecs=opus'
        : MediaRecorder.isTypeSupported('audio/webm')
          ? 'audio/webm'
          : 'audio/mp4';

      const recorder = new MediaRecorder(stream, {
        mimeType,
        audioBitsPerSecond: 24000,
      });
      recorderRef.current = recorder;
      chunksRef.current = [];

      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunksRef.current.push(ev.data);
      };

      recorder.onstop = () => {
        const cleanMime = mimeType.split(';')[0];
        const blob = new Blob(chunksRef.current, { type: cleanMime });
        stream.getTracks().forEach((t) => t.stop());

        if (blob.size > MAX_SUPPORT_FILE_BYTES) {
          setErrorMsg('التسجيل الصوتي طويل جداً. يرجى تسجيل رسالة أقصر (أقل من 90 ثانية).');
          return;
        }

        const reader = new FileReader();
        reader.onloadend = () => {
          const dataUrl = String(reader.result || '');
          if (!dataUrl || dataUrl.length > 518000) {
            setErrorMsg('حجم الفويس يتجاوز الحد المسموح.');
            return;
          }
          setPendingAttachment({
            kind: 'audio',
            name: `رسالة_صوتية_${recordSec || 1}ث.webm`,
            mimeType: cleanMime,
            dataUrl,
            sizeBytes: blob.size,
          });
        };
        reader.readAsDataURL(blob);
      };

      recorder.start();
      setRecording(true);
      setRecordSec(0);
      timerRef.current = window.setInterval(() => {
        setRecordSec((s) => {
          if (s >= 85) {
            stopVoiceRecord();
          }
          return s + 1;
        });
      }, 1000);
    } catch {
      setErrorMsg('تعذر الوصول إلى الميكروفون. يرجى السماح بإذن الصوت في المتصفح.');
    }
  };

  const stopVoiceRecord = () => {
    if (!recording) return;
    if (timerRef.current) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    recorderRef.current?.stop();
    setRecording(false);
  };

  const handleSend = async (customAtt?: SupportChatAttachment | null) => {
    const attToSend = customAtt !== undefined ? customAtt : pendingAttachment;
    const trimmed = text.trim();
    if ((!trimmed && !attToSend) || sending) return;

    setSending(true);
    setErrorMsg(null);
    const prevText = trimmed;
    const prevAtt = attToSend;

    if (customAtt === undefined) {
      setText('');
      setPendingAttachment(null);
    }

    try {
      await sendSupportChatMessage({
        threadId,
        user: currentUser,
        senderRole: viewerRole,
        text: prevText,
        attachment: prevAtt,
      });
    } catch {
      setText(prevText);
      setPendingAttachment(prevAtt);
      setErrorMsg('تعذر إرسال الرسالة. يرجى المحاولة مجدداً.');
    } finally {
      setSending(false);
    }
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      void handleSend();
    }
  };

  const formatTimer = (sec: number) => {
    const m = Math.floor(sec / 60).toString().padStart(2, '0');
    const s = (sec % 60).toString().padStart(2, '0');
    return `${m}:${s}`;
  };

  return (
    <div className="flex flex-col h-full min-h-[460px] bg-white dark:bg-[#11162A] rounded-2xl border border-indigo-100 dark:border-slate-800 overflow-hidden shadow-xs">
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*,audio/*,application/pdf,.txt,.md,.csv,.json,.doc,.docx"
        onChange={handleFilePick}
        className="hidden"
      />

      {/* Chat Header */}
      <div className="shrink-0 px-4 py-3 bg-[#FAFBFD] dark:bg-[#0E1325] border-b border-indigo-100 dark:border-slate-800 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-full bg-gradient-to-br from-[#5028E0] to-[#744BF7] text-white flex items-center justify-center shrink-0">
            {viewerRole === 'user' ? (
              <ShieldCheck className="w-4 h-4" />
            ) : (
              <UserIcon className="w-4 h-4" />
            )}
          </div>
          <div className="min-w-0">
            <div className="text-sm font-bold text-slate-900 dark:text-white truncate">
              {headerTitle}
            </div>
            {headerSubtitle && (
              <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                {headerSubtitle}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Messages Stream */}
      <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-3 bg-[#F8F9FE] dark:bg-[#0B1020]">
        {loading ? (
          <div className="py-16 flex flex-col items-center justify-center gap-2 text-slate-500">
            <Loader2 className="w-5 h-5 animate-spin text-[#5028E0]" />
            <span className="text-xs">جاري تحميل المحادثة...</span>
          </div>
        ) : messages.length === 0 ? (
          <div className="py-16 text-center max-w-sm mx-auto space-y-2">
            <div className="w-11 h-11 rounded-2xl bg-indigo-50 dark:bg-indigo-950/60 text-[#5028E0] dark:text-indigo-300 flex items-center justify-center mx-auto">
              <Send className="w-5 h-5" />
            </div>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              {emptyStateText}
            </p>
          </div>
        ) : (
          messages.map((msg) => {
            const isOwn = msg.senderRole === viewerRole;
            const timeStr = new Date(msg.createdAtMs).toLocaleTimeString('ar-EG', {
              hour: '2-digit',
              minute: '2-digit',
            });

            return (
              <div
                key={msg.id}
                className={`flex ${isOwn ? 'justify-start' : 'justify-end'}`}
              >
                <div
                  className={`max-w-[85%] sm:max-w-[75%] rounded-2xl px-4 py-2.5 space-y-2 shadow-2xs ${
                    isOwn
                      ? 'bg-[#5028E0] text-white'
                      : 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 border border-indigo-100 dark:border-slate-800'
                  }`}
                >
                  <div
                    className={`text-[10px] font-semibold flex items-center gap-1.5 ${
                      isOwn ? 'text-indigo-100' : 'text-[#5028E0] dark:text-indigo-300'
                    }`}
                  >
                    <span>{msg.senderRole === 'admin' ? 'الإدارة · الدعم الفني' : msg.senderName}</span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums opacity-85">{timeStr}</span>
                  </div>

                  {msg.attachmentKind === 'image' && msg.attachmentDataUrl && (
                    <button
                      type="button"
                      onClick={() =>
                        setZoomedImg({
                          src: msg.attachmentDataUrl!,
                          alt: msg.attachmentName || 'صورة مرفقة',
                        })
                      }
                      className="block rounded-xl overflow-hidden border border-white/20 hover:opacity-95 transition-opacity"
                    >
                      <img
                        src={msg.attachmentDataUrl}
                        alt={msg.attachmentName || 'صورة'}
                        className="max-h-60 object-cover rounded-xl"
                      />
                    </button>
                  )}

                  {msg.attachmentKind === 'audio' && msg.attachmentDataUrl && (
                    <div className="pt-0.5">
                      <audio
                        controls
                        src={msg.attachmentDataUrl}
                        className="h-9 max-w-[240px]"
                      />
                    </div>
                  )}

                  {msg.attachmentKind === 'file' && msg.attachmentDataUrl && (
                    <a
                      href={msg.attachmentDataUrl}
                      download={msg.attachmentName || 'attachment'}
                      className={`flex items-center justify-between gap-3 px-3 py-2 rounded-xl text-xs border transition-colors ${
                        isOwn
                          ? 'bg-white/15 border-white/25 text-white hover:bg-white/25'
                          : 'bg-[#F4F5FB] dark:bg-slate-800 border-indigo-100 dark:border-slate-700 text-slate-800 dark:text-slate-100 hover:border-[#5028E0]'
                      }`}
                    >
                      <span className="inline-flex items-center gap-2 min-w-0">
                        <FileText className="w-4 h-4 shrink-0" />
                        <span className="truncate">{msg.attachmentName || 'ملف مرفق'}</span>
                      </span>
                      <Download className="w-3.5 h-3.5 shrink-0" />
                    </a>
                  )}

                  {msg.text && (
                    <p className="text-xs sm:text-sm leading-relaxed whitespace-pre-wrap">
                      {msg.text}
                    </p>
                  )}
                </div>
              </div>
            );
          })
        )}
        <div ref={endRef} />
      </div>

      {/* Composer */}
      <div className="shrink-0 p-3 bg-white dark:bg-[#11162A] border-t border-indigo-100 dark:border-slate-800 space-y-2">
        {errorMsg && (
          <div className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs text-rose-700 dark:text-rose-300">
            <span>{errorMsg}</span>
            <button type="button" onClick={() => setErrorMsg(null)} aria-label="إغلاق">
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {pendingAttachment && (
          <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[#F4F5FB] dark:bg-slate-900 border border-indigo-200 dark:border-slate-700 text-xs">
            <div className="flex items-center gap-2 min-w-0">
              {pendingAttachment.kind === 'image' ? (
                <img
                  src={pendingAttachment.dataUrl}
                  alt={pendingAttachment.name}
                  className="w-9 h-9 rounded-lg object-cover shrink-0"
                />
              ) : pendingAttachment.kind === 'audio' ? (
                <audio controls src={pendingAttachment.dataUrl} className="h-8 max-w-[200px]" />
              ) : (
                <FileText className="w-4 h-4 text-[#5028E0] shrink-0" />
              )}
              <span className="truncate font-medium text-slate-800 dark:text-slate-200">
                {pendingAttachment.name}
              </span>
            </div>

            <button
              type="button"
              onClick={() => setPendingAttachment(null)}
              className="p-1 text-slate-400 hover:text-rose-600"
              aria-label="إزالة المرفق"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        <div className="flex items-end gap-1.5 p-1.5 rounded-2xl border border-indigo-200 dark:border-slate-700 bg-[#F9FAFF] dark:bg-slate-900 focus-within:border-[#5028E0] focus-within:ring-2 focus-within:ring-indigo-500/20">
          <button
            type="button"
            disabled={sending || recording}
            onClick={() => fileInputRef.current?.click()}
            title="إرفاق صورة أو ملف"
            aria-label="إرفاق صورة أو ملف"
            className="p-2 rounded-xl text-slate-500 hover:text-[#5028E0] hover:bg-indigo-50 dark:hover:bg-slate-800 transition-colors shrink-0 disabled:opacity-50"
          >
            <Paperclip className="w-4 h-4" />
          </button>

          {recording ? (
            <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 shrink-0">
              <span className="text-xs font-mono font-bold text-rose-700 dark:text-rose-300 tabular-nums">
                {formatTimer(recordSec)}
              </span>
              <button
                type="button"
                onClick={stopVoiceRecord}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-rose-600 text-white text-[11px] font-semibold"
              >
                <Square className="w-3 h-3 fill-current" />
                <span>إيقاف</span>
              </button>
            </div>
          ) : (
            <button
              type="button"
              disabled={sending}
              onClick={startVoiceRecord}
              title="تسجيل فويس وإرساله"
              aria-label="تسجيل فويس"
              className="p-2 rounded-xl text-slate-500 hover:text-[#5028E0] hover:bg-indigo-50 dark:hover:bg-slate-800 transition-colors shrink-0 disabled:opacity-50"
            >
              <Mic className="w-4 h-4" />
            </button>
          )}

          <textarea
            rows={1}
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="اكتب رسالتك أو أرفق صورة / ملف / فويس..."
            className="flex-1 resize-none bg-transparent py-2 px-1 text-xs sm:text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none max-h-28 overflow-y-auto"
          />

          <button
            type="button"
            disabled={sending || recording || (!text.trim() && !pendingAttachment)}
            onClick={() => void handleSend()}
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-gradient-to-l from-[#5028E0] to-[#6B46F6] hover:from-[#4320C7] hover:to-[#5B35EB] disabled:from-slate-300 disabled:to-slate-300 dark:disabled:from-slate-800 dark:disabled:to-slate-800 text-white disabled:text-slate-500 text-xs font-semibold transition-all shrink-0"
          >
            {sending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
            <span>إرسال</span>
          </button>
        </div>

        <div className="flex items-center justify-center gap-3 text-[10px] text-slate-400">
          <span className="inline-flex items-center gap-1">
            <ImageIcon className="w-3 h-3" /> صور مضغوطة تلقائياً
          </span>
          <span>·</span>
          <span className="inline-flex items-center gap-1">
            <FileText className="w-3 h-3" /> ملفات PDF ومستندات
          </span>
          <span>·</span>
          <span className="inline-flex items-center gap-1">
            <Mic className="w-3 h-3" /> رسائل صوتية مباشرة
          </span>
        </div>
      </div>

      {zoomedImg && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setZoomedImg(null)}
        >
          <button
            type="button"
            onClick={() => setZoomedImg(null)}
            className="absolute top-4 left-4 p-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white"
            aria-label="إغلاق"
          >
            <X className="w-5 h-5" />
          </button>
          <img
            src={zoomedImg.src}
            alt={zoomedImg.alt}
            onClick={(e) => e.stopPropagation()}
            className="max-h-[88vh] max-w-[92vw] rounded-2xl object-contain"
          />
        </div>
      )}
    </div>
  );
}
