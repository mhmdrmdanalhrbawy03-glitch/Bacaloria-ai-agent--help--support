import {
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type KeyboardEvent,
} from 'react';
import type { User } from 'firebase/auth';
import {
  CheckCheck,
  Download,
  FileText,
  Headphones,
  HelpCircle,
  Image as ImageIcon,
  Loader2,
  Mic,
  MoreHorizontal,
  Paperclip,
  Send,
  ShieldCheck,
  Smile,
  Square,
  User as UserIcon,
  UserCheck,
  X,
} from 'lucide-react';
import {
  ensureSupportThreadForUser,
  markSupportThreadRead,
  resolveUserPhotoUrl,
  sendSupportChatMessage,
  setSupportThreadTyping,
  subscribeSupportThread,
  subscribeSupportThreadMessages,
} from '../lib/firebase';
import type {
  SupportChatAttachment,
  SupportChatMessageItem,
  SupportThreadItem,
} from '../types/chat';
import { UserAvatar } from './UserAvatar';

export interface SupportQuickPrompt {
  label: string;
  promptText: string;
  focusOnly?: boolean;
  icon?: 'upload' | 'feature' | 'account' | 'other';
}

interface SupportChatPanelProps {
  threadId: string;
  currentUser: User;
  viewerRole: 'user' | 'admin';
  headerTitle: string;
  headerSubtitle?: string;
  otherUserPhotoUrl?: string | null;
  onlineLabel?: string;
  hasUnreadForViewer?: boolean;
  emptyStateText: string;
  quickPrompts?: SupportQuickPrompt[];
  containerClassName?: string;
}

