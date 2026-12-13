import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type DragEvent,
  type KeyboardEvent,
} from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  BookOpen,
  Brain,
  CheckCircle2,
  FileText,
  Film,
  Globe,
  GraduationCap,
  Image as ImageIcon,
  Lightbulb,
  Loader2,
  LogIn,
  Menu,
  MessageSquare,
  Mic,
  Moon,
  Paperclip,
  Send,
  Square,
  Sun,
  X,
} from 'lucide-react';
import {
  auth,
  createConversationDoc,
  deleteConversationDoc,
  fetchConversationMessages,
  saveMessageDoc,
  signInWithGooglePopup,
  signOutUser,
  subscribeUserConversations,
  syncUserProfile,
  updateConversationDoc,
} from './lib/firebase';
import type {
  AnswerStyle,
  BaccalaureateSubject,
  ChatMessageItem,
  ChatModelId,
  ConversationSummary,
  GroundingSource,
  LocalAttachment,
  WorkspaceMode,
} from './types/chat';
import { Sidebar } from './components/Sidebar';
import { MessageBubble } from './components/MessageBubble';
import { VoiceControls } from './components/VoiceControls';

const SUBJECT_OPTIONS: { id: BaccalaureateSubject; label: string }[] = [
  { id: 'general', label: 'جميع المواد' },
  { id: 'math', label: 'الرياضيات' },
  { id: 'physics', label: 'الفيزياء' },
  { id: 'chemistry', label: 'الكيمياء' },
  { id: 'biology', label: 'العلوم الطبيعية' },
  { id: 'philosophy', label: 'الفلسفة' },
  { id: 'arabic', label: 'اللغة العربية' },
  { id: 'languages', label: 'اللغات' },
  { id: 'cs', label: 'البرمجة' },
];

const ANSWER_STYLE_OPTIONS: {
  id: AnswerStyle;
  label: string;
  icon: typeof BookOpen;
}[] = [
  { id: 'solve', label: 'حل نموذجي', icon: BookOpen },
  { id: 'grade', label: 'تصحيح إجابتي', icon: CheckCircle2 },
  { id: 'simplify', label: 'شرح مبسط', icon: Lightbulb },
];

const STARTER_PROMPTS: Record<WorkspaceMode, { title: string; subtitle: string; prompt: string }[]> = {
  chat: [
    {
      title: 'تحليل فيديو تعليمي أو محاضرة',
      subtitle: 'ارفع مقطع فيديو وسألخّص أهم النقاط وأجيب عن أي سؤال ورد فيه.',
      prompt: 'شاهد الفيديو المرفق بدقة، ولخّص المفاهيم الأساسية الواردة فيه مع حل السؤال المطروح.',
    },
    {
      title: 'قراءة وتفسير صورة أو مخطط',
      subtitle: 'ارفع صورة ورقة امتحان أو دفتر بخط اليد أو رسم بياني.',
      prompt: 'اقرأ الصورة المرفقة بعناية، واستخرج المعطيات الظاهرة فيها ثم قدّم الحل الصحيح كاملاً.',
    },
    {
      title: 'تصحيح إجابة طالب',
      subtitle: 'ارفع صورة حلك أو اكتب محاولتك لأصحح الأخطاء وأعطي التقييم.',
      prompt: 'افحص إجابتي المرفقة خطوة بخطوة، وحدد أي خطأ علمي أو حسابي مع تقديم التصحيح النموذجي.',
    },
    {
      title: 'مراجعة ملف PDF أو كود برمجي',
      subtitle: 'يدعم مستندات PDF والملفات النصية والأكواد بجميع اللغات.',
      prompt: 'اقرأ الملف المرفق بدقة، واستخرج أهم الأفكار أو أصلح الأخطاء البرمجية الموجودة فيه.',
    },
  ],
  baccalaureate: [
    {
      title: 'رياضيات — تكامل ودوال',
      subtitle: 'حل خطوة بخطوة وفق منهجية التصحيح الوزاري.',
      prompt: 'احسب التكامل المحدد $\\int_0^1 x e^{x^2} dx$ مع توضيح كل خطوة بالتفصيل والمنهجية الوزارية.',
    },
    {
      title: 'فيزياء — ميكانيك نيوتن',
      subtitle: 'تحليل القوى، التسارع، ورد الفعل مع الوحدات.',
      prompt: 'ينزلق جسم كتلته 2 كغ على مستوى مائل بزاوية 30 درجة دون احتكاك. احسب تسارع الجسم ورد فعل السطح (g = 9.8 m/s²).',
    },
    {
      title: 'كيمياء — أحماض وأسس',
      subtitle: 'معادلات التفاعل وحساب الـ pH بدقة.',
      prompt: 'اشرح كيفية حساب pH محلول حمض ضعيف تركيزه $0.1\\text{ mol/L}$ وثابت حموضته $K_a = 1.8 \\times 10^{-5}$.',
    },
    {
      title: 'منهجية مقالة فلسفية',
      subtitle: 'طرح المشكلة، المواقف، التركيب، وحل المشكلة.',
      prompt: 'ضع لي تصميماً منهجياً متكاملاً لمقالة جدلية حول: هل الرياضيات أداة مطلقة اليقين أم بناء عقلي نسبي؟',
    },
  ],
};

