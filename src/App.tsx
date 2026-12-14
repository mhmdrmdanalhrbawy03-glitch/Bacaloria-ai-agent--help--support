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
  ChevronDown,
  Code2,
  FileText,
  Film,
  Globe,
  GraduationCap,
  Image as ImageIcon,
  Languages,
  Lightbulb,
  Loader2,
  LogIn,
  Menu,
  MessageSquare,
  MessageSquarePlus,
  Mic,
  Moon,
  Paperclip,
  PenLine,
  Plus,
  RotateCcw,
  Send,
  ShieldCheck,
  Sparkles,
  Square,
  Star,
  Sun,
  User as UserIcon,
  Volume2,
  X,
  Zap,
} from 'lucide-react';
import {
  auth,
  createConversationDoc,
  deleteConversationDoc,
  fetchConversationMessages,
  saveMessageDoc,
  signInWithGooglePopup,
  signOutUser,
  subscribeAllFeedbackEntriesAdmin,
  subscribeAllSupportThreadsAdmin,
  subscribeAllSupportTicketsAdmin,
  subscribeAllUsersAdmin,
  subscribePlatformRatings,
  subscribeUserConversations,
  subscribeUserFeedbackEntries,
  subscribeUserSupportThread,
  subscribeUserSupportTickets,
  syncUserProfile,
  syncUserUsageCountsIfNeeded,
  updateConversationDoc,
} from './lib/firebase';
import {
  ADMIN_EMAIL,
  type AnswerStyle,
  type BaccalaureateSubject,
  type ChatMessageItem,
  type ChatModelId,
  type ConversationSummary,
  type FeedbackEntryItem,
  type GroundingSource,
  type LocalAttachment,
  type PlatformRatingItem,
  type SupportThreadItem,
  type SupportTicketItem,
  type UserProfileSummary,
  type WorkspaceMode,
} from './types/chat';
import { Sidebar, type SidebarTab } from './components/Sidebar';
import { MessageBubble } from './components/MessageBubble';
import { VoiceControls } from './components/VoiceControls';
import {
  AdminDashboardPage,
  FaqFullPage,
  FeaturesFullPage,
  FeedbackFullPage,
  RatingsFullPage,
  SupportFullPage,
} from './components/WorkspacePages';

const HERO_IMAGE_URL = '/src/assets/images/hero_ai_tutor_banner_1797190838475.jpg';