const SUPPORT_EMOJIS = ['😊', '👋', '🙏', '👍', '✅', '❤️', '📚', '💡'];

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
  otherUserPhotoUrl,
  onlineLabel,
  hasUnreadForViewer,
  emptyStateText,
  quickPrompts,
  containerClassName,
}: SupportChatPanelProps) {
  const [messages, setMessages] = useState<SupportChatMessageItem[]>([]);
  const [thread, setThread] = useState<SupportThreadItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [text, setText] = useState('');
  const [pendingAttachment, setPendingAttachment] = useState<SupportChatAttachment | null>(null);
  const [sending, setSending] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [zoomedImg, setZoomedImg] = useState<{ src: string; alt: string } | null>(null);
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [isOtherTyping, setIsOtherTyping] = useState(false);

  // Voice recording state
  const [recording, setRecording] = useState(false);
  const [recordSec, setRecordSec] = useState(0);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<BlobPart[]>([]);
  const streamRef = useRef<MediaStream | null>(null);
  const timerRef = useRef<number | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const emojiMenuRef = useRef<HTMLDivElement | null>(null);
  const endRef = useRef<HTMLDivElement | null>(null);

  // Live typing & real read-receipt tracking refs
  const lastMarkedReadSigRef = useRef<string>('');
  const lastTypingPingAtRef = useRef<number>(0);
  const typingActiveSentRef = useRef<boolean>(false);
  const typingStopTimeoutRef = useRef<number | null>(null);
  const otherTypingExpireTimeoutRef = useRef<number | null>(null);
  const prevOtherTypingAtRef = useRef<number | undefined>(undefined);
  const isFirstThreadSnapRef = useRef<boolean>(true);

  useEffect(() => {
    setLoading(true);
    lastMarkedReadSigRef.current = '';
    isFirstThreadSnapRef.current = true;
    prevOtherTypingAtRef.current = undefined;
    setIsOtherTyping(false);

    const unsubMsgs = subscribeSupportThreadMessages(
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

    const unsubThread = subscribeSupportThread(
      threadId,
      (t) => {
        setThread(t);
        const otherTyping = viewerRole === 'user' ? Boolean(t?.adminTyping) : Boolean(t?.userTyping);
        const otherTypingAt = viewerRole === 'user' ? t?.adminTypingAtMs : t?.userTypingAtMs;

        if (!otherTyping) {
          setIsOtherTyping(false);
          if (otherTypingExpireTimeoutRef.current) {
            window.clearTimeout(otherTypingExpireTimeoutRef.current);
            otherTypingExpireTimeoutRef.current = null;
          }
        } else {
          const changed = otherTypingAt !== prevOtherTypingAtRef.current;
          const isRecentOnMount =
            isFirstThreadSnapRef.current &&
            typeof otherTypingAt === 'number' &&
            Math.abs(Date.now() - otherTypingAt) < 20000;

          if (changed || isRecentOnMount) {
            setIsOtherTyping(true);
            if (otherTypingExpireTimeoutRef.current) {
              window.clearTimeout(otherTypingExpireTimeoutRef.current);
            }
            otherTypingExpireTimeoutRef.current = window.setTimeout(() => {
              setIsOtherTyping(false);
            }, 9500);
          }
        }
        prevOtherTypingAtRef.current = otherTypingAt;
        isFirstThreadSnapRef.current = false;
      },
      (err) => {
        console.error(err);
      }
    );

    return () => {
      unsubMsgs();
      unsubThread();
      if (otherTypingExpireTimeoutRef.current) {
        window.clearTimeout(otherTypingExpireTimeoutRef.current);
        otherTypingExpireTimeoutRef.current = null;
      }
    };
  }, [threadId, viewerRole]);

  // Real read receipt: mark thread read ONLY when the viewer actually opens & views unread incoming messages
  useEffect(() => {
    if (!thread) return;
    const incomingRole = viewerRole === 'admin' ? 'user' : 'admin';
    const incomingMsgs = messages.filter((m) => m.senderRole === incomingRole);
    const latestIncomingMs =
      incomingMsgs.length > 0 ? incomingMsgs[incomingMsgs.length - 1].createdAtMs : 0;

    const viewerLastReadMs =
      viewerRole === 'admin' ? thread.adminLastReadAtMs ?? 0 : thread.userLastReadAtMs ?? 0;
    const unreadFlag =
      Boolean(hasUnreadForViewer) ||
      (viewerRole === 'admin' ? thread.unreadByAdmin : thread.unreadByUser);
    const needsReadSync =
      unreadFlag || (latestIncomingMs > 0 && latestIncomingMs > viewerLastReadMs + 500);

    if (!needsReadSync) return;

    const sig = `${threadId}:${viewerRole}:${incomingMsgs.length}:${latestIncomingMs}:${unreadFlag}`;
    if (lastMarkedReadSigRef.current === sig) return;
    lastMarkedReadSigRef.current = sig;

    void markSupportThreadRead(threadId, viewerRole).catch(() => {
      lastMarkedReadSigRef.current = '';
    });
  }, [thread, messages, hasUnreadForViewer, threadId, viewerRole]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, isOtherTyping]);

  // Clear local typing ping on unmount or thread switch
  useEffect(() => {
    return () => {
      if (typingStopTimeoutRef.current) {
        window.clearTimeout(typingStopTimeoutRef.current);
      }
      if (typingActiveSentRef.current) {
        typingActiveSentRef.current = false;
        void setSupportThreadTyping(threadId, viewerRole, false);
      }
    };
  }, [threadId, viewerRole]);

  useEffect(() => {
    const handleClickOutside = (ev: MouseEvent) => {
      if (showEmojiPicker && emojiMenuRef.current && !emojiMenuRef.current.contains(ev.target as Node)) {
        setShowEmojiPicker(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      if (timerRef.current) window.clearInterval(timerRef.current);
      streamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, [showEmojiPicker]);

  const stopTypingSignal = () => {
    if (typingStopTimeoutRef.current) {
      window.clearTimeout(typingStopTimeoutRef.current);
      typingStopTimeoutRef.current = null;
    }
    if (typingActiveSentRef.current) {
      typingActiveSentRef.current = false;
      void setSupportThreadTyping(threadId, viewerRole, false);
    }
  };

  const triggerTypingSignal = async (nextVal: string) => {
    if (!nextVal.trim()) {
      stopTypingSignal();
      return;
    }

    if (typingStopTimeoutRef.current) {
      window.clearTimeout(typingStopTimeoutRef.current);
    }
    typingStopTimeoutRef.current = window.setTimeout(() => {
      stopTypingSignal();
    }, 3400);

    const now = Date.now();
    if (!typingActiveSentRef.current || now - lastTypingPingAtRef.current > 2400) {
      lastTypingPingAtRef.current = now;
      typingActiveSentRef.current = true;
      if (viewerRole === 'user' && !thread) {
        await ensureSupportThreadForUser(currentUser).catch(() => {});
      }
      void setSupportThreadTyping(threadId, viewerRole, true);
    }
  };

  const attachRawFile = async (file: File) => {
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

  const handleFilePick = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    await attachRawFile(file);
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLTextAreaElement>) => {
    const items = Array.from(e.clipboardData?.items || []);
    const imgItem = items.find((item) => item.type.startsWith('image/'));
    if (imgItem) {
      const file = imgItem.getAsFile();
      if (file) {
        e.preventDefault();
        void attachRawFile(file);
      }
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

        if (blob.size < 250) {
          setErrorMsg('التسجيل قصير جداً، حاول التحدث لفترة أطول قليلاً.');
          return;
        }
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

    if (typingStopTimeoutRef.current) {
      window.clearTimeout(typingStopTimeoutRef.current);
      typingStopTimeoutRef.current = null;
    }
    typingActiveSentRef.current = false;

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

  // Compute real read status per own message
  const isMessageReadByRecipient = (msg: SupportChatMessageItem): boolean => {
    if (!thread) return false;
    if (msg.senderRole === 'user') {
      if (thread.unreadByAdmin) return false;
      if (typeof thread.adminLastReadAtMs !== 'number') return false;
      return msg.createdAtMs <= thread.adminLastReadAtMs + 800;
    }
    if (thread.unreadByUser) return false;
    if (typeof thread.userLastReadAtMs !== 'number') return false;
    return msg.createdAtMs <= thread.userLastReadAtMs + 800;
  };

  const ownMessages = messages.filter((m) => m.senderRole === viewerRole);
  const lastSeenOwnMsgId =
    [...ownMessages].reverse().find((m) => isMessageReadByRecipient(m))?.id ?? null;

  return (
    <div
      className={`flex flex-col bg-white dark:bg-[#11162A] rounded-2xl sm:rounded-3xl border border-indigo-100 dark:border-slate-800 overflow-hidden shadow-sm ${
        containerClassName || 'h-full min-h-[340px]'
      }`}
    >
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*,audio/*,application/pdf,.txt,.md,.csv,.json,.doc,.docx"
        onChange={handleFilePick}
        className="hidden"
      />

      {/* Chat Header */}
      <div className="shrink-0 px-4 sm:px-5 py-3.5 bg-[#FAFBFD] dark:bg-[#0E1325] border-b border-indigo-100 dark:border-slate-800 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="relative shrink-0">
            {viewerRole === 'user' ? (
              <div className="w-10 h-10 rounded-full bg-gradient-to-br from-[#5028E0] to-[#3B82F6] text-white flex items-center justify-center shadow-xs">
                <Headphones className="w-5 h-5" />
              </div>
            ) : (
              <UserAvatar
                src={otherUserPhotoUrl || thread?.userPhotoURL}
                name={headerTitle}
                sizeClass="w-10 h-10"
                textClass="text-sm"
                className="shadow-xs border border-indigo-200 dark:border-slate-700"
                fallbackIcon={<UserIcon className="w-5 h-5" />}
              />
            )}
            <span className="absolute -bottom-0.5 -left-0.5 w-3 h-3 rounded-full bg-emerald-500 ring-2 ring-white dark:ring-[#0E1325]" />
          </div>
          <div className="min-w-0">
            <div className="text-sm sm:text-[15px] font-extrabold text-slate-900 dark:text-white truncate">
              {headerTitle}
            </div>
            {isOtherTyping ? (
              <div className="text-[11px] sm:text-xs font-bold text-[#5028E0] dark:text-sky-400 flex items-center gap-1.5">
                <span>{viewerRole === 'user' ? 'فريق الدعم الفني يكتب الآن...' : 'الطالب يكتب الآن...'}</span>
              </div>
            ) : headerSubtitle ? (
              <div className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-400 truncate">
                {headerSubtitle}
              </div>
            ) : null}
          </div>
        </div>

        {onlineLabel && (
          <div className="shrink-0 inline-flex items-center gap-1.5 text-xs font-bold text-emerald-600 dark:text-emerald-400 whitespace-nowrap">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            <span>{onlineLabel}</span>
          </div>
        )}
      </div>

      {/* Messages Stream */}
      <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-3.5 bg-[#F7F8FD] dark:bg-[#0B1020]">
        {loading ? (
          <div className="py-16 flex flex-col items-center justify-center gap-2 text-slate-500">
            <Loader2 className="w-5 h-5 animate-spin text-[#5028E0]" />
            <span className="text-xs">جاري تحميل المحادثة...</span>
          </div>
        ) : messages.length === 0 ? (
          <div className="py-12 text-center max-w-md mx-auto space-y-3">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-indigo-50 to-sky-50 dark:from-indigo-950/70 dark:to-slate-900 text-[#5028E0] dark:text-indigo-300 flex items-center justify-center mx-auto border border-indigo-100 dark:border-indigo-900/50">
              <Headphones className="w-6 h-6" />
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
            const isUserBubbleStyle = viewerRole === 'user' && isOwn;
            const seenByOther = isOwn ? isMessageReadByRecipient(msg) : false;
            const showSeenText = isOwn && seenByOther && msg.id === lastSeenOwnMsgId;

            return (
              <div
                key={msg.id}
                className={`flex items-end gap-2 ${isOwn ? 'justify-start' : 'justify-end'}`}
              >
                {isOwn && (
                  viewerRole === 'user' ? (
                    <UserAvatar
                      src={resolveUserPhotoUrl(currentUser)}
                      name={currentUser.displayName || currentUser.email || 'أنت'}
                      alt={currentUser.displayName || 'أنت'}
                      sizeClass="w-7 h-7 sm:w-8 sm:h-8"
                      className="border border-indigo-200 dark:border-slate-700"
                      fallbackIcon={<UserIcon className="w-4 h-4" />}
                    />
                  ) : (
                    <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-[#5028E0] text-white flex items-center justify-center shrink-0">
                      <ShieldCheck className="w-4 h-4" />
                    </div>
                  )
                )}

                <div
                  className={`max-w-[82%] sm:max-w-[72%] rounded-2xl px-4 py-2.5 space-y-2 shadow-2xs ${
                    isUserBubbleStyle
                      ? 'bg-gradient-to-l from-[#E5EEFF] to-[#EEF4FF] dark:from-indigo-950/80 dark:to-slate-800 text-slate-900 dark:text-slate-100 border border-sky-200/80 dark:border-indigo-700/60 rounded-br-sm'
                      : isOwn
                        ? 'bg-[#5028E0] text-white rounded-br-sm'
                        : 'bg-gradient-to-l from-[#F4EEFF] to-white dark:from-slate-900 dark:to-slate-900 text-slate-900 dark:text-slate-100 border border-indigo-100 dark:border-slate-800 rounded-bl-sm'
                  }`}
                >
                  <div
                    className={`text-[10px] font-bold flex items-center justify-between gap-2 ${
                      isUserBubbleStyle
                        ? 'text-[#3D1CC4] dark:text-indigo-300'
                        : isOwn
                          ? 'text-indigo-100'
                          : 'text-[#5028E0] dark:text-indigo-300'
                    }`}
                  >
                    <span>{msg.senderRole === 'admin' ? 'فريق الدعم الفني' : msg.senderName}</span>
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
                      className="block rounded-xl overflow-hidden border border-indigo-200/50 dark:border-white/15 hover:opacity-95 transition-opacity"
                    >
                      <img
                        src={msg.attachmentDataUrl}
                        alt={msg.attachmentName || 'صورة'}
                        loading="lazy"
                        onError={(e) => {
                          e.currentTarget.style.display = 'none';
                        }}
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
                        isOwn && !isUserBubbleStyle
                          ? 'bg-white/15 border-white/25 text-white hover:bg-white/25'
                          : 'bg-white/90 dark:bg-slate-800 border-indigo-100 dark:border-slate-700 text-slate-800 dark:text-slate-100 hover:border-[#5028E0]'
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

                  <div
                    className={`flex items-center justify-end gap-1.5 text-[10px] tabular-nums ${
                      isUserBubbleStyle
                        ? 'text-slate-500 dark:text-slate-400'
                        : isOwn
                          ? 'text-indigo-100/90'
                          : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    {showSeenText && (
                      <span
                        className={`font-semibold ${
                          isOwn && !isUserBubbleStyle
                            ? 'text-sky-200'
                            : 'text-[#0284C7] dark:text-sky-400'
                        }`}
                      >
                        {viewerRole === 'user' ? 'شاهدتها الإدارة' : 'تمت القراءة'}
                      </span>
                    )}
                    <span>{timeStr}</span>
                    {isOwn && (
                      <span
                        title={
                          seenByOther
                            ? viewerRole === 'user'
                              ? 'تمت المشاهدة من الإدارة'
                              : 'قرأها الطالب'
                            : viewerRole === 'user'
                              ? 'تم الإرسال · بانتظار مشاهدة الإدارة'
                              : 'تم الإرسال · بانتظار قراءة الطالب'
                        }
                        className="inline-flex items-center"
                      >
                        <CheckCheck
                          className={`w-4 h-4 transition-colors ${
                            seenByOther
                              ? isOwn && !isUserBubbleStyle
                                ? 'text-sky-300'
                                : 'text-[#0EA5E9] dark:text-sky-400'
                              : isOwn && !isUserBubbleStyle
                                ? 'text-white/45'
                                : 'text-slate-400/75 dark:text-slate-500'
                          }`}
                        />
                      </span>
                    )}
                  </div>
                </div>

                {!isOwn && (
                  msg.senderRole === 'admin' ? (
                    <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-gradient-to-br from-[#5028E0] to-[#3B82F6] text-white flex items-center justify-center shrink-0 shadow-2xs">
                      <Headphones className="w-4 h-4" />
                    </div>
                  ) : (
                    <UserAvatar
                      src={otherUserPhotoUrl || thread?.userPhotoURL}
                      name={msg.senderName || thread?.userName || headerTitle}
                      sizeClass="w-7 h-7 sm:w-8 sm:h-8"
                      className="shadow-2xs border border-indigo-200 dark:border-slate-700"
                      fallbackIcon={<UserIcon className="w-4 h-4" />}
                    />
                  )
                )}
              </div>
            );
          })
        )}

        {/* Real-time Typing Indicator Bubble */}
        {isOtherTyping && (
          <div className="flex items-end gap-2 justify-end">
            <div className="rounded-2xl rounded-bl-sm px-4 py-2.5 bg-gradient-to-l from-[#F4EEFF] to-white dark:from-slate-900 dark:to-slate-900 border border-indigo-200/80 dark:border-slate-700 shadow-2xs flex items-center gap-2.5">
              <span className="text-[11px] font-bold text-[#5028E0] dark:text-indigo-300">
                {viewerRole === 'user' ? 'الإدارة تكتب الآن' : `${headerTitle} يكتب الآن`}
              </span>
              <span className="inline-flex items-center gap-1" aria-hidden="true">
                <span className="w-1.5 h-1.5 rounded-full bg-[#5028E0] dark:bg-sky-400 animate-bounce [animation-delay:-0.3s]" />
                <span className="w-1.5 h-1.5 rounded-full bg-[#5028E0] dark:bg-sky-400 animate-bounce [animation-delay:-0.15s]" />
                <span className="w-1.5 h-1.5 rounded-full bg-[#5028E0] dark:bg-sky-400 animate-bounce" />
              </span>
            </div>
            {viewerRole === 'user' ? (
              <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-gradient-to-br from-[#5028E0] to-[#3B82F6] text-white flex items-center justify-center shrink-0 shadow-2xs">
                <Headphones className="w-4 h-4" />
              </div>
            ) : (
              <UserAvatar
                src={otherUserPhotoUrl || thread?.userPhotoURL}
                name={headerTitle}
                sizeClass="w-7 h-7 sm:w-8 sm:h-8"
                className="shadow-2xs border border-indigo-200 dark:border-slate-700"
                fallbackIcon={<UserIcon className="w-4 h-4" />}
              />
            )}
          </div>
        )}

        <div ref={endRef} />
      </div>

      {/* Composer + Quick Prompt Chips */}
      <div className="shrink-0 p-3 sm:px-4 sm:py-3.5 bg-white dark:bg-[#11162A] border-t border-indigo-100 dark:border-slate-800 space-y-2.5">
        {viewerRole === 'user' && quickPrompts && quickPrompts.length > 0 && (
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
            {quickPrompts.map((qp) => (
              <button
                key={qp.label}
                type="button"
                onClick={() => {
                  if (!qp.focusOnly && qp.promptText) {
                    setText(qp.promptText);
                    void triggerTypingSignal(qp.promptText);
                  }
                  textareaRef.current?.focus();
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#F4F6FD] dark:bg-slate-900 hover:bg-indigo-50 dark:hover:bg-indigo-950/60 border border-indigo-200/80 dark:border-slate-700 hover:border-[#5028E0] text-xs font-semibold text-slate-700 dark:text-slate-200 whitespace-nowrap shrink-0 transition-colors shadow-2xs"
              >
                {qp.icon === 'upload' ? (
                  <Download className="w-3.5 h-3.5 text-[#5028E0] dark:text-indigo-300" />
                ) : qp.icon === 'feature' ? (
                  <HelpCircle className="w-3.5 h-3.5 text-[#5028E0] dark:text-indigo-300" />
                ) : qp.icon === 'account' ? (
                  <UserCheck className="w-3.5 h-3.5 text-[#5028E0] dark:text-indigo-300" />
                ) : (
                  <MoreHorizontal className="w-3.5 h-3.5 text-[#5028E0] dark:text-indigo-300" />
                )}
                <span>{qp.label}</span>
              </button>
            ))}
          </div>
        )}

        {viewerRole === 'admin' && (
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
            {[
              'أهلاً بك! تم استلام رسالتك وجارٍ المتابعة معك فوراً.',
              'تم حل المشكلة! جرّب تحديث الصفحة وإخبارنا بالنتيجة.',
              'من فضلك أرسل لقطة شاشة أو وصفاً أوضح للمشكلة لنساعدك سريعاً.',
            ].map((tpl, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => {
                  setText(tpl);
                  void triggerTypingSignal(tpl);
                  textareaRef.current?.focus();
                }}
                className="px-2.5 py-1 rounded-full bg-[#F4F6FD] dark:bg-slate-900 hover:bg-indigo-50 dark:hover:bg-indigo-950/60 border border-indigo-200/80 dark:border-slate-700 text-[11px] font-semibold text-slate-700 dark:text-slate-200 whitespace-nowrap shrink-0 transition-colors"
              >
                {tpl.slice(0, 36)}...
              </button>
            ))}
          </div>
        )}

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

        <div className="flex items-end gap-2">
          <div className="flex-1 flex items-end gap-1 p-1.5 rounded-full border border-indigo-200 dark:border-slate-700 bg-[#F9FAFF] dark:bg-slate-900 focus-within:border-[#5028E0] focus-within:ring-2 focus-within:ring-indigo-500/20">
            <button
              type="button"
              disabled={sending || recording}
              onClick={() => fileInputRef.current?.click()}
              title="إرفاق صورة أو ملف"
              aria-label="إرفاق صورة أو ملف"
              className="p-2 rounded-full text-slate-500 hover:text-[#5028E0] hover:bg-indigo-50 dark:hover:bg-slate-800 transition-colors shrink-0 disabled:opacity-50"
            >
              <Paperclip className="w-4 h-4" />
            </button>

            {recording ? (
              <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 shrink-0">
                <span className="text-xs font-mono font-bold text-rose-700 dark:text-rose-300 tabular-nums">
                  {formatTimer(recordSec)}
                </span>
                <button
                  type="button"
                  onClick={stopVoiceRecord}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-rose-600 text-white text-[11px] font-semibold"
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
                className="p-2 rounded-full text-slate-500 hover:text-[#5028E0] hover:bg-indigo-50 dark:hover:bg-slate-800 transition-colors shrink-0 disabled:opacity-50"
              >
                <Mic className="w-4 h-4" />
              </button>
            )}

            <textarea
              ref={textareaRef}
              rows={1}
              value={text}
              onChange={(e) => {
                const val = e.target.value;
                setText(val);
                e.currentTarget.style.height = 'auto';
                e.currentTarget.style.height = `${Math.min(e.currentTarget.scrollHeight, 112)}px`;
                void triggerTypingSignal(val);
              }}
              onPaste={handlePaste}
              onBlur={() => stopTypingSignal()}
              onKeyDown={handleKeyDown}
              placeholder="اكتب رسالتك أو الصق صورة هنا ..."
              className="flex-1 resize-none bg-transparent py-2 px-2 text-xs sm:text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none max-h-28 overflow-y-auto"
            />

            <div ref={emojiMenuRef} className="relative shrink-0">
              <button
                type="button"
                onClick={() => setShowEmojiPicker((v) => !v)}
                title="إضافة رمز تعبيري"
                aria-label="إضافة رمز تعبيري"
                className="p-2 rounded-full text-slate-500 hover:text-[#5028E0] hover:bg-indigo-50 dark:hover:bg-slate-800 transition-colors"
              >
                <Smile className="w-4 h-4" />
              </button>
              {showEmojiPicker && (
                <div className="absolute left-0 bottom-full mb-2 p-2 rounded-2xl bg-white dark:bg-[#141A33] border border-indigo-200 dark:border-slate-700 shadow-xl flex items-center gap-1 z-30">
                  {SUPPORT_EMOJIS.map((em) => (
                    <button
                      key={em}
                      type="button"
                      onClick={() => {
                        const nextVal = `${text}${em}`;
                        setText(nextVal);
                        void triggerTypingSignal(nextVal);
                        setShowEmojiPicker(false);
                        textareaRef.current?.focus();
                      }}
                      className="w-8 h-8 rounded-xl hover:bg-indigo-50 dark:hover:bg-slate-800 flex items-center justify-center text-base transition-transform hover:scale-110"
                    >
                      {em}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          <button
            type="button"
            disabled={sending || recording || (!text.trim() && !pendingAttachment)}
            onClick={() => void handleSend()}
            className="inline-flex items-center justify-center gap-1.5 px-5 py-2.5 rounded-full bg-gradient-to-l from-[#5B2EFF] to-[#3B82F6] hover:brightness-110 disabled:from-slate-300 disabled:to-slate-300 dark:disabled:from-slate-800 dark:disabled:to-slate-800 text-white disabled:text-slate-500 text-xs sm:text-sm font-bold transition-all shrink-0 shadow-sm"
          >
            {sending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
            <span>إرسال</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-3 text-[10px] text-slate-400">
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