function makeId(prefix: string): string {
  const rand = typeof crypto !== 'undefined' && crypto.randomUUID
    ? crypto.randomUUID().replace(/-/g, '').slice(0, 12)
    : `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  return `${prefix}_${rand}`;
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

async function compressImageIfNeeded(file: File): Promise<{ base64: string; mimeType: string; sizeBytes: number; previewUrl: string }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('تعذر قراءة الصورة.'));
    reader.onload = () => {
      const dataUrl = String(reader.result || '');
      if (file.size <= 1.8 * 1024 * 1024) {
        const base64 = dataUrl.includes(',') ? dataUrl.split(',')[1] : '';
        resolve({
          base64,
          mimeType: file.type || 'image/jpeg',
          sizeBytes: file.size,
          previewUrl: dataUrl,
        });
        return;
      }

      const img = new Image();
      img.onerror = () => {
        const base64 = dataUrl.includes(',') ? dataUrl.split(',')[1] : '';
        resolve({ base64, mimeType: file.type || 'image/jpeg', sizeBytes: file.size, previewUrl: dataUrl });
      };
      img.onload = () => {
        const maxDim = 2048;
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
          const base64 = dataUrl.includes(',') ? dataUrl.split(',')[1] : '';
          resolve({ base64, mimeType: file.type || 'image/jpeg', sizeBytes: file.size, previewUrl: dataUrl });
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        const compressedUrl = canvas.toDataURL('image/jpeg', 0.86);
        const compressedBase64 = compressedUrl.split(',')[1] || '';
        const estBytes = Math.round((compressedBase64.length * 3) / 4);
        resolve({
          base64: compressedBase64,
          mimeType: 'image/jpeg',
          sizeBytes: estBytes,
          previewUrl: compressedUrl,
        });
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
  });
}

export default function App() {
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem('moeen_theme');
      return saved === 'dark';
    } catch {
      return false;
    }
  });

  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [isSigningIn, setIsSigningIn] = useState(false);

  const [conversations, setConversations] = useState<ConversationSummary[]>([]);
  const [activeConversationId, setActiveConversationId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessageItem[]>([]);
  const [loadingMessages, setLoadingMessages] = useState(false);

  const [mode, setMode] = useState<WorkspaceMode>('baccalaureate');
  const [subject, setSubject] = useState<BaccalaureateSubject>('general');
  const [answerStyle, setAnswerStyle] = useState<AnswerStyle>('solve');
  const [model, setModel] = useState<ChatModelId>('gemini-4-neon');
  const [useSearch, setUseSearch] = useState(false);
  const [deepThinking, setDeepThinking] = useState(true);

  const [inputText, setInputText] = useState('');
  const [attachments, setAttachments] = useState<LocalAttachment[]>([]);
  const [isSending, setIsSending] = useState(false);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);

  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem('moeen_theme', darkMode ? 'dark' : 'light');
    } catch {
      // Ignore storage error
    }
  }, [darkMode]);

  useEffect(() => {
    if (window.innerWidth < 1024) {
      setSidebarOpen(false);
    }
  }, []);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 160)}px`;
  }, [inputText]);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (currentUser) => {
      setUser(currentUser);
      setAuthReady(true);
      if (currentUser) {
        try {
          await syncUserProfile(currentUser, 'gemini-4-neon');
        } catch (err) {
          console.error(err);
        }
      } else {
        setConversations([]);
      }
    });
    return unsub;
  }, []);

  useEffect(() => {
    if (!authReady || !user) return;
    const unsub = subscribeUserConversations(
      user.uid,
      (list) => setConversations(list),
      (err) => {
        console.error(err);
        setErrorBanner('تعذر مزامنة سجل المحادثات من السحابة.');
      }
    );
    return unsub;
  }, [authReady, user]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, isSending]);

  const handleSignIn = async () => {
    setIsSigningIn(true);
    setErrorBanner(null);
    try {
      await signInWithGooglePopup();
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (msg.includes('unauthorized-domain')) {
        setErrorBanner('يرجى إضافة هذا الدومين في Firebase Console > Authentication > Authorized domains لتفعيل تسجيل الدخول.');
      } else if (!msg.includes('popup-closed-by-user')) {
        setErrorBanner('تعذر تسجيل الدخول بحساب Google. يرجى السماح بالنوافذ المنبثقة والمحاولة مجدداً.');
      }
    } finally {
      setIsSigningIn(false);
    }
  };

  const handleSignOut = async () => {
    try {
      await signOutUser();
      setActiveConversationId(null);
      setMessages([]);
    } catch {
      setErrorBanner('حدث خطأ أثناء تسجيل الخروج.');
    }
  };

  const handleNewConversation = () => {
    abortControllerRef.current?.abort();
    setIsSending(false);
    setActiveConversationId(null);
    setMessages([]);
    setAttachments([]);
    setInputText('');
    setErrorBanner(null);
  };

  const handleSelectConversation = async (id: string) => {
    if (!user) return;
    abortControllerRef.current?.abort();
    setIsSending(false);
    setActiveConversationId(id);
    setLoadingMessages(true);
    setErrorBanner(null);
    try {
      const loaded = await fetchConversationMessages(id, user.uid);
      setMessages(loaded);
      const conv = conversations.find((c) => c.id === id);
      if (conv && (conv.mode === 'chat' || conv.mode === 'baccalaureate')) {
        setMode(conv.mode);
      }
    } catch {
      setErrorBanner('تعذر تحميل رسائل المحادثة المحددة.');
    } finally {
      setLoadingMessages(false);
    }
  };

  const handleDeleteConversation = async (id: string) => {
    if (!user) return;
    try {
      await deleteConversationDoc(id, user.uid);
      if (activeConversationId === id) {
        handleNewConversation();
      }
    } catch {
      setErrorBanner('تعذر حذف المحادثة.');
    }
  };

  const handleRenameConversation = async (id: string, title: string) => {
    try {
      await updateConversationDoc(id, { title });
    } catch {
      setErrorBanner('تعذر تعديل عنوان المحادثة.');
    }
  };

  const readFilesIntoAttachments = useCallback(async (files: FileList | File[]) => {
    const incomingFiles = Array.from(files).slice(0, 6);
    for (const file of incomingFiles) {
      if (file.size > 45 * 1024 * 1024) {
        setErrorBanner(`الملف "${file.name}" يتجاوز الحد المسموح (45 ميجابايت).`);
        continue;
      }

      const mime = file.type || 'text/plain';
      if (mime.startsWith('image/')) {
        try {
          const compressed = await compressImageIfNeeded(file);
          setAttachments((prev) =>
            [
              ...prev,
              {
                id: makeId('att'),
                name: file.name,
                mimeType: compressed.mimeType,
                sizeBytes: compressed.sizeBytes,
                data: compressed.base64,
                previewUrl: compressed.previewUrl,
                kind: 'image' as const,
              },
            ].slice(0, 6)
          );
        } catch {
          setErrorBanner(`تعذر قراءة الصورة "${file.name}".`);
        }
        continue;
      }

      const kind: LocalAttachment['kind'] = mime.startsWith('video/')
        ? 'video'
        : mime.startsWith('audio/')
          ? 'audio'
          : 'document';

      const previewUrl =
        kind === 'video' || kind === 'audio' ? URL.createObjectURL(file) : undefined;

      const reader = new FileReader();
      reader.onload = () => {
        const result = String(reader.result || '');
        const base64 = result.includes(',') ? result.split(',')[1] : '';
        if (!base64) return;

        setAttachments((prev) =>
          [
            ...prev,
            {
              id: makeId('att'),
              name: file.name,
              mimeType: mime,
              sizeBytes: file.size,
              data: base64,
              previewUrl,
              kind,
            },
          ].slice(0, 6)
        );
      };
      reader.readAsDataURL(file);
    }
  }, []);

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    if (e.target.files?.length) {
      void readFilesIntoAttachments(e.target.files);
      e.target.value = '';
    }
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files?.length) {
      void readFilesIntoAttachments(e.dataTransfer.files);
    }
  };

  const ensureConversationInCloud = async (
    firstPrompt: string,
    activeMode: WorkspaceMode,
    activeModel: string
  ): Promise<string | null> => {
    if (!user) return activeConversationId;
    if (activeConversationId) return activeConversationId;

    const newId = makeId('conv');
    const title = (firstPrompt.trim() || 'محادثة جديدة').slice(0, 65);
    await createConversationDoc(
      user.uid,
      newId,
      title,
      activeMode,
      activeModel,
      firstPrompt.slice(0, 200)
    );
    setActiveConversationId(newId);
    return newId;
  };

  const handleStopGenerating = () => {
    abortControllerRef.current?.abort();
  };

  const handleSend = async (overridePrompt?: string) => {
    if (isSending) return;
    const textToSend = (overridePrompt ?? inputText).trim();
    const currentAttachments = overridePrompt ? [] : [...attachments];

    if (!textToSend && currentAttachments.length === 0) return;

    setErrorBanner(null);
    setIsSending(true);

    const controller = new AbortController();
    abortControllerRef.current = controller;

    const activeModelLabel: ChatModelId = model;

    const userMsg: ChatMessageItem = {
      id: makeId('msg'),
      role: 'user',
      content: textToSend,
      mode: currentAttachments.some((a) => a.kind === 'audio') && !textToSend ? 'voice' : mode,
      modelUsed: activeModelLabel,
      attachmentNames: currentAttachments.map((a) => a.name),
      sources: [],
      mediaType: 'none',
      localAttachments: currentAttachments,
      createdAtMs: Date.now(),
    };

    const assistantMsgId = makeId('msg');
    const placeholderAssistant: ChatMessageItem = {
      id: assistantMsgId,
      role: 'assistant',
      content: '',
      mode,
      modelUsed: activeModelLabel,
      attachmentNames: [],
      sources: [],
      mediaType: 'none',
      createdAtMs: Date.now(),
      isStreaming: true,
    };

    const historySnapshot = messages.map((m) => ({
      role: m.role,
      text: m.content,
    }));

    setMessages((prev) => [...prev, userMsg, placeholderAssistant]);
    if (!overridePrompt) {
      setInputText('');
      setAttachments([]);
    }

    let convId: string | null = activeConversationId;
    let accumulated = '';
    let finalSources: GroundingSource[] = [];
    let usedModel: string = activeModelLabel;

    try {
      if (user) {
        convId = await ensureConversationInCloud(
          textToSend || currentAttachments[0]?.name || 'محادثة جديدة',
          mode,
          activeModelLabel
        );
        if (convId) {
          await saveMessageDoc(convId, user.uid, userMsg);
        }
      }

      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          messages: historySnapshot,
          currentMessage: textToSend,
          attachments: currentAttachments.map((a) => ({
            name: a.name,
            mimeType: a.mimeType,
            data: a.data,
          })),
          mode,
          subject,
          answerStyle,
          model: activeModelLabel,
          useSearch,
          deepThinking,
        }),
      });

      if (!res.ok && !res.headers.get('content-type')?.includes('text/event-stream')) {
        if (res.status === 413) {
          throw new Error('حجم الملف المرفق كبير جداً على الخادم السحابي. جرب تقليل حجم الفيديو أو ضغط الملف.');
        }
        throw new Error('تعذر الاتصال بالخادم الذكي.');
      }

      if (!res.body) {
        throw new Error('تعذر فتح قناة البث مع الخادم.');
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });

        const lines = buffer.split('\n');
        buffer = lines.pop() ?? '';

        for (const line of lines) {
          const trimmed = line.trim();
          if (!trimmed.startsWith('data:')) continue;
          const jsonStr = trimmed.slice(5).trim();
          if (!jsonStr) continue;

          try {
            const event = JSON.parse(jsonStr) as {
              type: string;
              text?: string;
              message?: string;
              model?: string;
              sources?: string[];
            };
            if (event.type === 'chunk' && event.text) {
              accumulated += event.text;
              setMessages((prev) =>
                prev.map((m) =>
                  m.id === assistantMsgId ? { ...m, content: accumulated } : m
                )
              );
            } else if (event.type === 'done') {
              if (event.model) usedModel = event.model;
              if (Array.isArray(event.sources)) {
                finalSources = event.sources.map((s) => {
                  const sep = s.lastIndexOf(' | ');
                  return sep > 0
                    ? { title: s.slice(0, sep), uri: s.slice(sep + 3) }
                    : { title: s, uri: s };
                });
              }
            } else if (event.type === 'error') {
              throw new Error(event.message || 'حدث خطأ أثناء التوليد.');
            }
          } catch (parseErr) {
            if (parseErr instanceof Error && !parseErr.message.includes('JSON')) {
              throw parseErr;
            }
          }
        }
      }

      const finishedAssistant: ChatMessageItem = {
        ...placeholderAssistant,
        content: accumulated || 'لم يتم استلام رد نصي.',
        modelUsed: usedModel,
        sources: finalSources,
        isStreaming: false,
      };

      setMessages((prev) =>
        prev.map((m) => (m.id === assistantMsgId ? finishedAssistant : m))
      );

      if (user && convId) {
        await saveMessageDoc(convId, user.uid, finishedAssistant);
        await updateConversationDoc(convId, {
          mode,
          model: usedModel,
          messageCount: historySnapshot.length + 2,
          lastMessagePreview: finishedAssistant.content.slice(0, 200),
        });
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        const stoppedContent = accumulated || 'تم إيقاف التوليد.';
        setMessages((prev) =>
          prev.map((m) =>
            m.id === assistantMsgId
              ? { ...m, content: stoppedContent, isStreaming: false }
              : m
          )
        );
      } else {
        const msg = err instanceof Error ? err.message : 'حدث خطأ أثناء الاتصال بالذكاء الاصطناعي.';
        setErrorBanner(msg);
        setMessages((prev) =>
          prev.map((m) =>
            m.id === assistantMsgId
              ? {
                  ...m,
                  content: `تعذر إتمام الطلب: ${msg}`,
                  isStreaming: false,
                }
              : m
          )
        );
      }
    } finally {
      abortControllerRef.current = null;
      setIsSending(false);
    }
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      void handleSend();
    }
  };

  const openPickerWithAccept = (acceptFilter: string) => {
    if (!fileInputRef.current) return;
    fileInputRef.current.accept = acceptFilter;
    fileInputRef.current.click();
  };

  return (
    <div
      className="h-screen w-full flex bg-[#FAFBFD] dark:bg-[#090E1A] text-slate-900 dark:text-slate-100 overflow-hidden"
      dir="rtl"
      onDragOver={(e) => {
        e.preventDefault();
        setIsDragging(true);
      }}
      onDragLeave={() => setIsDragging(false)}
      onDrop={handleDrop}
    >
      <Sidebar
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        user={user}
        authReady={authReady}
        isSigningIn={isSigningIn}
        onSignIn={handleSignIn}
        onSignOut={handleSignOut}
        conversations={conversations}
        activeConversationId={activeConversationId}
        onSelectConversation={handleSelectConversation}
        onNewConversation={handleNewConversation}
        onDeleteConversation={handleDeleteConversation}
        onRenameConversation={handleRenameConversation}
      />

      <div className="flex-1 flex flex-col min-w-0 h-full relative">
        {isDragging && (
          <div className="absolute inset-0 z-50 bg-teal-950/20 dark:bg-teal-900/30 backdrop-blur-[2px] border-2 border-dashed border-teal-600 flex items-center justify-center pointer-events-none">
            <div className="bg-white dark:bg-slate-900 px-6 py-4 rounded-2xl border border-slate-200 dark:border-slate-700 text-sm font-semibold text-teal-800 dark:text-teal-300">
              أفلت الصور أو الفيديوهات أو ملفات PDF أو التسجيلات الصوتية هنا
            </div>
          </div>
        )}

        {/* Top Workspace Header */}
        <header className="h-14 shrink-0 border-b border-slate-200/90 dark:border-slate-800 px-4 flex items-center justify-between gap-4 bg-white/95 dark:bg-slate-950/95 backdrop-blur">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen((v) => !v)}
              className="p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shrink-0"
              aria-label="تبديل القائمة الجانبية"
            >
              <Menu className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setMode('baccalaureate')}
                className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  mode === 'baccalaureate'
                    ? 'bg-white dark:bg-slate-800 text-teal-800 dark:text-teal-300 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                <GraduationCap className="w-3.5 h-3.5" />
                <span>مساعد البكالوريا</span>
              </button>
              <button
                type="button"
                onClick={() => setMode('chat')}
                className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  mode === 'chat'
                    ? 'bg-white dark:bg-slate-800 text-teal-800 dark:text-teal-300 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                <MessageSquare className="w-3.5 h-3.5" />
                <span>الدردشة الذكية</span>
              </button>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setDarkMode((v) => !v)}
              className="p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              aria-label={darkMode ? 'تفعيل الوضع الفاتح' : 'تفعيل الوضع الداكن'}
              title={darkMode ? 'الوضع الفاتح' : 'الوضع الداكن'}
            >
              {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            {authReady && !user && (
              <button
                type="button"
                onClick={handleSignIn}
                disabled={isSigningIn}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-xs font-medium transition-colors whitespace-nowrap shrink-0"
              >
                <LogIn className="w-3.5 h-3.5" />
                <span>{isSigningIn ? 'جاري الدخول...' : 'تسجيل الدخول'}</span>
              </button>
            )}
          </div>
        </header>

        {/* Subject Filter Strip in Baccalaureate Mode */}
        {mode === 'baccalaureate' && (
          <div className="shrink-0 border-b border-slate-200/80 dark:border-slate-800/80 bg-white/75 dark:bg-slate-900/50 px-4 py-2 overflow-x-auto">
            <div className="max-w-3xl mx-auto flex items-center gap-1.5">
              {SUBJECT_OPTIONS.map((item) => {
                const active = subject === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setSubject(item.id)}
                    className={`px-3 py-1 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                      active
                        ? 'bg-teal-700 text-white'
                        : 'text-slate-600 dark:text-slate-400 hover:bg-slate-200/70 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-slate-100'
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Main Scrollable Thread */}
        <main className="flex-1 overflow-y-auto px-4 sm:px-6 py-6">
          <div className="max-w-3xl mx-auto space-y-6">
            {loadingMessages ? (
              <div className="py-20 flex flex-col items-center justify-center gap-3 text-slate-500 dark:text-slate-400">
                <Loader2 className="w-6 h-6 animate-spin text-teal-700 dark:text-teal-400" />
                <span className="text-sm">جاري تحميل المحادثة...</span>
              </div>
            ) : messages.length === 0 ? (
              <div className="py-6 sm:py-12 space-y-8">
                <div className="space-y-3.5 text-center max-w-2xl mx-auto">
                  <div className="w-12 h-12 rounded-2xl bg-teal-700 text-white flex items-center justify-center mx-auto">
                    {mode === 'baccalaureate' ? (
                      <GraduationCap className="w-6 h-6" />
                    ) : (
                      <MessageSquare className="w-6 h-6" />
                    )}
                  </div>
                  <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-slate-100 text-balance leading-snug">
                    {mode === 'baccalaureate'
                      ? 'نظام البكالوريا الذكي لقراءة الأسئلة وتصحيح الإجابات'
                      : 'مساعدك الذكي المتقدم لقراءة الأسئلة وفهم الملفات'}
                  </h1>
                  <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                    ارفع صورة التمرين أو ورقة إجابتك أو مقطع فيديو شرح أو ملف PDF أو سجّل فويس — يقرأها النظام بدقة ويحلها أو يصححها لك خطوة بخطوة.
                  </p>
                </div>

                {/* Quick Media Upload Shortcuts */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  <button
                    type="button"
                    onClick={() => openPickerWithAccept('image/*')}
                    className="flex flex-col items-center justify-center gap-2 p-3.5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-teal-600/60 transition-colors text-center"
                  >
                    <ImageIcon className="w-5 h-5 text-teal-700 dark:text-teal-400" />
                    <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">صورة سؤال أو إجابة</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => openPickerWithAccept('video/*')}
                    className="flex flex-col items-center justify-center gap-2 p-3.5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-teal-600/60 transition-colors text-center"
                  >
                    <Film className="w-5 h-5 text-teal-700 dark:text-teal-400" />
                    <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">فيديو شرح أو تمرين</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => openPickerWithAccept('application/pdf,.txt,.md,.csv,.json,.py,.js,.ts,.html,.css')}
                    className="flex flex-col items-center justify-center gap-2 p-3.5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-teal-600/60 transition-colors text-center"
                  >
                    <FileText className="w-5 h-5 text-teal-700 dark:text-teal-400" />
                    <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">ملف PDF أو مستند</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => textareaRef.current?.focus()}
                    className="flex flex-col items-center justify-center gap-2 p-3.5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-teal-600/60 transition-colors text-center"
                  >
                    <Mic className="w-5 h-5 text-teal-700 dark:text-teal-400" />
                    <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">سؤال صوتي أو نصي</span>
                  </button>
                </div>

                {/* Starter Prompt Cards */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {STARTER_PROMPTS[mode].map((item) => (
                    <button
                      key={item.title}
                      type="button"
                      onClick={() => {
                        setInputText(item.prompt);
                        textareaRef.current?.focus();
                      }}
                      className="text-right p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 hover:border-teal-600/50 transition-colors space-y-1.5"
                    >
                      <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                        {item.title}
                      </div>
                      <div className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                        {item.subtitle}
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              messages.map((msg) => (
                <MessageBubble
                  key={msg.id}
                  message={msg}
                  onQuickFollowUp={(followUp) => void handleSend(followUp)}
                />
              ))
            )}
            <div ref={messagesEndRef} />
          </div>
        </main>

        {/* Bottom Composer */}
        <footer className="shrink-0 border-t border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-950 px-4 sm:px-6 pt-3 pb-2.5">
          <div className="max-w-3xl mx-auto space-y-2.5">
            {errorBanner && (
              <div className="flex items-center justify-between gap-3 px-3.5 py-2 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800/70 text-xs text-rose-700 dark:text-rose-300">
                <span>{errorBanner}</span>
                <button
                  type="button"
                  onClick={() => setErrorBanner(null)}
                  className="p-1 hover:text-rose-900 dark:hover:text-rose-100"
                  aria-label="إغلاق التنبيه"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            {/* Answer Style + Reasoning Controls Row */}
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex flex-wrap items-center gap-1.5">
                <div className="flex items-center gap-0.5 p-0.5 rounded-lg bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                  {ANSWER_STYLE_OPTIONS.map((opt) => {
                    const Icon = opt.icon;
                    const active = answerStyle === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setAnswerStyle(opt.id)}
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                          active
                            ? 'bg-white dark:bg-slate-800 text-teal-800 dark:text-teal-300 shadow-xs'
                            : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                        }`}
                      >
                        <Icon className="w-3.5 h-3.5" />
                        <span>{opt.label}</span>
                      </button>
                    );
                  })}
                </div>

                <select
                  value={model}
                  onChange={(e) => setModel(e.target.value as ChatModelId)}
                  aria-label="اختيار النموذج"
                  className="px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-teal-600/30"
                >
                  <option value="gemini-4-neon">متفوق (Neon)</option>
                  <option value="gemini-4-carbon">تفكير عميق (Carbon)</option>
                  <option value="gemini-4-hydrogen">سريع (Hydrogen)</option>
                </select>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setUseSearch((v) => !v)}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border transition-colors whitespace-nowrap ${
                    useSearch
                      ? 'bg-teal-50 dark:bg-teal-950/50 border-teal-600 text-teal-800 dark:text-teal-300'
                      : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                  }`}
                >
                  <Globe className="w-3.5 h-3.5" />
                  <span>بحث الويب</span>
                </button>

                <button
                  type="button"
                  onClick={() => setDeepThinking((v) => !v)}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border transition-colors whitespace-nowrap ${
                    deepThinking
                      ? 'bg-teal-50 dark:bg-teal-950/50 border-teal-600 text-teal-800 dark:text-teal-300'
                      : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                  }`}
                >
                  <Brain className="w-3.5 h-3.5" />
                  <span>تحليل دقيق</span>
                </button>
              </div>
            </div>

            {/* Staged Attachments Preview */}
            {attachments.length > 0 && (
              <div className="flex flex-wrap gap-2 pt-1">
                {attachments.map((att) => (
                  <div
                    key={att.id}
                    className="relative flex items-center gap-2 px-2.5 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs"
                  >
                    {att.kind === 'image' && att.previewUrl ? (
                      <img
                        src={att.previewUrl}
                        alt={att.name}
                        className="w-8 h-8 rounded object-cover"
                      />
                    ) : att.kind === 'video' ? (
                      <Film className="w-4 h-4 text-teal-700 dark:text-teal-400 shrink-0" />
                    ) : att.kind === 'audio' ? (
                      <Mic className="w-4 h-4 text-teal-700 dark:text-teal-400 shrink-0" />
                    ) : (
                      <FileText className="w-4 h-4 text-teal-700 dark:text-teal-400 shrink-0" />
                    )}
                    <div className="min-w-0">
                      <div className="max-w-[140px] truncate text-slate-700 dark:text-slate-200 font-medium">
                        {att.name}
                      </div>
                      <div className="text-[10px] text-slate-500 tabular-nums">
                        {formatFileSize(att.sizeBytes)}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setAttachments((prev) => prev.filter((a) => a.id !== att.id))}
                      className="p-0.5 rounded hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-500"
                      aria-label={`إزالة ${att.name}`}
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            {/* Main Input Box */}
            <div className="flex items-end gap-2 p-2 rounded-2xl border border-slate-300 dark:border-slate-700 bg-slate-50/80 dark:bg-slate-900 focus-within:border-teal-600 focus-within:ring-2 focus-within:ring-teal-600/20 transition-all">
              <input
                ref={fileInputRef}
                type="file"
                multiple
                accept="image/*,video/*,audio/*,application/pdf,.txt,.md,.csv,.json,.py,.js,.ts,.html,.css"
                onChange={handleFileChange}
                className="hidden"
              />

              <button
                type="button"
                onClick={() =>
                  openPickerWithAccept(
                    'image/*,video/*,audio/*,application/pdf,.txt,.md,.csv,.json,.py,.js,.ts,.html,.css'
                  )
                }
                disabled={isSending}
                title="إرفاق صور أو فيديو أو ملفات PDF أو صوت"
                aria-label="إرفاق ملفات"
                className="p-2.5 rounded-xl text-slate-500 hover:text-teal-700 dark:text-slate-400 dark:hover:text-teal-400 hover:bg-slate-200/60 dark:hover:bg-slate-800 transition-colors shrink-0"
              >
                <Paperclip className="w-5 h-5" />
              </button>

              <VoiceControls
                disabled={isSending}
                onAttachVoice={(att) => setAttachments((prev) => [...prev, att].slice(0, 6))}
                onInsertTranscript={(txt) =>
                  setInputText((prev) => (prev ? `${prev} ${txt}` : txt))
                }
                onError={(msg) => setErrorBanner(msg)}
              />

              <textarea
                ref={textareaRef}
                rows={1}
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder={
                  answerStyle === 'grade'
                    ? 'اكتب إجابتك أو ارفع صورة حلك لمراجعته وتصحيحه...'
                    : mode === 'baccalaureate'
                      ? 'اكتب سؤالك أو ارفع صورة أو فيديو المسألة أو ملف PDF أو فويس...'
                      : 'اكتب سؤالك هنا، أو أرفق صورة / فيديو / ملف / فويس...'
                }
                className="flex-1 resize-none bg-transparent py-2.5 px-1 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none max-h-40 overflow-y-auto"
              />

              {isSending ? (
                <button
                  type="button"
                  onClick={handleStopGenerating}
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold transition-colors shrink-0 whitespace-nowrap"
                >
                  <Square className="w-3.5 h-3.5 fill-current" />
                  <span>إيقاف</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => void handleSend()}
                  disabled={!inputText.trim() && attachments.length === 0}
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 disabled:bg-slate-300 dark:disabled:bg-slate-800 text-white disabled:text-slate-500 text-xs font-semibold transition-colors shrink-0 whitespace-nowrap"
                >
                  <Send className="w-4 h-4" />
                  <span>إرسال</span>
                </button>
              )}
            </div>

            <div className="pt-0.5 text-center text-xs font-medium text-slate-600 dark:text-slate-400">
              تصميم وتطوير :- محمد رمضان الحرباوي
            </div>
          </div>
        </footer>
      </div>
    </div>
  );
}