const SUBJECT_OPTIONS: { id: BaccalaureateSubject; label: string; samplePrompt: string }[] = [
  {
    id: 'general',
    label: 'جميع المواد',
    samplePrompt: 'لخّص لي خطة مراجعة منظمة لاجتياز امتحانات البكالوريا بتفوق.',
  },
  {
    id: 'math',
    label: 'الرياضيات',
    samplePrompt: 'احسب التكامل المحدد $\\int_0^1 x e^{x^2} dx$ خطوة بخطوة مع التحقق من النتيجة النهائية.',
  },
  {
    id: 'physics',
    label: 'الفيزياء',
    samplePrompt: 'ينزلق جسم كتلته 2 كغ على مستوى مائل بزاوية 30 درجة دون احتكاك. احسب تسارع الجسم ورد فعل السطح (g = 9.8 m/s²).',
  },
  {
    id: 'chemistry',
    label: 'الكيمياء',
    samplePrompt: 'اشرح كيفية حساب pH محلول حمض ضعيف تركيزه $0.1\\text{ mol/L}$ وثابت حموضته $K_a = 1.8 \\times 10^{-5}$.',
  },
  {
    id: 'biology',
    label: 'العلوم الطبيعية',
    samplePrompt: 'وضّح مراحل الاستنساخ والترجمة في تركيب البروتين بدقة وبنقاط مرتبة.',
  },
  {
    id: 'philosophy',
    label: 'الفلسفة',
    samplePrompt: 'ضع لي تصميماً منهجياً لمقالة جدلية حول: هل الرياضيات أداة مطلقة اليقين أم بناء عقلي نسبي؟',
  },
  {
    id: 'arabic',
    label: 'اللغة العربية',
    samplePrompt: 'اشرح الفرق بين الاستعارة المكنية والتصريحية مع أمثلة إعرابية وبلاغية دقيقة.',
  },
  {
    id: 'languages',
    label: 'اللغات الأجنبية',
    samplePrompt: 'لخّص أهم قواعد الأزمنة في اللغة الإنجليزية (Present Perfect vs Past Simple) مع أمثلة مترجمة واضحة.',
  },
  {
    id: 'history',
    label: 'التاريخ والجغرافيا',
    samplePrompt: 'لخّص أهم أسباب ونتائج الحرب العالمية الثانية وتأثيرها على حركات التحرر بأسلوب منظم.',
  },
  {
    id: 'cs',
    label: 'البرمجة',
    samplePrompt: 'اشرح خوارزمية البحث الثنائي (Binary Search) مع كود Python نظيف وتحليل التعقيد الزمني.',
  },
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
      return localStorage.getItem('moeen_theme') === 'dark';
    } catch {
      return false;
    }
  });

  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [activeTab, setActiveTab] = useState<SidebarTab>('home');

  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [isSigningIn, setIsSigningIn] = useState(false);

  const [conversations, setConversations] = useState<ConversationSummary[]>([]);
  const [userTickets, setUserTickets] = useState<SupportTicketItem[]>([]);
  const [userSupportThread, setUserSupportThread] = useState<SupportThreadItem | null>(null);
  const [adminTickets, setAdminTickets] = useState<SupportTicketItem[]>([]);
  const [adminSupportThreads, setAdminSupportThreads] = useState<SupportThreadItem[]>([]);
  const [adminUsers, setAdminUsers] = useState<UserProfileSummary[]>([]);
  const [platformRatings, setPlatformRatings] = useState<PlatformRatingItem[]>([]);
  const [userFeedbackEntries, setUserFeedbackEntries] = useState<FeedbackEntryItem[]>([]);
  const [adminFeedbackEntries, setAdminFeedbackEntries] = useState<FeedbackEntryItem[]>([]);
  const [showQuickConvsMenu, setShowQuickConvsMenu] = useState(false);

  const [activeConversationId, setActiveConversationId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessageItem[]>([]);
  const [loadingMessages, setLoadingMessages] = useState(false);

  const [mode, setMode] = useState<WorkspaceMode>('baccalaureate');
  const [subject, setSubject] = useState<BaccalaureateSubject>('general');
  const [answerStyle, setAnswerStyle] = useState<AnswerStyle>('solve');
  const [model, setModel] = useState<ChatModelId>('gemini-3.5-flash-lite');
  const [useSearch, setUseSearch] = useState(false);
  const [deepThinking, setDeepThinking] = useState(false);

  const [heroPrompt, setHeroPrompt] = useState('');
  const [inputText, setInputText] = useState('');
  const [attachments, setAttachments] = useState<LocalAttachment[]>([]);
  const [sessionFiles, setSessionFiles] = useState<LocalAttachment[]>([]);
  const [isSending, setIsSending] = useState(false);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [guestMessageCount, setGuestMessageCount] = useState<number>(() => {
    try {
      const saved = Number(localStorage.getItem('moeen_guest_msg_count') || '0');
      return Number.isFinite(saved) && saved > 0 ? saved : 0;
    } catch {
      return 0;
    }
  });
  const [showAuthGateModal, setShowAuthGateModal] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  const lastRequestRef = useRef<{ prompt: string; attachments: LocalAttachment[] } | null>(null);
  const syncedUsageRef = useRef<string>('');

  const isAdmin = Boolean(user?.email && user.email.toLowerCase() === ADMIN_EMAIL);
  const isGuestLimitReached =
    !user && (guestMessageCount >= 1 || messages.some((m) => m.role === 'user' && !m.isStreaming));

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
    el.style.height = `${Math.min(el.scrollHeight, 150)}px`;
  }, [inputText]);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (currentUser) => {
      setUser(currentUser);
      setAuthReady(true);
      if (currentUser) {
        try {
          await syncUserProfile(currentUser, 'gemini-3.5-flash-lite');
        } catch (err) {
          console.error(err);
        }
      } else {
        setConversations([]);
        setUserTickets([]);
        setUserSupportThread(null);
        setUserFeedbackEntries([]);
        setAdminTickets([]);
        setAdminSupportThreads([]);
        setAdminUsers([]);
        setAdminFeedbackEntries([]);
      }
    });
    return unsub;
  }, []);

  useEffect(() => {
    const unsub = subscribePlatformRatings(
      (list) => setPlatformRatings(list),
      (err) => console.error(err)
    );
    return unsub;
  }, []);

  useEffect(() => {
    if (!authReady || !user) return;
    const unsub = subscribeUserConversations(
      user.uid,
      (list) => {
        setConversations(list);
        const totalEstUserMsgs = list.reduce(
          (sum, c) => sum + Math.max(0, Math.ceil((c.messageCount || 0) / 2)),
          0
        );
        const sig = `${user.uid}:${list.length}:${totalEstUserMsgs}`;
        if (syncedUsageRef.current !== sig) {
          syncedUsageRef.current = sig;
          void syncUserUsageCountsIfNeeded(user.uid, list.length, totalEstUserMsgs);
        }
      },
      (err) => {
        console.error(err);
        setErrorBanner('تعذر مزامنة سجل المحادثات من السحابة.');
      }
    );
    return unsub;
  }, [authReady, user]);

  useEffect(() => {
    if (!authReady || !user) return;
    const unsubTickets = subscribeUserSupportTickets(
      user.uid,
      (list) => setUserTickets(list),
      (err) => console.error(err)
    );
    const unsubThread = subscribeUserSupportThread(
      user.uid,
      (thread) => setUserSupportThread(thread),
      (err) => console.error(err)
    );
    const unsubFeedback = subscribeUserFeedbackEntries(
      user.uid,
      (list) => setUserFeedbackEntries(list),
      (err) => console.error(err)
    );
    return () => {
      unsubTickets();
      unsubThread();
      unsubFeedback();
    };
  }, [authReady, user]);

  useEffect(() => {
    if (!authReady || !user || user.email?.toLowerCase() !== ADMIN_EMAIL) return;
    const unsubTickets = subscribeAllSupportTicketsAdmin(
      (list) => setAdminTickets(list),
      (err) => console.error(err)
    );
    const unsubThreads = subscribeAllSupportThreadsAdmin(
      (list) => setAdminSupportThreads(list),
      (err) => console.error(err)
    );
    const unsubUsers = subscribeAllUsersAdmin(
      (list) => setAdminUsers(list),
      (err) => console.error(err)
    );
    const unsubFeedback = subscribeAllFeedbackEntriesAdmin(
      (list) => setAdminFeedbackEntries(list),
      (err) => console.error(err)
    );
    return () => {
      unsubTickets();
      unsubThreads();
      unsubUsers();
      unsubFeedback();
    };
  }, [authReady, user]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, isSending]);

  const handleSignIn = async () => {
    setIsSigningIn(true);
    setErrorBanner(null);
    try {
      await signInWithGooglePopup();
      setShowAuthGateModal(false);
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
      if (activeTab === 'admin') setActiveTab('home');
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
    setHeroPrompt('');
    setErrorBanner(null);
    setActiveTab('home');
  };

  const handleSelectConversation = async (id: string) => {
    if (!user) return;
    abortControllerRef.current?.abort();
    setIsSending(false);
    setActiveConversationId(id);
    setLoadingMessages(true);
    setErrorBanner(null);
    setActiveTab('home');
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
          const item: LocalAttachment = {
            id: makeId('att'),
            name: file.name,
            mimeType: compressed.mimeType,
            sizeBytes: compressed.sizeBytes,
            data: compressed.base64,
            previewUrl: compressed.previewUrl,
            kind: 'image',
          };
          setAttachments((prev) => [...prev, item].slice(0, 6));
          setSessionFiles((prev) => [item, ...prev].slice(0, 12));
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

        const item: LocalAttachment = {
          id: makeId('att'),
          name: file.name,
          mimeType: mime,
          sizeBytes: file.size,
          data: base64,
          previewUrl,
          kind,
        };
        setAttachments((prev) => [...prev, item].slice(0, 6));
        setSessionFiles((prev) => [item, ...prev].slice(0, 12));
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
      setActiveTab('home');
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

  const sendMessageCore = async (
    textToSend: string,
    currentAttachments: LocalAttachment[],
    historyOverride?: ChatMessageItem[],
    appendUserMessage = true
  ) => {
    if (isSending) return;
    if (!textToSend && currentAttachments.length === 0) return;

    if (isGuestLimitReached) {
      setShowAuthGateModal(true);
      return;
    }

    setActiveTab('home');
    setErrorBanner(null);
    setIsSending(true);
    lastRequestRef.current = { prompt: textToSend, attachments: currentAttachments };

    const controller = new AbortController();
    abortControllerRef.current = controller;

    const activeModelLabel: ChatModelId = model;
    const baseMessages = historyOverride ?? messages;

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

    const historySnapshot = baseMessages.map((m) => ({
      role: m.role,
      text: m.content,
    }));

    setMessages(
      appendUserMessage
        ? [...baseMessages, userMsg, placeholderAssistant]
        : [...baseMessages, placeholderAssistant]
    );

    let convId: string | null = activeConversationId;
    let accumulated = '';
    let finalSources: GroundingSource[] = [];
    let usedModel: string = activeModelLabel;

    try {
      if (user && appendUserMessage) {
        const hadExistingUnsaved = !convId && baseMessages.length > 0;
        convId = await ensureConversationInCloud(
          (hadExistingUnsaved ? baseMessages[0]?.content : textToSend) ||
            currentAttachments[0]?.name ||
            'محادثة جديدة',
          mode,
          activeModelLabel
        );
        if (convId) {
          if (hadExistingUnsaved) {
            for (const priorMsg of baseMessages) {
              await saveMessageDoc(convId, user.uid, priorMsg);
            }
          }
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

      if (!user && accumulated.trim().length > 0) {
        setGuestMessageCount((prev) => {
          const next = Math.max(prev, 1);
          try {
            localStorage.setItem('moeen_guest_msg_count', String(next));
          } catch {
            // Ignore storage error
          }
          return next;
        });
      }

      if (user && convId) {
        await saveMessageDoc(convId, user.uid, finishedAssistant);
        await updateConversationDoc(convId, {
          mode,
          model: usedModel,
          messageCount: historySnapshot.length + (appendUserMessage ? 2 : 1),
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

  const handleSend = async (overridePrompt?: string) => {
    if (isSending) return;
    if (isGuestLimitReached) {
      setShowAuthGateModal(true);
      return;
    }
    const textToSend = (overridePrompt ?? inputText).trim();
    const currentAttachments = overridePrompt && !attachments.length ? [] : [...attachments];
    if (!textToSend && currentAttachments.length === 0) return;

    if (!overridePrompt) setInputText('');
    setAttachments([]);
    await sendMessageCore(textToSend, currentAttachments);
  };

  const handleRetryAtIndex = async (assistantIndex: number) => {
    if (isSending) return;
    if (isGuestLimitReached) {
      setShowAuthGateModal(true);
      return;
    }
    const precedingUserIdx = assistantIndex - 1;
    const prevUserMsg = messages[precedingUserIdx];
    if (!prevUserMsg || prevUserMsg.role !== 'user') {
      if (lastRequestRef.current) {
        await sendMessageCore(lastRequestRef.current.prompt, lastRequestRef.current.attachments);
      }
      return;
    }

    const trimmedHistory = messages.slice(0, assistantIndex);
    await sendMessageCore(
      prevUserMsg.content,
      prevUserMsg.localAttachments || [],
      trimmedHistory,
      false
    );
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

  const handleHeroSubmit = () => {
    if (isGuestLimitReached) {
      setShowAuthGateModal(true);
      return;
    }
    const val = heroPrompt.trim();
    if (!val) {
      textareaRef.current?.focus();
      return;
    }
    setHeroPrompt('');
    void handleSend(val);
  };

  const avgPlatformRating =
    platformRatings.length > 0
      ? (platformRatings.reduce((acc, r) => acc + r.rating, 0) / platformRatings.length).toFixed(1)
      : null;

  return (
    <div
      className="h-screen w-full flex flex-col bg-[#F3F4FA] dark:bg-[#090D1B] text-slate-900 dark:text-slate-100 overflow-hidden"
      dir="rtl"
      onDragOver={(e) => {
        e.preventDefault();
        setIsDragging(true);
      }}
      onDragLeave={() => setIsDragging(false)}
      onDrop={handleDrop}
    >
      <input
        ref={fileInputRef}
        type="file"
        multiple
        accept="image/*,video/*,audio/*,application/pdf,.txt,.md,.csv,.json,.py,.js,.ts,.html,.css"
        onChange={handleFileChange}
        className="hidden"
      />

      {isDragging && (
        <div className="fixed inset-0 z-50 bg-indigo-950/30 backdrop-blur-[2px] border-2 border-dashed border-[#5028E0] flex items-center justify-center pointer-events-none">
          <div className="bg-white dark:bg-slate-900 px-6 py-4 rounded-2xl border border-indigo-200 dark:border-indigo-800 text-sm font-semibold text-[#5028E0] dark:text-indigo-300 shadow-lg">
            أفلت الصور أو الفيديوهات أو ملفات PDF أو التسجيلات الصوتية هنا
          </div>
        </div>
      )}

      {/* Top Header Bar (3-Zone Contract) */}
      <header className="h-16 shrink-0 bg-white/95 dark:bg-[#11162A]/95 border-b border-indigo-100 dark:border-slate-800/90 px-4 sm:px-6 flex items-center justify-between gap-4 backdrop-blur z-20">
        {/* Zone 1: Always-Visible 3-Bar Drawer Toggle + Brand Wordmark */}
        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => setSidebarOpen((v) => !v)}
            className="p-2 rounded-xl border border-indigo-100 dark:border-slate-800 text-slate-700 dark:text-slate-200 hover:bg-indigo-50 dark:hover:bg-slate-800 hover:text-[#5028E0] transition-colors"
            aria-label="قائمة المحادثات والأقسام"
            title="عرض أو إخفاء قائمة المحادثات"
          >
            <Menu className="w-5 h-5" />
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('home')}
            className="flex items-center gap-2.5 whitespace-nowrap shrink-0"
          >
            <span className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#5028E0] to-[#744BF7] text-white flex items-center justify-center shadow-xs">
              <Brain className="w-5 h-5" />
            </span>
            <span className="text-lg font-bold tracking-tight text-slate-900 dark:text-white">
              مُعِين AI
            </span>
          </button>
        </div>

        {/* Zone 2: Clean Single-Line Nav Links */}
        <nav className="hidden lg:flex items-center gap-5 text-sm font-medium text-slate-600 dark:text-slate-300">
          <button
            type="button"
            onClick={() => {
              setActiveTab('home');
              setMode('baccalaureate');
            }}
            className={`py-1 transition-colors whitespace-nowrap shrink-0 border-b-2 ${
              activeTab === 'home'
                ? 'border-[#5028E0] text-[#5028E0] dark:text-indigo-300 font-semibold'
                : 'border-transparent hover:text-[#5028E0] dark:hover:text-indigo-300'
            }`}
          >
            الرئيسية
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('features')}
            className={`py-1 transition-colors whitespace-nowrap shrink-0 border-b-2 ${
              activeTab === 'features'
                ? 'border-[#5028E0] text-[#5028E0] dark:text-indigo-300 font-semibold'
                : 'border-transparent hover:text-[#5028E0] dark:hover:text-indigo-300'
            }`}
          >
            المميزات
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('ratings')}
            className={`py-1 inline-flex items-center gap-1 transition-colors whitespace-nowrap shrink-0 border-b-2 ${
              activeTab === 'ratings'
                ? 'border-[#5028E0] text-[#5028E0] dark:text-indigo-300 font-semibold'
                : 'border-transparent hover:text-[#5028E0] dark:hover:text-indigo-300'
            }`}
          >
            <span>التقييمات</span>
            {avgPlatformRating && (
              <span className="text-[11px] font-bold text-amber-500 tabular-nums">
                {avgPlatformRating}★
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('feedback')}
            className={`py-1 transition-colors whitespace-nowrap shrink-0 border-b-2 ${
              activeTab === 'feedback'
                ? 'border-[#5028E0] text-[#5028E0] dark:text-indigo-300 font-semibold'
                : 'border-transparent hover:text-[#5028E0] dark:hover:text-indigo-300'
            }`}
          >
            الاقتراحات والشكاوي
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('faq')}
            className={`py-1 transition-colors whitespace-nowrap shrink-0 border-b-2 ${
              activeTab === 'faq'
                ? 'border-[#5028E0] text-[#5028E0] dark:text-indigo-300 font-semibold'
                : 'border-transparent hover:text-[#5028E0] dark:hover:text-indigo-300'
            }`}
          >
            الأسئلة الشائعة
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('support')}
            className={`py-1 inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 border-b-2 ${
              activeTab === 'support'
                ? 'border-[#5028E0] text-[#5028E0] dark:text-indigo-300 font-semibold'
                : 'border-transparent hover:text-[#5028E0] dark:hover:text-indigo-300'
            }`}
          >
            <span>الدعم</span>
            {userSupportThread?.unreadByUser && (
              <span className="w-2 h-2 rounded-full bg-rose-500" title="لديك رد جديد من الدعم" />
            )}
          </button>
          {isAdmin && (
            <button
              type="button"
              onClick={() => setActiveTab('admin')}
              className={`py-1 inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 border-b-2 ${
                activeTab === 'admin'
                  ? 'border-[#5028E0] text-[#5028E0] dark:text-indigo-300 font-semibold'
                  : 'border-transparent text-[#5028E0] dark:text-indigo-300 hover:opacity-80'
              }`}
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>لوحة الإدارة</span>
              {adminSupportThreads.some((t) => t.unreadByAdmin) && (
                <span className="w-2 h-2 rounded-full bg-rose-500" title="رسائل دعم جديدة" />
              )}
            </button>
          )}
        </nav>

        {/* Zone 3: Theme Toggle + Primary Account CTA */}
        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => setDarkMode((v) => !v)}
            className="w-9 h-9 rounded-full border border-indigo-100 dark:border-slate-700 bg-[#F4F5FB] dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:text-[#5028E0] flex items-center justify-center transition-colors"
            aria-label={darkMode ? 'الوضع الفاتح' : 'الوضع الداكن'}
            title={darkMode ? 'الوضع الفاتح' : 'الوضع الداكن'}
          >
            {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>

          {user ? (
            <button
              type="button"
              onClick={() => setActiveTab(isAdmin ? 'admin' : 'settings')}
              className="inline-flex items-center gap-2 pl-3.5 pr-1.5 py-1.5 rounded-full bg-gradient-to-l from-[#5028E0] to-[#6B46F6] hover:from-[#4320C7] hover:to-[#5B35EB] text-white text-xs font-semibold transition-all whitespace-nowrap shrink-0 shadow-xs"
            >
              {user.photoURL ? (
                <img
                  src={user.photoURL}
                  alt={user.displayName || 'حسابي'}
                  referrerPolicy="no-referrer"
                  className="w-6 h-6 rounded-full object-cover"
                />
              ) : (
                <UserIcon className="w-4 h-4" />
              )}
              <span>{isAdmin ? 'لوحة الإدارة' : 'حسابي'}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={handleSignIn}
              disabled={isSigningIn}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-gradient-to-l from-[#5028E0] to-[#6B46F6] hover:from-[#4320C7] hover:to-[#5B35EB] text-white text-xs font-semibold transition-all whitespace-nowrap shrink-0 shadow-xs disabled:opacity-60"
            >
              <LogIn className="w-3.5 h-3.5" />
              <span>{isSigningIn ? 'جاري الدخول...' : 'حسابي'}</span>
            </button>
          )}
        </div>
      </header>

      {/* Main Body */}
      <div className="flex-1 flex min-h-0 max-w-[1440px] w-full mx-auto">
        <Sidebar
          isOpen={sidebarOpen}
          onClose={() => setSidebarOpen(false)}
          activeTab={activeTab}
          onSelectTab={setActiveTab}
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

        <div className="flex-1 flex min-w-0 min-h-0 p-3 sm:p-4 gap-4 overflow-hidden">
          <main className="flex-1 flex flex-col min-w-0 min-h-0 gap-3.5 overflow-hidden">
            {activeTab === 'features' ? (
              <FeaturesFullPage
                onGoToChat={(m) => {
                  setMode(m);
                  setActiveTab('home');
                }}
                onOpenPicker={openPickerWithAccept}
              />
            ) : activeTab === 'ratings' ? (
              <RatingsFullPage
                user={user}
                isSigningIn={isSigningIn}
                onSignIn={handleSignIn}
                ratings={platformRatings}
              />
            ) : activeTab === 'feedback' ? (
              <FeedbackFullPage
                user={user}
                isSigningIn={isSigningIn}
                onSignIn={handleSignIn}
                entries={userFeedbackEntries}
              />
            ) : activeTab === 'faq' ? (
              <FaqFullPage
                onGoToSupport={() => setActiveTab('support')}
                onGoToChat={() => setActiveTab('home')}
              />
            ) : activeTab === 'support' ? (
              <SupportFullPage
                user={user}
                isSigningIn={isSigningIn}
                onSignIn={handleSignIn}
                supportThread={userSupportThread}
                tickets={userTickets}
                onOpenAdmin={isAdmin ? () => setActiveTab('admin') : undefined}
              />
            ) : activeTab === 'admin' ? (
              <AdminDashboardPage
                user={user}
                supportThreads={adminSupportThreads}
                tickets={adminTickets}
                users={adminUsers}
                feedbackEntries={adminFeedbackEntries}
                platformRatings={platformRatings}
              />
            ) : activeTab === 'files' ? (
              <div className="flex-1 overflow-y-auto bg-white dark:bg-[#11162A] rounded-2xl border border-indigo-100 dark:border-slate-800 p-5 sm:p-6 space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                      ملفاتي والوسائط المرفوعة
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                      ارفع صوراً أو فيديوهات أو ملفات PDF أو أكواد ليقرأها المساعد الذكي بدقة ويجيب عليها.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      openPickerWithAccept(
                        'image/*,video/*,audio/*,application/pdf,.txt,.md,.csv,.json,.py,.js,.ts,.html,.css'
                      )
                    }
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#5028E0] hover:bg-[#4320C7] text-white text-xs font-semibold transition-colors"
                  >
                    <Paperclip className="w-4 h-4" />
                    <span>رفع ملف جديد</span>
                  </button>
                </div>

                {sessionFiles.length === 0 ? (
                  <div className="py-16 text-center border-2 border-dashed border-indigo-200 dark:border-slate-700 rounded-2xl space-y-3">
                    <FileText className="w-10 h-10 text-[#5028E0] dark:text-indigo-400 mx-auto" />
                    <div className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                      لم ترفع ملفات في هذه الجلسة بعد
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
                      اسحب أي صورة تمرين أو فيديو شرح أو ملف PDF إلى هنا، أو اضغط على زر "رفع ملف جديد".
                    </p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    {sessionFiles.map((file) => (
                      <div
                        key={file.id}
                        className="p-3.5 rounded-xl border border-indigo-100 dark:border-slate-800 bg-[#F8F9FE] dark:bg-slate-900 space-y-2.5"
                      >
                        {file.kind === 'image' && file.previewUrl ? (
                          <img
                            src={file.previewUrl}
                            alt={file.name}
                            className="w-full h-32 object-cover rounded-lg"
                          />
                        ) : (
                          <div className="h-24 rounded-lg bg-indigo-50 dark:bg-indigo-950/50 flex items-center justify-center">
                            {file.kind === 'video' ? (
                              <Film className="w-8 h-8 text-[#5028E0]" />
                            ) : file.kind === 'audio' ? (
                              <Mic className="w-8 h-8 text-[#5028E0]" />
                            ) : (
                              <FileText className="w-8 h-8 text-[#5028E0]" />
                            )}
                          </div>
                        )}
                        <div className="text-xs font-semibold truncate">{file.name}</div>
                        <div className="flex items-center justify-between text-[11px] text-slate-500">
                          <span className="tabular-nums">{formatFileSize(file.sizeBytes)}</span>
                          <button
                            type="button"
                            onClick={() => {
                              setAttachments([file]);
                              setActiveTab('home');
                              textareaRef.current?.focus();
                            }}
                            className="text-[#5028E0] dark:text-indigo-300 font-semibold hover:underline"
                          >
                            اسأل عنه في الدردشة
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ) : activeTab === 'docs' ? (
              <div className="flex-1 overflow-y-auto bg-white dark:bg-[#11162A] rounded-2xl border border-indigo-100 dark:border-slate-800 p-5 sm:p-6 space-y-5">
                <div>
                  <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                    دليل مواد البكالوريا والحل النموذجي
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                    اختر المادة لفتح محادثة متخصصة بالمنهجية الرسمية والتحقق الكامل من الإجابات.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {SUBJECT_OPTIONS.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setMode('baccalaureate');
                        setSubject(item.id);
                        setInputText(item.samplePrompt);
                        setActiveTab('home');
                        textareaRef.current?.focus();
                      }}
                      className="text-right p-4 rounded-xl border border-indigo-100 dark:border-slate-800 bg-[#F8F9FE] dark:bg-slate-900 hover:border-[#5028E0] transition-colors space-y-1.5"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-bold text-slate-900 dark:text-white">
                          {item.label}
                        </span>
                        <GraduationCap className="w-4 h-4 text-[#5028E0] dark:text-indigo-400" />
                      </div>
                      <p className="text-xs text-slate-600 dark:text-slate-400 line-clamp-2 leading-relaxed">
                        {item.samplePrompt}
                      </p>
                    </button>
                  ))}
                </div>
              </div>
            ) : activeTab === 'settings' ? (
              <div className="flex-1 overflow-y-auto bg-white dark:bg-[#11162A] rounded-2xl border border-indigo-100 dark:border-slate-800 p-5 sm:p-6 space-y-6">
                <div>
                  <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                    إعدادات المساعد الذكي والحساب
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                    اضبط توازن السرعة والتحقق المعمّق وأسلوب الإجابة المفضل لديك.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="p-4 rounded-xl border border-indigo-100 dark:border-slate-800 space-y-2.5">
                    <label className="block text-xs font-bold text-slate-800 dark:text-slate-200">
                      سرعة ونموذج الذكاء الاصطناعي
                    </label>
                    <select
                      value={model}
                      onChange={(e) => setModel(e.target.value as ChatModelId)}
                      className="w-full px-3 py-2 text-xs rounded-lg bg-[#F4F5FB] dark:bg-slate-900 border border-indigo-200 dark:border-slate-700 text-slate-900 dark:text-slate-100"
                    >
                      <option value="gemini-3.5-flash-lite">استجابة فورية ذكية (الأسرع — موصى به)</option>
                      <option value="gemini-4-hydrogen">تحقق متقدم (Hydrogen)</option>
                      <option value="gemini-4-neon">النموذج المتفوق (Neon)</option>
                      <option value="gemini-4-carbon">التفكير العميق (Carbon)</option>
                    </select>
                  </div>

                  <div className="p-4 rounded-xl border border-indigo-100 dark:border-slate-800 space-y-2.5">
                    <label className="block text-xs font-bold text-slate-800 dark:text-slate-200">
                      مادة البكالوريا الافتراضية
                    </label>
                    <select
                      value={subject}
                      onChange={(e) => setSubject(e.target.value as BaccalaureateSubject)}
                      className="w-full px-3 py-2 text-xs rounded-lg bg-[#F4F5FB] dark:bg-slate-900 border border-indigo-200 dark:border-slate-700 text-slate-900 dark:text-slate-100"
                    >
                      {SUBJECT_OPTIONS.map((opt) => (
                        <option key={opt.id} value={opt.id}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <button
                    type="button"
                    onClick={() => setDeepThinking((v) => !v)}
                    className={`p-4 rounded-xl border text-right transition-colors ${
                      deepThinking
                        ? 'border-[#5028E0] bg-indigo-50/70 dark:bg-indigo-950/50'
                        : 'border-indigo-100 dark:border-slate-800'
                    }`}
                  >
                    <div className="text-xs font-bold text-slate-900 dark:text-white flex items-center justify-between">
                      <span>التحقق المعمّق للمسائل المعقدة</span>
                      <span className="text-[#5028E0] dark:text-indigo-300">
                        {deepThinking ? 'مفعّل' : 'تلقائي سريع'}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                      تلقائياً يستجيب النظام بأقصى سرعة للأسئلة العامة، ويتحقق مضاعفاً في المسائل والصور.
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => setDarkMode((v) => !v)}
                    className="p-4 rounded-xl border border-indigo-100 dark:border-slate-800 text-right hover:border-[#5028E0] transition-colors"
                  >
                    <div className="text-xs font-bold text-slate-900 dark:text-white flex items-center justify-between">
                      <span>مظهر الواجهة</span>
                      <span className="text-[#5028E0] dark:text-indigo-300">
                        {darkMode ? 'الوضع الداكن' : 'الوضع الفاتح'}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                      بدّل بين الوضع النهاري المشرق والوضع الليلي المريح للعين.
                    </p>
                  </button>
                </div>

                <div className="pt-2 flex justify-end">
                  <button
                    type="button"
                    onClick={() => setActiveTab('home')}
                    className="px-5 py-2 rounded-xl bg-[#5028E0] hover:bg-[#4320C7] text-white text-xs font-semibold"
                  >
                    العودة للدردشة
                  </button>
                </div>
              </div>
            ) : (
              <>
                {/* Hero Banner Card */}
                {messages.length === 0 && (
                  <section className="relative shrink-0 rounded-2xl overflow-hidden bg-gradient-to-l from-[#3D1CC4] via-[#5430E6] to-[#6D47F5] text-white shadow-sm">
                    <img
                      src={HERO_IMAGE_URL}
                      alt="مساعد الذكاء الاصطناعي"
                      referrerPolicy="no-referrer"
                      className="absolute inset-0 w-full h-full object-cover object-left opacity-85 pointer-events-none select-none"
                    />
                    <div
                      className="absolute inset-0 bg-gradient-to-l from-[#2E11A5]/95 via-[#4320C7]/85 to-transparent pointer-events-none"
                      aria-hidden="true"
                    />

                    <div className="relative z-10 p-5 sm:p-6 lg:pl-[34%] space-y-3.5">
                      <div className="space-y-1">
                        <h1 className="text-2xl sm:text-3xl font-bold leading-snug text-balance">
                          مساعدك الذكي في كل وقت
                        </h1>
                        <p className="text-xs sm:text-sm text-indigo-100/95">
                          اسأل .. احصل على إجابات دقيقة ومجانية 100% .. وحل أسئلة البكالوريا بسهولة
                        </p>
                      </div>

                      <div className="flex items-center gap-2 bg-white rounded-full p-1.5 pr-4 shadow-md max-w-xl">
                        <Sparkles className="w-4 h-4 text-[#5028E0] shrink-0" />
                        <input
                          type="text"
                          value={heroPrompt}
                          onChange={(e) => setHeroPrompt(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              handleHeroSubmit();
                            }
                          }}
                          placeholder="اكتب سؤالك هنا..."
                          className="flex-1 min-w-0 bg-transparent text-xs sm:text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={handleHeroSubmit}
                          className="w-9 h-9 rounded-full bg-gradient-to-l from-[#5028E0] to-[#744BF7] hover:from-[#4320C7] hover:to-[#5B35EB] text-white flex items-center justify-center shrink-0 transition-transform active:scale-95"
                          aria-label="إرسال السؤال"
                        >
                          <Send className="w-4 h-4" />
                        </button>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => openPickerWithAccept('image/*')}
                          className="px-3.5 py-1.5 rounded-full bg-white/15 hover:bg-white/25 border border-white/20 text-white text-xs font-medium transition-colors whitespace-nowrap"
                        >
                          حل تمرين من صورة
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setAnswerStyle('grade');
                            textareaRef.current?.focus();
                          }}
                          className="px-3.5 py-1.5 rounded-full bg-white/15 hover:bg-white/25 border border-white/20 text-white text-xs font-medium transition-colors whitespace-nowrap"
                        >
                          صحّح إجابتي الآن
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            void handleSend('اشرح لي أهم أفكار الدوال الأسية واللوغاريتمية للبكالوريا بأسلوب مبسط وسريع.')
                          }
                          className="px-3.5 py-1.5 rounded-full bg-white/15 hover:bg-white/25 border border-white/20 text-white text-xs font-medium transition-colors whitespace-nowrap"
                        >
                          اشرح لي درساً صعباً
                        </button>
                      </div>
                    </div>
                  </section>
                )}

                {/* Main Interactive Chat Container */}
                <section className="flex-1 flex flex-col min-h-0 bg-white dark:bg-[#11162A] rounded-2xl border border-indigo-100 dark:border-slate-800 overflow-hidden shadow-xs">
                  {/* Compact 3-Bar Switcher, Subject & Answer-Style Control Strip */}
                  <div className="shrink-0 px-3 sm:px-4 py-2.5 border-b border-indigo-100/80 dark:border-slate-800 bg-[#FAFBFD] dark:bg-[#0E1325] flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="flex flex-wrap items-center gap-2">
                      {/* 3-Bar Conversations Quick Switcher inside Chat */}
                      <div className="relative">
                        <button
                          type="button"
                          onClick={() => setShowQuickConvsMenu((v) => !v)}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-indigo-200 dark:border-slate-700 hover:border-[#5028E0] text-slate-700 dark:text-slate-200 font-semibold transition-colors whitespace-nowrap"
                          title="التنقل بين المحادثات (3 شرط)"
                          aria-label="التنقل بين المحادثات"
                        >
                          <Menu className="w-3.5 h-3.5 text-[#5028E0] dark:text-indigo-300" />
                          <span>المحادثات</span>
                          {user && conversations.length > 0 && (
                            <span className="text-[11px] text-[#5028E0] dark:text-indigo-300 tabular-nums">
                              ({conversations.length})
                            </span>
                          )}
                        </button>

                        {showQuickConvsMenu && (
                          <div className="absolute right-0 top-full mt-1.5 w-72 max-h-80 overflow-y-auto rounded-2xl bg-white dark:bg-[#141A33] border border-indigo-200 dark:border-slate-700 shadow-xl z-40 p-2 space-y-1.5">
                            <div className="flex items-center justify-between gap-2 px-2 py-1 border-b border-indigo-100 dark:border-slate-800">
                              <span className="text-xs font-bold text-slate-800 dark:text-slate-100">
                                التنقل السريع بين المحادثات
                              </span>
                              <button
                                type="button"
                                onClick={() => setShowQuickConvsMenu(false)}
                                className="p-1 rounded text-slate-400 hover:text-slate-700"
                                aria-label="إغلاق"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </div>

                            <button
                              type="button"
                              onClick={() => {
                                handleNewConversation();
                                setShowQuickConvsMenu(false);
                              }}
                              className="w-full flex items-center gap-2 px-3 py-2 rounded-xl bg-[#EEF0FF] dark:bg-indigo-950/60 text-[#5028E0] dark:text-indigo-300 font-bold hover:brightness-95 transition-all"
                            >
                              <Plus className="w-3.5 h-3.5" />
                              <span>بدء محادثة جديدة</span>
                            </button>

                            {!user ? (
                              <div className="p-3 text-center space-y-2">
                                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                                  سجّل الدخول بحساب Google لحفظ والانتقال بين محادثاتك السابقة.
                                </p>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setShowQuickConvsMenu(false);
                                    void handleSignIn();
                                  }}
                                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#5028E0] text-white text-[11px] font-semibold"
                                >
                                  <LogIn className="w-3 h-3" />
                                  <span>دخول بـ Google</span>
                                </button>
                              </div>
                            ) : conversations.length === 0 ? (
                              <div className="p-3 text-center text-[11px] text-slate-500">
                                لا توجد محادثات سابقة بعد.
                              </div>
                            ) : (
                              conversations.slice(0, 15).map((conv) => (
                                <button
                                  key={conv.id}
                                  type="button"
                                  onClick={() => {
                                    void handleSelectConversation(conv.id);
                                    setShowQuickConvsMenu(false);
                                  }}
                                  className={`w-full text-right flex items-center gap-2 px-3 py-2 rounded-xl transition-colors ${
                                    conv.id === activeConversationId
                                      ? 'bg-[#5028E0] text-white font-semibold'
                                      : 'hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200'
                                  }`}
                                >
                                  <MessageSquare className="w-3.5 h-3.5 shrink-0 opacity-80" />
                                  <span className="truncate flex-1">{conv.title}</span>
                                </button>
                              ))
                            )}
                          </div>
                        )}
                      </div>

                      <div className="flex items-center gap-0.5 p-0.5 rounded-lg bg-indigo-50/80 dark:bg-slate-900 border border-indigo-100 dark:border-slate-800">
                        {ANSWER_STYLE_OPTIONS.map((opt) => {
                          const Icon = opt.icon;
                          const active = answerStyle === opt.id;
                          return (
                            <button
                              key={opt.id}
                              type="button"
                              onClick={() => setAnswerStyle(opt.id)}
                              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md font-medium transition-colors whitespace-nowrap shrink-0 ${
                                active
                                  ? 'bg-white dark:bg-slate-800 text-[#5028E0] dark:text-indigo-300 shadow-xs'
                                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                              }`}
                            >
                              <Icon className="w-3.5 h-3.5" />
                              <span>{opt.label}</span>
                            </button>
                          );
                        })}
                      </div>

                      {mode === 'baccalaureate' && (
                        <div className="relative">
                          <select
                            value={subject}
                            onChange={(e) => setSubject(e.target.value as BaccalaureateSubject)}
                            aria-label="اختيار المادة"
                            className="appearance-none pl-6 pr-2.5 py-1 rounded-lg bg-indigo-50/80 dark:bg-slate-900 border border-indigo-100 dark:border-slate-800 text-slate-700 dark:text-slate-200 font-medium focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
                          >
                            {SUBJECT_OPTIONS.map((item) => (
                              <option key={item.id} value={item.id}>
                                {item.label}
                              </option>
                            ))}
                          </select>
                          <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute left-1.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                        </div>
                      )}
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setDeepThinking((v) => !v)}
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border transition-colors whitespace-nowrap ${
                          deepThinking
                            ? 'bg-indigo-50 dark:bg-indigo-950/60 border-[#5028E0] text-[#5028E0] dark:text-indigo-300 font-semibold'
                            : 'bg-white dark:bg-slate-900 border-indigo-100 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:text-slate-900'
                        }`}
                        title="تفعيل تحقق إضافي للمسائل المعقدة"
                      >
                        <Brain className="w-3.5 h-3.5" />
                        <span>تحقق فائق</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setUseSearch((v) => !v)}
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border transition-colors whitespace-nowrap ${
                          useSearch
                            ? 'bg-indigo-50 dark:bg-indigo-950/60 border-[#5028E0] text-[#5028E0] dark:text-indigo-300 font-semibold'
                            : 'bg-white dark:bg-slate-900 border-indigo-100 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:text-slate-900'
                        }`}
                        title="بحث الويب عند الحاجة لمعلومات حديثة"
                      >
                        <Globe className="w-3.5 h-3.5" />
                        <span>بحث الويب</span>
                      </button>
                    </div>
                  </div>

                  {/* Scrollable Messages Area */}
                  <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-5">
                    {loadingMessages ? (
                      <div className="py-16 flex flex-col items-center justify-center gap-2.5 text-slate-500">
                        <Loader2 className="w-6 h-6 animate-spin text-[#5028E0]" />
                        <span className="text-sm">جاري تحميل المحادثة...</span>
                      </div>
                    ) : messages.length === 0 ? (
                      <div className="max-w-5xl mx-auto py-1 space-y-5">
                        {/* Balanced Horizontal Features Grid */}
                        <div className="space-y-2.5">
                          <div className="flex items-center justify-between px-1 text-xs">
                            <span className="font-bold text-slate-800 dark:text-slate-100 flex items-center gap-1.5">
                              <Sparkles className="w-3.5 h-3.5 text-[#5028E0] dark:text-indigo-400" />
                              <span>مميزات مُعِين AI المتكاملة</span>
                            </span>
                            <button
                              type="button"
                              onClick={() => setActiveTab('features')}
                              className="text-[#5028E0] dark:text-indigo-300 font-semibold hover:underline"
                            >
                              عرض كل المميزات ←
                            </button>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                            <button
                              type="button"
                              onClick={() => {
                                setModel('gemini-3.5-flash-lite');
                                textareaRef.current?.focus();
                              }}
                              className="text-right p-3.5 rounded-2xl border border-indigo-100 dark:border-slate-800 bg-[#FAFBFD] dark:bg-slate-900/70 hover:border-[#5028E0] transition-all space-y-2"
                            >
                              <span className="w-9 h-9 rounded-xl bg-amber-50 dark:bg-amber-950/50 text-amber-500 flex items-center justify-center">
                                <Zap className="w-4 h-4" />
                              </span>
                              <div className="text-xs font-bold text-slate-900 dark:text-white">
                                إجابة فورية ودقيقة
                              </div>
                              <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                                حلول منظمة في الفيزياء والرياضيات بأسرع وقت دون أخطاء
                              </p>
                            </button>

                            <button
                              type="button"
                              onClick={() => {
                                setSubject('arabic');
                                textareaRef.current?.focus();
                              }}
                              className="text-right p-3.5 rounded-2xl border border-indigo-100 dark:border-slate-800 bg-[#FAFBFD] dark:bg-slate-900/70 hover:border-[#5028E0] transition-all space-y-2"
                            >
                              <span className="w-9 h-9 rounded-xl bg-violet-50 dark:bg-violet-950/60 text-violet-600 dark:text-violet-300 flex items-center justify-center">
                                <Languages className="w-4 h-4" />
                              </span>
                              <div className="text-xs font-bold text-slate-900 dark:text-white">
                                العربية والإنجليزية والمواد
                              </div>
                              <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                                إعراب وبلاغة وترجمة وقواعد جميع مواد البكالوريا بدقة
                              </p>
                            </button>

                            <button
                              type="button"
                              onClick={() => textareaRef.current?.focus()}
                              className="text-right p-3.5 rounded-2xl border border-indigo-100 dark:border-slate-800 bg-[#FAFBFD] dark:bg-slate-900/70 hover:border-[#5028E0] transition-all space-y-2"
                            >
                              <span className="w-9 h-9 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 flex items-center justify-center">
                                <Volume2 className="w-4 h-4" />
                              </span>
                              <div className="text-xs font-bold text-slate-900 dark:text-white">
                                تسميع صوتي وقراءة ناطقة
                              </div>
                              <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                                سجّل تسميعك للتصحيح الفوري واستمع للإجابة بالعربية والإنجليزية
                              </p>
                            </button>

                            <button
                              type="button"
                              onClick={() =>
                                openPickerWithAccept('image/*,video/*,application/pdf,.txt,.md,.csv,.py,.js')
                              }
                              className="text-right p-3.5 rounded-2xl border border-indigo-100 dark:border-slate-800 bg-[#FAFBFD] dark:bg-slate-900/70 hover:border-[#5028E0] transition-all space-y-2"
                            >
                              <span className="w-9 h-9 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-[#5028E0] dark:text-indigo-300 flex items-center justify-center">
                                <ImageIcon className="w-4 h-4" />
                              </span>
                              <div className="text-xs font-bold text-slate-900 dark:text-white">
                                تحليل الصور والفيديو وPDF
                              </div>
                              <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                                قراءة خط اليد وأوراق الامتحانات والمستندات وشرحها فوراً
                              </p>
                            </button>
                          </div>
                        </div>

                        {/* Quick Start Examples */}
                        <div className="space-y-2.5">
                          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 px-1">
                            <span className="font-bold text-slate-700 dark:text-slate-200">
                              جرّب سؤالاً فورياً أو ابدأ الآن
                            </span>
                            {!user && (
                              <span className="text-[#5028E0] dark:text-indigo-300 font-medium">
                                {isGuestLimitReached
                                  ? 'سجّل الدخول للمتابعة مجاناً'
                                  : 'الرسالة الأولى متاحة بدون تسجيل'}
                              </span>
                            )}
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                            <button
                              type="button"
                              onClick={() => {
                                setSubject('physics');
                                void handleSend(SUBJECT_OPTIONS[2].samplePrompt);
                              }}
                              className="text-right p-3.5 rounded-xl border border-indigo-100 dark:border-slate-800 bg-white dark:bg-slate-900/50 hover:border-[#5028E0] transition-colors space-y-1"
                            >
                              <div className="text-xs font-bold text-[#5028E0] dark:text-indigo-300">
                                مسألة فيزياء بالخطوات
                              </div>
                              <p className="text-[11px] text-slate-600 dark:text-slate-400 line-clamp-2 leading-relaxed">
                                {SUBJECT_OPTIONS[2].samplePrompt}
                              </p>
                            </button>

                            <button
                              type="button"
                              onClick={() => {
                                setSubject('math');
                                void handleSend(
                                  'ادرس تغيرات الدالة f(x) = (x² - 1)e^x واحسب نهاياتها عند الأطراف مع جدول التغيرات.'
                                );
                              }}
                              className="text-right p-3.5 rounded-xl border border-indigo-100 dark:border-slate-800 bg-white dark:bg-slate-900/50 hover:border-[#5028E0] transition-colors space-y-1"
                            >
                              <div className="text-xs font-bold text-[#5028E0] dark:text-indigo-300">
                                تحليل دالة في الرياضيات
                              </div>
                              <p className="text-[11px] text-slate-600 dark:text-slate-400 line-clamp-2 leading-relaxed">
                                ادرس تغيرات الدالة f(x) = (x² - 1)e^x واحسب نهاياتها عند الأطراف.
                              </p>
                            </button>

                            <button
                              type="button"
                              onClick={() => {
                                setSubject('arabic');
                                void handleSend(
                                  'أعرب الجملة التالية إعراباً تفصيلياً: (العلمُ نورٌ يهدي الطالبَ إلى النجاحِ).'
                                );
                              }}
                              className="text-right p-3.5 rounded-xl border border-indigo-100 dark:border-slate-800 bg-white dark:bg-slate-900/50 hover:border-[#5028E0] transition-colors space-y-1"
                            >
                              <div className="text-xs font-bold text-[#5028E0] dark:text-indigo-300">
                                إعراب وبلاغة عربية
                              </div>
                              <p className="text-[11px] text-slate-600 dark:text-slate-400 line-clamp-2 leading-relaxed">
                                أعرب الجملة التالية إعراباً تفصيلياً مع التشكيل والبيان.
                              </p>
                            </button>

                            <button
                              type="button"
                              onClick={() => {
                                setSubject('languages');
                                void handleSend(
                                  'اشرح الفرق بين Present Perfect و Past Simple في الإنجليزية مع 4 أمثلة مترجمة.'
                                );
                              }}
                              className="text-right p-3.5 rounded-xl border border-indigo-100 dark:border-slate-800 bg-white dark:bg-slate-900/50 hover:border-[#5028E0] transition-colors space-y-1"
                            >
                              <div className="text-xs font-bold text-[#5028E0] dark:text-indigo-300">
                                قواعد اللغة الإنجليزية
                              </div>
                              <p className="text-[11px] text-slate-600 dark:text-slate-400 line-clamp-2 leading-relaxed">
                                اشرح الفرق بين Present Perfect و Past Simple مع أمثلة مترجمة.
                              </p>
                            </button>
                          </div>
                        </div>
                      </div>
                    ) : (
                      <div className="max-w-3xl mx-auto w-full space-y-5">
                        {messages.map((msg, idx) => (
                          <MessageBubble
                            key={msg.id}
                            message={msg}
                            userPhotoUrl={user?.photoURL}
                            onQuickFollowUp={(followUp) => void handleSend(followUp)}
                            onRetry={
                              msg.role === 'assistant'
                                ? () => void handleRetryAtIndex(idx)
                                : undefined
                            }
                          />
                        ))}
                      </div>
                    )}
                    <div ref={messagesEndRef} />
                  </div>

                  {/* Bottom Chat Composer */}
                  <div className="shrink-0 p-3 sm:px-6 sm:pb-3.5 border-t border-indigo-100/80 dark:border-slate-800 bg-white dark:bg-[#11162A] space-y-2.5">
                    <div className="max-w-3xl mx-auto w-full space-y-2">
                      {isGuestLimitReached && (
                        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-200 dark:border-indigo-800 text-xs">
                          <span className="font-medium text-slate-800 dark:text-slate-100">
                            انتهت رسالتك التجريبية المجانية — سجّل الدخول للمتابعة وحفظ جميع محادثاتك مجاناً.
                          </span>
                          <button
                            type="button"
                            onClick={handleSignIn}
                            disabled={isSigningIn}
                            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#5028E0] hover:bg-[#4320C7] text-white font-semibold shrink-0 transition-colors disabled:opacity-60"
                          >
                            <LogIn className="w-3.5 h-3.5" />
                            <span>{isSigningIn ? 'جاري الدخول...' : 'تسجيل الدخول بـ Google'}</span>
                          </button>
                        </div>
                      )}

                      {errorBanner && (
                        <div className="flex items-center justify-between gap-3 px-3.5 py-2 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800/70 text-xs text-rose-700 dark:text-rose-300">
                          <span>{errorBanner}</span>
                          <div className="flex items-center gap-1.5 shrink-0">
                            {lastRequestRef.current && !isGuestLimitReached && (
                              <button
                                type="button"
                                onClick={() => {
                                  const last = lastRequestRef.current;
                                  if (!last) return;
                                  setErrorBanner(null);
                                  void sendMessageCore(last.prompt, last.attachments);
                                }}
                                title="إعادة المحاولة"
                                aria-label="إعادة المحاولة"
                                className="w-7 h-7 rounded-full bg-rose-600 hover:bg-rose-700 text-white flex items-center justify-center transition-colors"
                              >
                                <RotateCcw className="w-3.5 h-3.5" />
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => setErrorBanner(null)}
                              className="p-1 hover:text-rose-900"
                              aria-label="إغلاق التنبيه"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      )}

                      {attachments.length > 0 && (
                        <div className="flex flex-wrap gap-2">
                          {attachments.map((att) => (
                            <div
                              key={att.id}
                              className="flex items-center gap-2 px-2.5 py-1.5 rounded-xl bg-[#F4F5FB] dark:bg-slate-900 border border-indigo-100 dark:border-slate-700 text-xs"
                            >
                              {att.kind === 'image' && att.previewUrl ? (
                                <img
                                  src={att.previewUrl}
                                  alt={att.name}
                                  className="w-7 h-7 rounded object-cover"
                                />
                              ) : att.kind === 'video' ? (
                                <Film className="w-4 h-4 text-[#5028E0]" />
                              ) : att.kind === 'audio' ? (
                                <Mic className="w-4 h-4 text-[#5028E0]" />
                              ) : (
                                <FileText className="w-4 h-4 text-[#5028E0]" />
                              )}
                              <div className="min-w-0">
                                <div className="max-w-[130px] truncate font-medium">{att.name}</div>
                                <div className="text-[10px] text-slate-500 tabular-nums">
                                  {formatFileSize(att.sizeBytes)}
                                </div>
                              </div>
                              <button
                                type="button"
                                onClick={() => setAttachments((prev) => prev.filter((a) => a.id !== att.id))}
                                className="p-0.5 text-slate-400 hover:text-rose-600"
                                aria-label={`إزالة ${att.name}`}
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          ))}
                        </div>
                      )}

                      <div className="flex items-end gap-1.5 p-1.5 rounded-2xl border border-indigo-200 dark:border-slate-700 bg-[#F9FAFF] dark:bg-slate-900 focus-within:border-[#5028E0] focus-within:ring-2 focus-within:ring-indigo-500/20 transition-all">
                        <button
                          type="button"
                          onClick={() =>
                            openPickerWithAccept(
                              'image/*,video/*,audio/*,application/pdf,.txt,.md,.csv,.json,.py,.js,.ts,.html,.css'
                            )
                          }
                          disabled={isSending}
                          title="إرفاق صور أو فيديو أو PDF أو مستند"
                          aria-label="إرفاق ملفات"
                          className="p-2.5 rounded-xl text-slate-500 hover:text-[#5028E0] dark:text-slate-400 dark:hover:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-slate-800 transition-colors shrink-0"
                        >
                          <Paperclip className="w-5 h-5" />
                        </button>

                        <VoiceControls
                          disabled={isSending}
                          onAttachVoice={(att) => setAttachments((prev) => [...prev, att].slice(0, 6))}
                          onSendRecitation={(att) =>
                            void sendMessageCore(
                              'استمع إلى تسميعي الصوتي وصحّح أي خطأ في الحفظ أو النطق أو القواعد بدقة.',
                              [att]
                            )
                          }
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
                            isGuestLimitReached
                              ? 'سجّل الدخول بحساب Google لإرسال رسالة جديدة...'
                              : answerStyle === 'grade'
                                ? 'اكتب إجابتك أو ارفع صورة حلك لمراجعته وتصحيحه...'
                                : 'اكتب سؤالك هنا، أو أرفق صورة / فيديو / PDF / فويس...'
                          }
                          className="flex-1 resize-none bg-transparent py-2.5 px-1 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none max-h-36 overflow-y-auto"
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
                            disabled={!isGuestLimitReached && !inputText.trim() && attachments.length === 0}
                            className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-gradient-to-l from-[#5028E0] to-[#6B46F6] hover:from-[#4320C7] hover:to-[#5B35EB] disabled:from-slate-300 disabled:to-slate-300 dark:disabled:from-slate-800 dark:disabled:to-slate-800 text-white disabled:text-slate-500 text-xs font-semibold transition-all shrink-0 whitespace-nowrap"
                            aria-label="إرسال الرسالة"
                          >
                            <Send className="w-4 h-4" />
                            <span>{isGuestLimitReached ? 'سجّل للمتابعة' : 'إرسال'}</span>
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                </section>
              </>
            )}

            {/* Refined Developer Signature Footer Bar */}
            <footer className="shrink-0 rounded-xl bg-gradient-to-l from-[#EEF0FF] via-white to-[#EEF0FF] dark:from-indigo-950/60 dark:via-[#11162A] dark:to-indigo-950/60 border border-indigo-200/80 dark:border-indigo-800/60 px-4 py-2 flex flex-wrap items-center justify-between gap-2 shadow-2xs">
              <div className="flex items-center gap-2.5">
                <span className="w-7 h-7 rounded-lg bg-gradient-to-br from-[#5028E0] to-[#744BF7] text-white flex items-center justify-center shrink-0">
                  <Code2 className="w-3.5 h-3.5" />
                </span>
                <div className="text-xs sm:text-[13px] font-bold text-slate-800 dark:text-slate-100">
                  تصميم وتطوير :- <span className="text-[#5028E0] dark:text-indigo-300">محمد رمضان الحرباوي</span>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2.5 text-xs text-slate-600 dark:text-slate-400">
                <button
                  type="button"
                  onClick={() => setActiveTab('features')}
                  className="hover:text-[#5028E0] dark:hover:text-indigo-300 transition-colors"
                >
                  المميزات
                </button>
                <span aria-hidden="true">·</span>
                <button
                  type="button"
                  onClick={() => setActiveTab('ratings')}
                  className="hover:text-[#5028E0] dark:hover:text-indigo-300 transition-colors inline-flex items-center gap-1"
                >
                  <Star className="w-3 h-3 text-amber-500" />
                  <span>التقييمات</span>
                </button>
                <span aria-hidden="true">·</span>
                <button
                  type="button"
                  onClick={() => setActiveTab('feedback')}
                  className="hover:text-[#5028E0] dark:hover:text-indigo-300 transition-colors inline-flex items-center gap-1"
                >
                  <MessageSquarePlus className="w-3 h-3" />
                  <span>الاقتراحات والشكاوي</span>
                </button>
                <span aria-hidden="true">·</span>
                <button
                  type="button"
                  onClick={() => setActiveTab('faq')}
                  className="hover:text-[#5028E0] dark:hover:text-indigo-300 transition-colors"
                >
                  الأسئلة الشائعة
                </button>
                <span aria-hidden="true">·</span>
                <button
                  type="button"
                  onClick={() => setActiveTab('support')}
                  className="hover:text-[#5028E0] dark:hover:text-indigo-300 transition-colors font-semibold"
                >
                  الدعم الفني
                </button>
              </div>
            </footer>
          </main>
        </div>
      </div>
      {showAuthGateModal && !user && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setShowAuthGateModal(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-white dark:bg-[#11162A] border border-indigo-100 dark:border-slate-800 p-6 shadow-xl space-y-4 text-center"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-[#5028E0] to-[#744BF7] text-white flex items-center justify-center mx-auto shadow-sm">
              <LogIn className="w-6 h-6" />
            </div>
            <div className="space-y-1.5">
              <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                سجّل الدخول للمتابعة مجاناً
              </h3>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                لقد استخدمت رسالتك التجريبية الأولى. سجّل الدخول بحساب Google الآن لمواصلة طرح الأسئلة غير المحدودة وحفظ محادثاتك في السحابة.
              </p>
            </div>
            <div className="flex flex-col sm:flex-row gap-2.5 pt-2">
              <button
                type="button"
                onClick={handleSignIn}
                disabled={isSigningIn}
                className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-l from-[#5028E0] to-[#6B46F6] hover:from-[#4320C7] hover:to-[#5B35EB] text-white text-xs sm:text-sm font-semibold transition-all disabled:opacity-60"
              >
                <LogIn className="w-4 h-4" />
                <span>{isSigningIn ? 'جاري تسجيل الدخول...' : 'تسجيل الدخول بحساب Google'}</span>
              </button>
              <button
                type="button"
                onClick={() => setShowAuthGateModal(false)}
                className="px-4 py-2.5 rounded-xl border border-indigo-100 dark:border-slate-700 text-xs sm:text-sm font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
              >
                إغلاق
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
