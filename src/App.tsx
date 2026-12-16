import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type ClipboardEvent,
  type DragEvent,
  type KeyboardEvent,
} from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  ArrowLeft,
  Atom,
  Bell,
  BookOpen,
  Brain,
  Calculator,
  CheckCircle2,
  ChevronDown,
  Code2,
  Coins,
  Download,
  FileText,
  Film,
  Globe,
  GraduationCap,
  Headphones,
  HelpCircle,
  Home,
  Image as ImageIcon,
  Landmark,
  Languages,
  LayoutGrid,
  LifeBuoy,
  Lightbulb,
  Loader2,
  LogIn,
  Menu,
  MessageSquare,
  MessageSquarePlus,
  Mic,
  Moon,
  Paperclip,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Send,
  Settings,
  ShieldCheck,
  Sparkles,
  Square,
  Star,
  Sun,
  Timer,
  User as UserIcon,
  Wand2,
  X,
} from 'lucide-react';
import {
  auth,
  createConversationDoc,
  deleteConversationDoc,
  fetchConversationMessages,
  resolveUserPhotoUrl,
  saveMessageDoc,
  signInWithGooglePopup,
  signOutUser,
  subscribeActivePlatformAnnouncements,
  subscribeAllFeedbackEntriesAdmin,
  subscribeAllPlatformAnnouncementsAdmin,
  subscribeAllPlatformRatingsAdmin,
  subscribeAllSupportThreadsAdmin,
  subscribeAllSupportTicketsAdmin,
  subscribeAllUsersAdmin,
  subscribeApprovedPlatformRatings,
  subscribeUserConversations,
  subscribeUserFeedbackEntries,
  subscribeUserPlatformRating,
  subscribeUserSupportThread,
  subscribeUserSupportTickets,
  syncUserProfile,
  syncUserUsageCountsIfNeeded,
  updateConversationDoc,
} from './lib/firebase';
import {
  ADMIN_EMAIL,
  type AnnouncementCtaTarget,
  type AnswerStyle,
  type BaccalaureateSubject,
  type ChatMessageItem,
  type ChatModelId,
  type ConversationSummary,
  type FeedbackEntryItem,
  type GroundingSource,
  type LocalAttachment,
  type PlatformAnnouncementItem,
  type PlatformRatingItem,
  type SupportThreadItem,
  type SupportTicketItem,
  type UserProfileSummary,
  type WorkspaceMode,
} from './types/chat';
import { Sidebar, type SidebarTab } from './components/Sidebar';
import { MessageBubble } from './components/MessageBubble';
import { VoiceControls } from './components/VoiceControls';
import { UserAvatar } from './components/UserAvatar';
import {
  ANNOUNCEMENT_TONE_META,
  PlatformAnnouncementBannerStrip,
} from './components/PlatformBannerStrip';
import type { AdminSectionTab } from './components/WorkspacePages';
import {
  BooksArtwork,
  HeadphonesArtwork,
  PdfDocumentArtwork,
  StopwatchArtwork,
} from './components/FeatureCardArtwork';

const LazyFeaturesFullPage = lazy(() =>
  import('./components/WorkspacePages').then((m) => ({ default: m.FeaturesFullPage }))
);
const LazyFaqFullPage = lazy(() =>
  import('./components/WorkspacePages').then((m) => ({ default: m.FaqFullPage }))
);
const LazySupportFullPage = lazy(() =>
  import('./components/WorkspacePages').then((m) => ({ default: m.SupportFullPage }))
);
const LazyFeedbackAndRatingsPage = lazy(() =>
  import('./components/WorkspacePages').then((m) => ({ default: m.FeedbackAndRatingsPage }))
);
const LazyAdminDashboardPage = lazy(() =>
  import('./components/WorkspacePages').then((m) => ({ default: m.AdminDashboardPage }))
);
const LazyFinancialLiteracyFullPage = lazy(() =>
  import('./components/WorkspacePages').then((m) => ({ default: m.FinancialLiteracyFullPage }))
);
const LazyCreativeStudioPage = lazy(() =>
  import('./components/CreativeStudioPage').then((m) => ({ default: m.CreativeStudioPage }))
);

const HERO_IMAGE_URL = '/src/assets/images/hero_ai_tutor_banner_1797190838475.jpg';

const MSG_IMG_CACHE_KEY = 'moeen_msg_imgs_v1';
const MAX_CACHED_MSG_IMGS = 12;

async function createThumbDataUrl(previewUrl: string): Promise<string> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onerror = () => resolve('');
    img.onload = () => {
      const maxDim = 480;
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
        resolve('');
        return;
      }
      ctx.drawImage(img, 0, 0, width, height);
      resolve(canvas.toDataURL('image/jpeg', 0.68));
    };
    img.src = previewUrl;
  });
}

async function cacheMessageImageThumbs(msgId: string, atts: LocalAttachment[]) {
  const imgs = atts.filter((a) => a.kind === 'image' && a.previewUrl);
  if (imgs.length === 0) return;
  try {
    const compact: LocalAttachment[] = [];
    for (const imgAtt of imgs.slice(0, 3)) {
      const thumbUrl =
        imgAtt.previewUrl!.length <= 95000
          ? imgAtt.previewUrl!
          : await createThumbDataUrl(imgAtt.previewUrl!);
      if (!thumbUrl || thumbUrl.length > 140000) continue;
      compact.push({
        id: imgAtt.id,
        name: imgAtt.name,
        mimeType: 'image/jpeg',
        sizeBytes: imgAtt.sizeBytes,
        data: '',
        previewUrl: thumbUrl,
        kind: 'image',
      });
    }
    if (compact.length === 0) return;
    const raw = localStorage.getItem(MSG_IMG_CACHE_KEY);
    const map: Record<string, LocalAttachment[]> = raw ? JSON.parse(raw) : {};
    map[msgId] = compact;
    const keys = Object.keys(map);
    if (keys.length > MAX_CACHED_MSG_IMGS) {
      for (const oldKey of keys.slice(0, keys.length - MAX_CACHED_MSG_IMGS)) {
        delete map[oldKey];
      }
    }
    localStorage.setItem(MSG_IMG_CACHE_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage quota errors
  }
}

function loadCachedMessageImageThumbs(msgId: string): LocalAttachment[] | undefined {
  try {
    const raw = localStorage.getItem(MSG_IMG_CACHE_KEY);
    if (!raw) return undefined;
    const map = JSON.parse(raw) as Record<string, LocalAttachment[]>;
    return Array.isArray(map[msgId]) && map[msgId].length > 0 ? map[msgId] : undefined;
  } catch {
    return undefined;
  }
}

const SUBJECT_OPTIONS: { id: BaccalaureateSubject; label: string; samplePrompt: string }[] = [
  {
    id: 'general',
    label: 'جميع المواد',
    samplePrompt: 'لخّص لي خطة مراجعة منظمة لاجتياز امتحانات البكالوريا بتفوق.',
  },
  {
    id: 'financial_literacy',
    label: 'الثقافة المالية (2 بكالوريا)',
    samplePrompt: 'رتّب مراحل الحلقة الفاضلة (الدورة الحميدة) في الاقتصاد، وفرّق بين التمويل المباشر وغير المباشر، مع حساب زكاة 200,000 جنيه حال عليها الحول.',
  },
  {
    id: 'math',
    label: 'الرياضيات',
    samplePrompt: 'احسب التكامل المحدد ∫ x · e^(x²) dx من 0 إلى 1 خطوة بخطوة مع التحقق من النتيجة النهائية.',
  },
  {
    id: 'physics',
    label: 'الفيزياء',
    samplePrompt: 'ينزلق جسم كتلته 2 كغ على مستوى مائل بزاوية 30 درجة دون احتكاك. احسب تسارع الجسم ورد فعل السطح (g = 9.8 m/s²).',
  },
  {
    id: 'chemistry',
    label: 'الكيمياء',
    samplePrompt: 'اشرح كيفية حساب pH محلول حمض ضعيف تركيزه 0.1 mol/L وثابت حموضته Ka = 1.8 × 10^-5.',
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
    samplePrompt: 'أعرب الجملة التالية إعراباً تاماً: (إنَّ العلمَ طريقُه واضحٌ)، وحدّد نوع الصورة البيانية في: (ابتسم الأملُ في وجوهنا).',
  },
  {
    id: 'languages',
    label: 'اللغات الأجنبية',
    samplePrompt: 'لخّص أهم قواعد الأزمنة في اللغة الإنجليزية (Present Perfect vs Past Simple) مع أمثلة مترجمة واضحة.',
  },
  {
    id: 'history',
    label: 'التاريخ والجغرافيا',
    samplePrompt: 'رتّب الأحداث التاريخية التالية من الأقدم إلى الأحدث مع ذكر السنة الدقيقة لكل حدث ونتيجته: معاهدة فرساي، أزمة الصواريخ الكوبية، مؤتمر يالطا، مؤتمر باندونغ.',
  },
  {
    id: 'cs',
    label: 'البرمجة',
    samplePrompt: 'اشرح خوارزمية البحث الثنائي (Binary Search) مع كود Python نظيف وتحليل التعقيد الزمني.',
  },
];

const QUICK_START_CARDS: {
  id: string;
  category: 'financial' | 'stem' | 'humanities';
  subject: BaccalaureateSubject;
  badge: string;
  title: string;
  preview: string;
  prompt: string;
  icon: typeof Atom;
  cardCls: string;
  iconBoxCls: string;
  badgeCls: string;
}[] = [
  {
    id: 'qs-financial-literacy',
    category: 'financial',
    subject: 'financial_literacy',
    badge: 'الثقافة المالية · 2 بكالوريا',
    title: 'النقود والدورة الحميدة والزكاة (منهج مصر)',
    preview: 'رتّب الدورة الحميدة للتمويل وفرّق بين التمويل المباشر وغير المباشر واحسب مقادير الزكاة بدقة.',
    prompt:
      'رتّب مراحل الحلقة الفاضلة (الدورة الحميدة) في الاقتصاد، وفرّق بين التمويل المباشر وغير المباشر، ثم احسب الزكاة المستحقة على 200,000 جنيه بلغت النصاب وحال عليها الحول.',
    icon: Coins,
    cardCls:
      'border-teal-200/80 dark:border-teal-900/50 bg-gradient-to-br from-teal-50/75 via-white to-white dark:from-teal-950/25 dark:via-slate-900/80 dark:to-slate-900/80 hover:border-teal-400',
    iconBoxCls: 'bg-teal-100 dark:bg-teal-950/80 text-teal-700 dark:text-teal-300',
    badgeCls: 'text-teal-700 dark:text-teal-300',
  },
  {
    id: 'qs-financial-exam',
    category: 'financial',
    subject: 'financial_literacy',
    badge: 'الثقافة المالية · اختبار تفاعلي',
    title: '5 أسئلة امتحانية (قاعدة 72 والبورصة والزكاة)',
    preview: 'تدرّب على 5 أسئلة اختر من متعدد ومسألة فائدة مركبة وفق المنهج المصري مع نموذج الإجابة.',
    prompt:
      'في مادة الثقافة المالية (الصف الثاني الثانوي — نظام البكالوريا المصرية): أعطني 5 أسئلة امتحانية متنوعة (اختر من متعدد وصح أم خطأ ومسألة حسابية على قاعدة 72 وزكاة الزروع)، وضع نموذج الإجابة والتعليل في نهاية الرد.',
    icon: GraduationCap,
    cardCls:
      'border-emerald-200/80 dark:border-emerald-900/50 bg-gradient-to-br from-emerald-50/75 via-white to-white dark:from-emerald-950/25 dark:via-slate-900/80 dark:to-slate-900/80 hover:border-emerald-400',
    iconBoxCls: 'bg-emerald-100 dark:bg-emerald-950/80 text-emerald-700 dark:text-emerald-300',
    badgeCls: 'text-emerald-700 dark:text-emerald-300',
  },
  {
    id: 'qs-physics',
    category: 'stem',
    subject: 'physics',
    badge: 'الفيزياء',
    title: 'مسألة ميكانيك بالخطوات',
    preview: 'جسم كتلته 2 كغ ينزلق على مستوى مائل بزاوية 30° — احسب التسارع ورد الفعل.',
    prompt:
      'ينزلق جسم كتلته 2 كغ على مستوى مائل بزاوية 30 درجة دون احتكاك. احسب تسارع الجسم ورد فعل السطح (g = 9.8 m/s²).',
    icon: Atom,
    cardCls:
      'border-sky-200/80 dark:border-sky-900/50 bg-gradient-to-br from-sky-50/70 via-white to-white dark:from-sky-950/25 dark:via-slate-900/80 dark:to-slate-900/80 hover:border-sky-400',
    iconBoxCls: 'bg-sky-100 dark:bg-sky-950/80 text-sky-600 dark:text-sky-300',
    badgeCls: 'text-sky-700 dark:text-sky-300',
  },
  {
    id: 'qs-math',
    category: 'stem',
    subject: 'math',
    badge: 'الرياضيات',
    title: 'تحليل دالة أسية والنهايات',
    preview: 'ادرس تغيرات الدالة (x² - 1)eˣ مع حساب النهايات وإعداد جدول التغيرات.',
    prompt:
      'ادرس تغيرات الدالة f(x) = (x² - 1)e^x واحسب نهاياتها عند الأطراف مع جدول التغيرات.',
    icon: Calculator,
    cardCls:
      'border-indigo-200/80 dark:border-indigo-900/50 bg-gradient-to-br from-indigo-50/70 via-white to-white dark:from-indigo-950/25 dark:via-slate-900/80 dark:to-slate-900/80 hover:border-indigo-400',
    iconBoxCls: 'bg-indigo-100 dark:bg-indigo-950/80 text-[#5028E0] dark:text-indigo-300',
    badgeCls: 'text-[#5028E0] dark:text-indigo-300',
  },
  {
    id: 'qs-arabic',
    category: 'humanities',
    subject: 'arabic',
    badge: 'اللغة العربية',
    title: 'إعراب مفصل وبلاغة وعروض',
    preview: 'أعرب الجملة: (العلمُ نورٌ يهدي الطالبَ إلى النجاحِ) بالتشكيل وتحديد البيان.',
    prompt:
      'أعرب الجملة التالية إعراباً تفصيلياً مع التشكيل والبيان: (العلمُ نورٌ يهدي الطالبَ إلى النجاحِ).',
    icon: BookOpen,
    cardCls:
      'border-emerald-200/80 dark:border-emerald-900/50 bg-gradient-to-br from-emerald-50/70 via-white to-white dark:from-emerald-950/25 dark:via-slate-900/80 dark:to-slate-900/80 hover:border-emerald-400',
    iconBoxCls: 'bg-emerald-100 dark:bg-emerald-950/80 text-emerald-700 dark:text-emerald-300',
    badgeCls: 'text-emerald-700 dark:text-emerald-300',
  },
  {
    id: 'qs-history',
    category: 'humanities',
    subject: 'history',
    badge: 'التاريخ',
    title: 'ترتيب الأحداث الزمني بدقة',
    preview: 'رتّب معاهدة فرساي وأزمة كوبا ومؤتمري يالطا وباندونغ مع السنوات والنتائج.',
    prompt:
      'رتّب الأحداث التاريخية التالية من الأقدم إلى الأحدث مع ذكر السنة الدقيقة لكل حدث ونتيجته: معاهدة فرساي، أزمة الصواريخ الكوبية، مؤتمر يالطا، مؤتمر باندونغ.',
    icon: Landmark,
    cardCls:
      'border-amber-200/80 dark:border-amber-900/50 bg-gradient-to-br from-amber-50/70 via-white to-white dark:from-amber-950/25 dark:via-slate-900/80 dark:to-slate-900/80 hover:border-amber-400',
    iconBoxCls: 'bg-amber-100 dark:bg-amber-950/80 text-amber-700 dark:text-amber-300',
    badgeCls: 'text-amber-700 dark:text-amber-300',
  },
  {
    id: 'qs-languages',
    category: 'humanities',
    subject: 'languages',
    badge: 'الإنجليزية',
    title: 'قواعد الأزمنة مع أمثلة مترجمة',
    preview: 'اشرح الفرق بين Present Perfect و Past Simple بأربع جمل عملية مترجمة.',
    prompt:
      'اشرح الفرق بين Present Perfect و Past Simple في الإنجليزية مع 4 أمثلة مترجمة.',
    icon: Languages,
    cardCls:
      'border-violet-200/80 dark:border-violet-900/50 bg-gradient-to-br from-violet-50/70 via-white to-white dark:from-violet-950/25 dark:via-slate-900/80 dark:to-slate-900/80 hover:border-violet-400',
    iconBoxCls: 'bg-violet-100 dark:bg-violet-950/80 text-violet-700 dark:text-violet-300',
    badgeCls: 'text-violet-700 dark:text-violet-300',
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

function inferAttachmentMime(file: File): string {
  if (file.type && file.type !== 'application/octet-stream') return file.type;
  const name = file.name.toLowerCase();
  if (name.endsWith('.pdf')) return 'application/pdf';
  if (name.endsWith('.png')) return 'image/png';
  if (name.endsWith('.jpg') || name.endsWith('.jpeg') || name.endsWith('.jfif')) return 'image/jpeg';
  if (name.endsWith('.webp')) return 'image/webp';
  if (name.endsWith('.gif')) return 'image/gif';
  if (name.endsWith('.bmp')) return 'image/bmp';
  if (name.endsWith('.svg')) return 'image/svg+xml';
  if (name.endsWith('.avif')) return 'image/avif';
  if (name.endsWith('.heic')) return 'image/heic';
  if (name.endsWith('.heif')) return 'image/heif';
  if (name.endsWith('.tif') || name.endsWith('.tiff')) return 'image/tiff';
  if (name.endsWith('.mp4')) return 'video/mp4';
  if (name.endsWith('.webm')) return 'video/webm';
  if (name.endsWith('.mp3')) return 'audio/mpeg';
  if (name.endsWith('.wav')) return 'audio/wav';
  if (name.endsWith('.ogg')) return 'audio/ogg';
  return 'text/plain';
}

function renderSourceToCanvasPayload(
  source: CanvasImageSource,
  naturalWidth: number,
  naturalHeight: number,
  preferPng: boolean
): { base64: string; mimeType: string; sizeBytes: number; previewUrl: string } {
  if (naturalWidth < 4 || naturalHeight < 4) {
    throw new Error('أبعاد الصورة صغيرة جداً أو غير صالحة للقراءة.');
  }

  const maxDim = 1440;
  let width = naturalWidth;
  let height = naturalHeight;
  if (width > maxDim || height > maxDim) {
    if (width > height) {
      height = Math.max(4, Math.round((height * maxDim) / width));
      width = maxDim;
    } else {
      width = Math.max(4, Math.round((width * maxDim) / height));
      height = maxDim;
    }
  }

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('تعذر تجهيز الصورة للمعالجة.');
  }

  // Paint white background first so transparent PNG math/Arabic equations never turn solid black
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, width, height);
  ctx.drawImage(source, 0, 0, width, height);

  let outMime = 'image/jpeg';
  let outUrl = '';
  if (preferPng) {
    const pngUrl = canvas.toDataURL('image/png');
    const pngBase64 = pngUrl.split(',')[1] || '';
    if (pngBase64.length > 0 && pngBase64.length <= 360 * 1024) {
      outMime = 'image/png';
      outUrl = pngUrl;
    }
  }

  if (!outUrl) {
    outMime = 'image/jpeg';
    outUrl = canvas.toDataURL('image/jpeg', 0.86);
    let outBase64 = outUrl.split(',')[1] || '';
    if (outBase64.length > 1.2 * 1024 * 1024) {
      outUrl = canvas.toDataURL('image/jpeg', 0.74);
      outBase64 = outUrl.split(',')[1] || '';
    }
    if (!outBase64) {
      throw new Error('تعذر تحويل الصورة إلى صيغة صالحة.');
    }
  }

  const finalBase64 = outUrl.split(',')[1] || '';
  if (!finalBase64 || finalBase64.length < 32) {
    throw new Error('تعذر استخراج بيانات صالحة من الصورة.');
  }

  return {
    base64: finalBase64,
    mimeType: outMime,
    sizeBytes: Math.round((finalBase64.length * 3) / 4),
    previewUrl: outUrl,
  };
}

async function compressImageIfNeeded(
  file: File
): Promise<{ base64: string; mimeType: string; sizeBytes: number; previewUrl: string }> {
  const preferPng =
    (file.type === 'image/png' || file.name.toLowerCase().endsWith('.png')) &&
    file.size <= 350 * 1024;

  // Try Image() via ObjectURL first (faster & less memory than FileReader)
  try {
    const objectUrl = URL.createObjectURL(file);
    try {
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = () => reject(new Error('IMAGE_DECODE_FAILED'));
        el.src = objectUrl;
      });
      return renderSourceToCanvasPayload(
        img,
        img.naturalWidth || img.width,
        img.naturalHeight || img.height,
        preferPng
      );
    } finally {
      URL.revokeObjectURL(objectUrl);
    }
  } catch {
    // Fallback to createImageBitmap when available (handles some formats/EXIF better)
    if (typeof createImageBitmap === 'function') {
      try {
        const bitmap = await createImageBitmap(file);
        try {
          return renderSourceToCanvasPayload(bitmap, bitmap.width, bitmap.height, preferPng);
        } finally {
          bitmap.close();
        }
      } catch {
        // Fall through to helpful Arabic error
      }
    }
    throw new Error(
      `تعذر قراءة الصورة "${file.name}" أو صيغتها غير مدعومة (مثل HEIC). التقط لقطة شاشة أو حوّلها إلى JPG/PNG.`
    );
  }
}

export default function App() {
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    try {
      return localStorage.getItem('moeen_theme') === 'dark';
    } catch {
      return false;
    }
  });

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<SidebarTab>('home');
  const [openHeaderMenu, setOpenHeaderMenu] = useState<'tools' | 'articles' | 'more' | null>(null);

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
  const [userOwnRating, setUserOwnRating] = useState<PlatformRatingItem | null>(null);
  const [adminRatings, setAdminRatings] = useState<PlatformRatingItem[]>([]);
  const [userFeedbackEntries, setUserFeedbackEntries] = useState<FeedbackEntryItem[]>([]);
  const [adminFeedbackEntries, setAdminFeedbackEntries] = useState<FeedbackEntryItem[]>([]);
  const [activeAnnouncements, setActiveAnnouncements] = useState<PlatformAnnouncementItem[]>([]);
  const [adminAnnouncements, setAdminAnnouncements] = useState<PlatformAnnouncementItem[]>([]);
  const [dismissedBannerKeys, setDismissedBannerKeys] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem('moeen_dismissed_banners_v1');
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed.filter((s) => typeof s === 'string') : [];
    } catch {
      return [];
    }
  });
  const [seenNotificationKeys, setSeenNotificationKeys] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem('moeen_seen_notifs_v1');
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed.filter((s) => typeof s === 'string') : [];
    } catch {
      return [];
    }
  });
  const [showNotificationsMenu, setShowNotificationsMenu] = useState(false);
  const [requestedAdminSection, setRequestedAdminSection] = useState<AdminSectionTab | null>(null);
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
  const [inputText, setInputText] = useState(() => {
    try {
      return localStorage.getItem('moeen_draft_input_v1') || '';
    } catch {
      return '';
    }
  });
  const [quickFilter, setQuickFilter] = useState<'all' | 'financial' | 'stem' | 'humanities'>('all');
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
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

  // Study Focus Timer (Pomodoro 25/5) for Baccalaureate Portal
  const [focusMode, setFocusMode] = useState<'study' | 'break'>('study');
  const [focusSecondsLeft, setFocusSecondsLeft] = useState(25 * 60);
  const [focusRunning, setFocusRunning] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const headerMenusRef = useRef<HTMLDivElement | null>(null);
  const notificationsMenuRef = useRef<HTMLDivElement | null>(null);
  const quickConvsRef = useRef<HTMLDivElement | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  const lastRequestRef = useRef<{ prompt: string; attachments: LocalAttachment[] } | null>(null);
  const syncedUsageRef = useRef<string>('');

  const isAdmin = Boolean(user?.email && user.email.toLowerCase() === ADMIN_EMAIL);
  const isGuestLimitReached =
    !user &&
    (guestMessageCount >= 1 ||
      messages.some(
        (m) =>
          m.role === 'assistant' &&
          !m.isStreaming &&
          m.content.trim().length > 0 &&
          !m.content.startsWith('تعذر إتمام الطلب:') &&
          m.content !== 'تم إيقاف التوليد.'
      ));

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
    const handlePointerDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (openHeaderMenu && headerMenusRef.current && !headerMenusRef.current.contains(target)) {
        setOpenHeaderMenu(null);
      }
      if (
        showNotificationsMenu &&
        notificationsMenuRef.current &&
        !notificationsMenuRef.current.contains(target)
      ) {
        setShowNotificationsMenu(false);
      }
      if (showQuickConvsMenu && quickConvsRef.current && !quickConvsRef.current.contains(target)) {
        setShowQuickConvsMenu(false);
      }
    };
    const handleEscape = (e: globalThis.KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpenHeaderMenu(null);
        setShowNotificationsMenu(false);
        setShowQuickConvsMenu(false);
      }
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [openHeaderMenu, showNotificationsMenu, showQuickConvsMenu]);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 150)}px`;
  }, [inputText]);

  useEffect(() => {
    try {
      if (inputText) {
        localStorage.setItem('moeen_draft_input_v1', inputText.slice(0, 4000));
      } else {
        localStorage.removeItem('moeen_draft_input_v1');
      }
    } catch {
      // Ignore storage error
    }
  }, [inputText]);

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    const keepWarmTimer = window.setInterval(() => {
      if (document.visibilityState === 'visible' && navigator.onLine) {
        void fetch('/api/health', { cache: 'no-store' }).catch(() => {});
      }
    }, 4 * 60 * 1000);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      window.clearInterval(keepWarmTimer);
    };
  }, []);

  useEffect(() => {
    if (!focusRunning) return;
    const id = window.setInterval(() => {
      setFocusSecondsLeft((prev) => {
        if (prev <= 1) {
          setFocusRunning(false);
          try {
            const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
            if (AudioCtx) {
              const ctx = new AudioCtx();
              const osc = ctx.createOscillator();
              const gain = ctx.createGain();
              osc.type = 'sine';
              osc.frequency.setValueAtTime(660, ctx.currentTime);
              osc.frequency.exponentialRampToValueAtTime(880, ctx.currentTime + 0.18);
              gain.gain.setValueAtTime(0.14, ctx.currentTime);
              gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.55);
              osc.connect(gain);
              gain.connect(ctx.destination);
              osc.start();
              osc.stop(ctx.currentTime + 0.56);
              window.setTimeout(() => void ctx.close(), 700);
            }
          } catch {
            // Ignore audio context restriction
          }
          const nextMode = focusMode === 'study' ? 'break' : 'study';
          setFocusMode(nextMode);
          return nextMode === 'study' ? 25 * 60 : 5 * 60;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [focusRunning, focusMode]);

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
        setUserOwnRating(null);
        setUserFeedbackEntries([]);
        setAdminTickets([]);
        setAdminSupportThreads([]);
        setAdminUsers([]);
        setAdminRatings([]);
        setAdminFeedbackEntries([]);
        setAdminAnnouncements([]);
      }
    });
    return unsub;
  }, []);

  useEffect(() => {
    const unsubRatings = subscribeApprovedPlatformRatings(
      (list) => setPlatformRatings(list),
      (err) => console.error(err)
    );
    const unsubAnnouncements = subscribeActivePlatformAnnouncements(
      (list) => setActiveAnnouncements(list),
      (err) => console.error(err)
    );
    return () => {
      unsubRatings();
      unsubAnnouncements();
    };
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
    const unsubUserRating = subscribeUserPlatformRating(
      user.uid,
      (rating) => setUserOwnRating(rating),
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
      unsubUserRating();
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
    const unsubRatings = subscribeAllPlatformRatingsAdmin(
      (list) => setAdminRatings(list),
      (err) => console.error(err)
    );
    const unsubFeedback = subscribeAllFeedbackEntriesAdmin(
      (list) => setAdminFeedbackEntries(list),
      (err) => console.error(err)
    );
    const unsubAdminAnnouncements = subscribeAllPlatformAnnouncementsAdmin(
      (list) => setAdminAnnouncements(list),
      (err) => console.error(err)
    );
    return () => {
      unsubTickets();
      unsubThreads();
      unsubUsers();
      unsubRatings();
      unsubFeedback();
      unsubAdminAnnouncements();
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
    setAttachments((prev) => {
      prev.forEach((item) => {
        if (item.previewUrl?.startsWith('blob:')) {
          URL.revokeObjectURL(item.previewUrl);
        }
      });
      return [];
    });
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
      const hydrated = loaded.map((m) => {
        if (m.role === 'user' && (!m.localAttachments || m.localAttachments.length === 0)) {
          const cachedImgs = loadCachedMessageImageThumbs(m.id);
          if (cachedImgs) {
            return { ...m, localAttachments: cachedImgs };
          }
        }
        return m;
      });
      setMessages(hydrated);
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

      const mime = inferAttachmentMime(file);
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
        } catch (err) {
          setErrorBanner(
            err instanceof Error ? err.message : `تعذر قراءة الصورة "${file.name}".`
          );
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
      if (activeTab !== 'home' && activeTab !== 'files') {
        setActiveTab('home');
        window.setTimeout(() => textareaRef.current?.focus(), 60);
      }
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

    const normalizedAttachments: LocalAttachment[] = currentAttachments
      .map((a) => {
        if (a.data && a.data.trim().length > 0) return a;
        if (a.previewUrl && a.previewUrl.startsWith('data:') && a.previewUrl.includes('base64,')) {
          const extracted = a.previewUrl.split('base64,')[1]?.trim() || '';
          const mimeMatch = a.previewUrl.match(/^data:([^;]+);/i);
          if (extracted) {
            return {
              ...a,
              data: extracted,
              mimeType: mimeMatch?.[1] || a.mimeType,
            };
          }
        }
        return a;
      })
      .filter((a) => Boolean(a.data && a.data.trim().length > 0));

    if (!textToSend && normalizedAttachments.length === 0) {
      setErrorBanner('تعذر إرسال المرفق لعدم توفر بيانات صالحة؛ أعد رفع الصورة أو اكتب سؤالك.');
      return;
    }

    const totalBase64Bytes = normalizedAttachments.reduce((sum, a) => sum + a.data.length, 0);
    if (totalBase64Bytes > 3.8 * 1024 * 1024) {
      setErrorBanner('حجم الملفات المرفقة يتجاوز سعة الإرسال السريع (الحد الأقصى ~2.8 ميجابايت للمرفقات معاً). قلّل حجم الفيديو أو عدد الصور.');
      return;
    }

    currentAttachments = normalizedAttachments;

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

    const historySnapshot = baseMessages.slice(-8).map((m) => ({
      role: m.role,
      text: m.content.slice(0, 3500),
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
      void import('./components/MarkdownRenderer');
      if (currentAttachments.some((a) => a.kind === 'image' && a.previewUrl)) {
        void cacheMessageImageThumbs(userMsg.id, currentAttachments);
      }

      // Run cloud conversation creation & user message persistence concurrently so /api/chat starts immediately
      let cloudPrepError: unknown = null;
      const cloudPrepPromise: Promise<string | null> =
        user && appendUserMessage
          ? (async () => {
              const hadExistingUnsaved = !convId && baseMessages.length > 0;
              const ensuredId = await ensureConversationInCloud(
                (hadExistingUnsaved ? baseMessages[0]?.content : textToSend) ||
                  currentAttachments[0]?.name ||
                  'محادثة جديدة',
                mode,
                activeModelLabel
              );
              if (ensuredId) {
                if (hadExistingUnsaved) {
                  for (const priorMsg of baseMessages) {
                    await saveMessageDoc(ensuredId, user.uid, priorMsg);
                  }
                }
                await saveMessageDoc(ensuredId, user.uid, userMsg);
              }
              return ensuredId;
            })().catch((err) => {
              cloudPrepError = err;
              return convId;
            })
          : Promise.resolve(convId);

      const openChatStream = async (attempt = 0): Promise<Response> => {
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

        const isTransientHttp = res.status === 502 || res.status === 503 || res.status === 504;
        if (isTransientHttp && attempt === 0) {
          await new Promise((r) => setTimeout(r, 450));
          return openChatStream(1);
        }
        return res;
      };

      const res = await openChatStream(0);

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
      let flushTimer: number | null = null;
      let lastFlushMs = 0;

      const flushChunksNow = () => {
        if (flushTimer !== null) {
          window.clearTimeout(flushTimer);
          flushTimer = null;
        }
        lastFlushMs = performance.now();
        setMessages((prev) =>
          prev.map((m) =>
            m.id === assistantMsgId ? { ...m, content: accumulated } : m
          )
        );
      };

      const scheduleChunkFlush = () => {
        const elapsed = performance.now() - lastFlushMs;
        if (elapsed >= 55) {
          flushChunksNow();
          return;
        }
        if (flushTimer !== null) return;
        flushTimer = window.setTimeout(flushChunksNow, 55 - elapsed);
      };

      try {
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
                scheduleChunkFlush();
              } else if (event.type === 'reset') {
                accumulated = '';
                finalSources = [];
                flushChunksNow();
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
      } finally {
        if (flushTimer !== null) {
          window.clearTimeout(flushTimer);
          flushTimer = null;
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

      try {
        convId = await cloudPrepPromise;
        if (cloudPrepError) {
          console.error('Background cloud save warning:', cloudPrepError);
        }
        if (user && convId) {
          await saveMessageDoc(convId, user.uid, finishedAssistant);
          await updateConversationDoc(convId, {
            mode,
            model: usedModel,
            messageCount: baseMessages.length + (appendUserMessage ? 2 : 1),
            lastMessagePreview: finishedAssistant.content.slice(0, 200),
          });
        }
      } catch (cloudSaveErr) {
        console.warn('Non-blocking Firestore save warning:', cloudSaveErr);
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
        const rawMsg = err instanceof Error ? err.message : 'حدث خطأ أثناء الاتصال بالذكاء الاصطناعي.';
        const friendlyMsg =
          !navigator.onLine || rawMsg === 'Failed to fetch' || rawMsg.includes('NetworkError')
            ? 'تعذر الاتصال بالشبكة مؤقتاً. تأكد من اتصالك بالإنترنت ثم اضغط زر إعادة المحاولة.'
            : rawMsg;
        setErrorBanner(friendlyMsg);
        const hasUsefulPartial = accumulated.trim().length >= 80;
        setMessages((prev) =>
          prev.map((m) =>
            m.id === assistantMsgId
              ? {
                  ...m,
                  content: hasUsefulPartial
                    ? `${accumulated}\n\n---\n> ⚠️ *ملاحظة: انقطع الاتصال قبل إتمام الأسطر الأخيرة (${friendlyMsg}). اضغط زر «إعادة المحاولة» بالأسفل لإكمال الإجابة.*`
                    : `تعذر إتمام الطلب: ${friendlyMsg}`,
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

  const handleComposerPaste = (e: ClipboardEvent<HTMLTextAreaElement>) => {
    const items = e.clipboardData?.items;
    if (!items) return;
    const pastedImages: File[] = [];
    for (let i = 0; i < items.length; i += 1) {
      const item = items[i];
      if (item.kind === 'file' && item.type.startsWith('image/')) {
        const f = item.getAsFile();
        if (f) pastedImages.push(f);
      }
    }
    if (pastedImages.length > 0) {
      e.preventDefault();
      void readFilesIntoAttachments(pastedImages);
    }
  };

  const handleExportLessonHtml = () => {
    if (messages.length === 0) return;
    const esc = (s: string) =>
      s
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');

    const title = esc(
      messages.find((m) => m.role === 'user')?.content.slice(0, 80) || 'ملخص الدرس — مُعِين AI'
    );
    const bodyCards = messages
      .filter((m) => m.content.trim().length > 0)
      .map((m) => {
        const isUser = m.role === 'user';
        return `<article style="margin:14px 0;padding:14px 18px;border-radius:14px;border:1px solid ${
          isUser ? '#c7d2fe' : '#e2e8f0'
        };background:${isUser ? '#eef2ff' : '#ffffff'};">
          <div style="font-weight:700;font-size:13px;color:${
            isUser ? '#4338ca' : '#0f172a'
          };margin-bottom:6px;">${isUser ? 'سؤال الطالب' : 'إجابة مُعِين AI'}</div>
          <div style="white-space:pre-wrap;line-height:1.85;font-size:15px;color:#1e293b;">${esc(
            m.content
          )}</div>
        </article>`;
      })
      .join('');

    const html = `<!doctype html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="utf-8" />
  <title>${title}</title>
  <style>
    body{font-family:Tahoma,Arial,sans-serif;background:#f8fafc;color:#0f172a;margin:0;padding:28px;}
    .wrap{max-width:860px;margin:0 auto;background:#fff;padding:26px;border-radius:18px;border:1px solid #e2e8f0;}
    h1{font-size:20px;color:#312e81;margin:0 0 6px;}
    .meta{font-size:12px;color:#64748b;margin-bottom:18px;padding-bottom:12px;border-bottom:1px solid #e2e8f0;}
    footer{margin-top:24px;padding-top:12px;border-top:1px solid #e2e8f0;font-size:12px;color:#475569;text-align:center;}
    @media print{body{background:#fff;padding:0;}.wrap{border:none;}}
  </style>
</head>
<body>
  <div class="wrap">
    <h1>${title}</h1>
    <div class="meta">منصة مُعِين AI التعليمية المجانية · ${new Date().toLocaleDateString('ar-EG')}</div>
    ${bodyCards}
    <footer>تم التصدير من منصة مُعِين AI — تصميم وتطوير :- محمد رمضان الحرباوي</footer>
  </div>
</body>
</html>`;

    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `moeen-lesson-${Date.now()}.html`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const openPickerWithAccept = (acceptFilter: string, targetSubject?: BaccalaureateSubject) => {
    if (targetSubject) {
      setMode('baccalaureate');
      setSubject(targetSubject);
    }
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

  const hasSupportAlert = Boolean(userSupportThread?.unreadByUser);
  const hasAdminAlert = Boolean(
    isAdmin &&
      (adminSupportThreads.some((t) => t.unreadByAdmin) ||
        adminFeedbackEntries.some((f) => f.status === 'new') ||
        adminRatings.some((r) => r.status === 'pending'))
  );

  const visiblePlatformBanners = activeAnnouncements.filter(
    (item) =>
      (item.displayMode === 'banner' || item.displayMode === 'both') &&
      !dismissedBannerKeys.includes(`${item.id}:${item.updatedAtMs}`)
  );

  const platformNotifications = activeAnnouncements.filter(
    (item) => item.displayMode === 'notification' || item.displayMode === 'both'
  );

  const unreadPlatformNotificationsCount = platformNotifications.filter(
    (item) => !seenNotificationKeys.includes(`${item.id}:${item.updatedAtMs}`)
  ).length;

  const totalNotificationBadgeCount =
    unreadPlatformNotificationsCount + (hasSupportAlert ? 1 : 0) + (hasAdminAlert ? 1 : 0);
  const hasNotificationAlert = totalNotificationBadgeCount > 0;

  const markNotificationsSeen = (keys: string[]) => {
    if (keys.length === 0) return;
    setSeenNotificationKeys((prev) => {
      const merged = Array.from(new Set([...prev, ...keys])).slice(-80);
      try {
        localStorage.setItem('moeen_seen_notifs_v1', JSON.stringify(merged));
      } catch {
        // Ignore storage error
      }
      return merged;
    });
  };

  const handleDismissBanner = (banner: PlatformAnnouncementItem) => {
    const key = `${banner.id}:${banner.updatedAtMs}`;
    setDismissedBannerKeys((prev) => {
      const merged = Array.from(new Set([...prev, key])).slice(-60);
      try {
        localStorage.setItem('moeen_dismissed_banners_v1', JSON.stringify(merged));
      } catch {
        // Ignore storage error
      }
      return merged;
    });
  };

  const navigateAnnouncementTarget = (target: Exclude<AnnouncementCtaTarget, 'none'>) => {
    setShowNotificationsMenu(false);
    setOpenHeaderMenu(null);
    setActiveTab(target as SidebarTab);
  };

  const isActiveChat = activeTab === 'home' && messages.length > 0;
  const isDesktopFullHeightTab = activeTab === 'admin';
  const shellHeightClass = isActiveChat
    ? 'h-[100dvh] overflow-hidden'
    : isDesktopFullHeightTab
      ? 'min-h-[100dvh] xl:h-[100dvh] xl:overflow-hidden'
      : 'min-h-[100dvh] overflow-x-clip';

  const navigateFromHeader = (tab: SidebarTab) => {
    if (tab === 'admin') {
      setRequestedAdminSection(null);
    }
    setActiveTab(tab);
    setOpenHeaderMenu(null);
    setShowNotificationsMenu(false);
  };

  return (
    <div
      className={`${shellHeightClass} w-full flex flex-col bg-[#F3F4FA] dark:bg-[#090D1B] text-slate-900 dark:text-slate-100`}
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
        accept="image/*,video/*,audio/*,application/pdf,.txt,.md,.csv,.json,.py,.js,.jsx,.ts,.tsx,.cpp,.c,.h,.java,.sql,.html,.css,.yaml,.yml,.log"
        onChange={handleFileChange}
        className="hidden"
      />

      {isDragging && (
        <div className="fixed inset-0 z-50 bg-indigo-950/35 backdrop-blur-[2px] border-2 border-dashed border-[#5028E0] flex items-center justify-center pointer-events-none">
          <div className="bg-white dark:bg-slate-900 px-6 py-4 rounded-2xl border border-indigo-200 dark:border-indigo-800 text-sm font-semibold text-[#5028E0] dark:text-indigo-300 shadow-lg">
            أفلت الصور أو الفيديوهات أو ملفات PDF أو التسجيلات الصوتية هنا
          </div>
        </div>
      )}

      {/* Cosmic Royal Top Header Bar — Safe & Full Icons on All Viewports */}
      <header className="sticky top-0 z-30 shrink-0 w-full max-w-full bg-gradient-to-l from-[#100938] via-[#1B1254] to-[#241670] text-white border-b border-white/10 shadow-md">
        <div className="max-w-[1600px] w-full min-w-0 mx-auto h-[60px] sm:h-16 px-2.5 sm:px-5 pl-[max(0.625rem,env(safe-area-inset-left))] pr-[max(0.625rem,env(safe-area-inset-right))] flex items-center justify-between gap-1.5 sm:gap-2.5">
          {/* Zone 1: 3-Bar Sidebar Drawer Toggle + Cosmic Brand Mark */}
          <div className="flex items-center gap-1.5 sm:gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen((v) => !v)}
              className="w-9 h-9 sm:w-10 sm:h-10 shrink-0 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-white flex items-center justify-center transition-colors"
              aria-label="قائمة المحادثات والأقسام"
              title="عرض أو إخفاء قائمة المحادثات"
            >
              <Menu className="w-4 h-4 sm:w-5 sm:h-5 shrink-0" />
            </button>

            <button
              type="button"
              onClick={() => {
                setActiveTab('home');
                setOpenHeaderMenu(null);
              }}
              className="flex items-center gap-1.5 sm:gap-2.5 min-w-0"
            >
              <span className="w-8 h-8 sm:w-9 sm:h-9 shrink-0 rounded-xl bg-gradient-to-br from-[#6B46F6] to-[#38BDF8] text-white flex items-center justify-center shadow-[0_0_16px_rgba(91,46,255,0.45)]">
                <Sparkles className="w-4 h-4 sm:w-5 sm:h-5 shrink-0" />
              </span>
              <div className="text-right leading-tight min-w-0">
                <span className="text-sm sm:text-lg font-extrabold tracking-tight text-white block truncate">
                  مُعِين AI
                </span>
                <span className="hidden xl:block text-[10px] text-indigo-200/80 font-medium truncate">
                  مساعدك الذكي المجاني
                </span>
              </div>
            </button>
          </div>

          {/* Zone 2: Cosmic Navigation & Interactive Dropdowns (Desktop & Large Tablets >= 1024px) */}
          <nav
            ref={headerMenusRef}
            className="hidden lg:flex items-center gap-1 xl:gap-2 text-xs xl:text-sm font-semibold min-w-0"
            aria-label="التنقل الرئيسي"
          >
            <button
              type="button"
              onClick={() => {
                setActiveTab('home');
                setMode('baccalaureate');
                setOpenHeaderMenu(null);
              }}
              className={`inline-flex items-center gap-1.5 xl:gap-2 px-3 xl:px-4 py-1.5 xl:py-2 rounded-full transition-all whitespace-nowrap shrink-0 ${
                activeTab === 'home'
                  ? 'bg-gradient-to-l from-[#5B2EFF] to-[#7E52FF] text-white shadow-[0_0_18px_rgba(126,82,255,0.55)] border border-white/20'
                  : 'text-indigo-100/90 hover:bg-white/10 hover:text-white'
              }`}
            >
              <Home className="w-4 h-4" />
              <span>الرئيسية</span>
            </button>

            <button
              type="button"
              onClick={() => navigateFromHeader('support')}
              className={`inline-flex items-center gap-1.5 xl:gap-2 px-2.5 xl:px-3.5 py-1.5 xl:py-2 rounded-full transition-all whitespace-nowrap shrink-0 ${
                activeTab === 'support'
                  ? 'bg-gradient-to-l from-[#5B2EFF] to-[#7E52FF] text-white shadow-[0_0_18px_rgba(126,82,255,0.55)] border border-white/20'
                  : 'text-indigo-100/90 hover:bg-white/10 hover:text-white'
              }`}
            >
              <Headphones className="w-4 h-4 text-sky-300 shrink-0" />
              <span>الدعم الفني</span>
              {hasSupportAlert && <span className="w-2 h-2 rounded-full bg-rose-500" />}
            </button>

            {/* Dropdown 1: الأدوات */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setOpenHeaderMenu((m) => (m === 'tools' ? null : 'tools'))}
                className={`inline-flex items-center gap-1.5 px-2.5 xl:px-3.5 py-1.5 xl:py-2 rounded-full transition-colors whitespace-nowrap shrink-0 ${
                  openHeaderMenu === 'tools' || activeTab === 'studio' || activeTab === 'features' || activeTab === 'files' || activeTab === 'settings'
                    ? 'bg-white/15 text-white'
                    : 'text-indigo-100/90 hover:bg-white/10 hover:text-white'
                }`}
              >
                <LayoutGrid className="w-4 h-4 text-sky-300 shrink-0" />
                <span>الأدوات</span>
                <ChevronDown className={`w-3.5 h-3.5 transition-transform ${openHeaderMenu === 'tools' ? 'rotate-180' : ''}`} />
              </button>

              {openHeaderMenu === 'tools' && (
                <div className="absolute right-0 top-full mt-2 w-60 rounded-2xl bg-white dark:bg-[#141A33] text-slate-800 dark:text-slate-100 border border-indigo-100 dark:border-slate-700 shadow-2xl p-2 z-50 space-y-1">
                  <button
                    type="button"
                    onClick={() => navigateFromHeader('studio')}
                    className="w-full text-right flex items-center gap-2.5 px-3 py-2.5 rounded-xl bg-indigo-50/90 dark:bg-indigo-950/60 hover:bg-indigo-100 dark:hover:bg-indigo-900/60 text-[#5028E0] dark:text-indigo-200 text-xs font-bold"
                  >
                    <Wand2 className="w-4 h-4 text-[#5028E0] dark:text-indigo-300" />
                    <span>توليد الصور والملفات (جديد)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => navigateFromHeader('features')}
                    className="w-full text-right flex items-center gap-2.5 px-3 py-2.5 rounded-xl hover:bg-indigo-50 dark:hover:bg-slate-800 text-xs font-semibold"
                  >
                    <Sparkles className="w-4 h-4 text-[#5028E0] dark:text-indigo-300" />
                    <span>جميع مميزات مُعِين AI</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => navigateFromHeader('docs')}
                    className="w-full text-right flex items-center gap-2.5 px-3 py-2.5 rounded-xl hover:bg-indigo-50 dark:hover:bg-slate-800 text-xs font-semibold"
                  >
                    <GraduationCap className="w-4 h-4 text-[#5028E0] dark:text-indigo-300" />
                    <span>دليل مواد البكالوريا</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => navigateFromHeader('files')}
                    className="w-full text-right flex items-center gap-2.5 px-3 py-2.5 rounded-xl hover:bg-indigo-50 dark:hover:bg-slate-800 text-xs font-semibold"
                  >
                    <FileText className="w-4 h-4 text-[#5028E0] dark:text-indigo-300" />
                    <span>ملفاتي والوسائط</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => navigateFromHeader('settings')}
                    className="w-full text-right flex items-center gap-2.5 px-3 py-2.5 rounded-xl hover:bg-indigo-50 dark:hover:bg-slate-800 text-xs font-semibold"
                  >
                    <Settings className="w-4 h-4 text-[#5028E0] dark:text-indigo-300" />
                    <span>إعدادات الذكاء الاصطناعي</span>
                  </button>
                </div>
              )}
            </div>

            {/* Dropdown 2: المقالات والأسئلة */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setOpenHeaderMenu((m) => (m === 'articles' ? null : 'articles'))}
                className={`inline-flex items-center gap-1.5 px-2.5 xl:px-3.5 py-1.5 xl:py-2 rounded-full transition-colors whitespace-nowrap shrink-0 ${
                  openHeaderMenu === 'articles' ||
                  activeTab === 'faq' ||
                  activeTab === 'docs' ||
                  activeTab === 'financial_literacy'
                    ? 'bg-white/15 text-white'
                    : 'text-indigo-100/90 hover:bg-white/10 hover:text-white'
                }`}
              >
                <BookOpen className="w-4 h-4 text-indigo-300 shrink-0" />
                <span>المقالات والأسئلة</span>
                <ChevronDown className={`w-3.5 h-3.5 transition-transform ${openHeaderMenu === 'articles' ? 'rotate-180' : ''}`} />
              </button>

              {openHeaderMenu === 'articles' && (
                <div className="absolute right-0 top-full mt-2 w-60 rounded-2xl bg-white dark:bg-[#141A33] text-slate-800 dark:text-slate-100 border border-indigo-100 dark:border-slate-700 shadow-2xl p-2 z-50 space-y-1">
                  <button
                    type="button"
                    onClick={() => navigateFromHeader('financial_literacy')}
                    className="w-full text-right flex items-center gap-2.5 px-3 py-2.5 rounded-xl bg-teal-50/80 dark:bg-teal-950/50 hover:bg-teal-100/80 dark:hover:bg-teal-900/50 text-teal-800 dark:text-teal-200 text-xs font-bold"
                  >
                    <Coins className="w-4 h-4 text-teal-600 dark:text-teal-300" />
                    <span>الثقافة المالية (2 بكالوريا)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => navigateFromHeader('faq')}
                    className="w-full text-right flex items-center gap-2.5 px-3 py-2.5 rounded-xl hover:bg-indigo-50 dark:hover:bg-slate-800 text-xs font-semibold"
                  >
                    <HelpCircle className="w-4 h-4 text-[#5028E0] dark:text-indigo-300" />
                    <span>الأسئلة الشائعة</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setSubject('math');
                      navigateFromHeader('home');
                    }}
                    className="w-full text-right flex items-center gap-2.5 px-3 py-2.5 rounded-xl hover:bg-indigo-50 dark:hover:bg-slate-800 text-xs font-semibold"
                  >
                    <Brain className="w-4 h-4 text-[#5028E0] dark:text-indigo-300" />
                    <span>الرياضيات والفيزياء خطوة بخطوة</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setSubject('arabic');
                      navigateFromHeader('home');
                    }}
                    className="w-full text-right flex items-center gap-2.5 px-3 py-2.5 rounded-xl hover:bg-indigo-50 dark:hover:bg-slate-800 text-xs font-semibold"
                  >
                    <BookOpen className="w-4 h-4 text-[#5028E0] dark:text-indigo-300" />
                    <span>العربية (نحو، صرف، بلاغة، عروض)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setSubject('history');
                      navigateFromHeader('home');
                    }}
                    className="w-full text-right flex items-center gap-2.5 px-3 py-2.5 rounded-xl hover:bg-indigo-50 dark:hover:bg-slate-800 text-xs font-semibold"
                  >
                    <GraduationCap className="w-4 h-4 text-[#5028E0] dark:text-indigo-300" />
                    <span>التاريخ وترتيب الأحداث الزمني</span>
                  </button>
                </div>
              )}
            </div>

            {/* Dropdown 3: المزيد (التقييمات، الاقتراحات والشكاوي، الدعم، لوحة الإدارة) */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setOpenHeaderMenu((m) => (m === 'more' ? null : 'more'))}
                className={`inline-flex items-center gap-1.5 px-2.5 xl:px-3.5 py-1.5 xl:py-2 rounded-full transition-colors whitespace-nowrap shrink-0 ${
                  openHeaderMenu === 'more' ||
                  activeTab === 'ratings' ||
                  activeTab === 'feedback' ||
                  activeTab === 'support' ||
                  activeTab === 'admin'
                    ? 'bg-white/15 text-white'
                    : 'text-indigo-100/90 hover:bg-white/10 hover:text-white'
                }`}
              >
                <span>المزيد</span>
                {avgPlatformRating && (
                  <span className="text-[11px] font-bold text-amber-300 tabular-nums">
                    {avgPlatformRating}★
                  </span>
                )}
                <ChevronDown className={`w-3.5 h-3.5 transition-transform ${openHeaderMenu === 'more' ? 'rotate-180' : ''}`} />
              </button>

              {openHeaderMenu === 'more' && (
                <div className="absolute right-0 top-full mt-2 w-64 rounded-2xl bg-white dark:bg-[#141A33] text-slate-800 dark:text-slate-100 border border-indigo-100 dark:border-slate-700 shadow-2xl p-2 z-50 space-y-1">
                  <button
                    type="button"
                    onClick={() => navigateFromHeader('ratings')}
                    className="w-full text-right flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl hover:bg-indigo-50 dark:hover:bg-slate-800 text-xs font-semibold"
                  >
                    <span className="inline-flex items-center gap-2">
                      <Star className="w-4 h-4 text-amber-500" />
                      <span>تقييم المنصة</span>
                    </span>
                    {avgPlatformRating && (
                      <span className="text-[11px] text-amber-600 dark:text-amber-300 tabular-nums font-bold">
                        {avgPlatformRating} ★
                      </span>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => navigateFromHeader('feedback')}
                    className="w-full text-right flex items-center gap-2.5 px-3 py-2.5 rounded-xl hover:bg-indigo-50 dark:hover:bg-slate-800 text-xs font-semibold"
                  >
                    <MessageSquarePlus className="w-4 h-4 text-[#5028E0] dark:text-indigo-300" />
                    <span>الاقتراحات والشكاوي</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => navigateFromHeader('support')}
                    className="w-full text-right flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl hover:bg-indigo-50 dark:hover:bg-slate-800 text-xs font-semibold"
                  >
                    <span className="inline-flex items-center gap-2">
                      <LifeBuoy className="w-4 h-4 text-[#5028E0] dark:text-indigo-300" />
                      <span>الدعم الفني المباشر</span>
                    </span>
                    {hasSupportAlert && <span className="w-2 h-2 rounded-full bg-rose-500" />}
                  </button>
                  {isAdmin && (
                    <button
                      type="button"
                      onClick={() => navigateFromHeader('admin')}
                      className="w-full text-right flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-[#5028E0] dark:text-indigo-300 text-xs font-bold"
                    >
                      <span className="inline-flex items-center gap-2">
                        <ShieldCheck className="w-4 h-4" />
                        <span>لوحة تحكم الإدارة</span>
                      </span>
                      {hasAdminAlert && <span className="w-2 h-2 rounded-full bg-rose-500" />}
                    </button>
                  )}
                </div>
              )}
            </div>
          </nav>

          {/* Zone 3: Notification Center Popover + Dark-Glass Theme & Account Capsule */}
          <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
            <div ref={notificationsMenuRef} className="relative">
              <button
                type="button"
                onClick={() => {
                  setOpenHeaderMenu(null);
                  setShowNotificationsMenu((v) => !v);
                }}
                className="relative w-8 h-8 sm:w-10 sm:h-10 shrink-0 rounded-full bg-white/10 hover:bg-white/20 border border-white/15 text-white flex items-center justify-center transition-colors"
                aria-label={hasNotificationAlert ? `لديك ${totalNotificationBadgeCount} إشعارات جديدة` : 'الإشعارات والتنبيهات'}
                title="الإشعارات وتنبيهات المنصة"
              >
                <Bell className="w-4 h-4 sm:w-[18px] sm:h-[18px] shrink-0" />
                {hasNotificationAlert && (
                  <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-500 text-white text-[10px] font-extrabold leading-[18px] text-center ring-2 ring-[#1B1254] tabular-nums">
                    {totalNotificationBadgeCount > 9 ? '9+' : totalNotificationBadgeCount}
                  </span>
                )}
              </button>

              {showNotificationsMenu && (
                <div className="fixed sm:absolute left-2 right-2 sm:left-0 sm:right-auto top-[64px] sm:top-full sm:mt-2 sm:w-96 rounded-2xl bg-white dark:bg-[#141A33] text-slate-800 dark:text-slate-100 border border-indigo-100 dark:border-slate-700 shadow-2xl p-3 z-50 space-y-2.5">
                  <div className="flex items-center justify-between gap-2 pb-2 border-b border-indigo-100 dark:border-slate-800">
                    <div className="flex items-center gap-1.5 text-xs font-extrabold text-slate-900 dark:text-white">
                      <Bell className="w-4 h-4 text-[#5028E0] dark:text-indigo-300" />
                      <span>الإشعارات وتنبيهات المنصة</span>
                    </div>
                    <div className="flex items-center gap-2 text-[11px]">
                      {platformNotifications.length > 0 && unreadPlatformNotificationsCount > 0 && (
                        <button
                          type="button"
                          onClick={() =>
                            markNotificationsSeen(
                              platformNotifications.map((n) => `${n.id}:${n.updatedAtMs}`)
                            )
                          }
                          className="font-semibold text-[#5028E0] dark:text-indigo-300 hover:underline"
                        >
                          تحديد الكل كمقروء
                        </button>
                      )}
                      {isAdmin && (
                        <button
                          type="button"
                          onClick={() => {
                            setShowNotificationsMenu(false);
                            setRequestedAdminSection('announcements');
                            setActiveTab('admin');
                          }}
                          className="px-2 py-1 rounded-lg bg-indigo-50 dark:bg-indigo-950/70 text-[#5028E0] dark:text-indigo-300 font-bold"
                        >
                          إدارة الإشعارات
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="max-h-80 overflow-y-auto space-y-2">
                    {hasSupportAlert && (
                      <button
                        type="button"
                        onClick={() => {
                          setShowNotificationsMenu(false);
                          setActiveTab('support');
                        }}
                        className="w-full text-right p-2.5 rounded-xl bg-rose-50/90 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/60 hover:brightness-95 transition-all space-y-0.5"
                      >
                        <div className="flex items-center justify-between gap-2 text-xs font-bold text-rose-700 dark:text-rose-300">
                          <span>رد جديد من الدعم الفني</span>
                          <span className="w-2 h-2 rounded-full bg-rose-500" />
                        </div>
                        <p className="text-[11px] text-slate-600 dark:text-slate-300">
                          لديك رسالة غير مقروءة في محادثة الدعم المباشر. اضغط للفتح.
                        </p>
                      </button>
                    )}

                    {hasAdminAlert && (
                      <button
                        type="button"
                        onClick={() => {
                          setShowNotificationsMenu(false);
                          setRequestedAdminSection('chats');
                          setActiveTab('admin');
                        }}
                        className="w-full text-right p-2.5 rounded-xl bg-amber-50/90 dark:bg-amber-950/35 border border-amber-200 dark:border-amber-800/60 hover:brightness-95 transition-all space-y-0.5"
                      >
                        <div className="flex items-center justify-between gap-2 text-xs font-bold text-amber-800 dark:text-amber-300">
                          <span>تنبيهات الإدارة بانتظار المراجعة</span>
                          <span className="w-2 h-2 rounded-full bg-amber-500" />
                        </div>
                        <p className="text-[11px] text-slate-600 dark:text-slate-300">
                          توجد محادثات دعم أو تقييمات أو اقتراحات جديدة في لوحة الإدارة.
                        </p>
                      </button>
                    )}

                    {platformNotifications.length === 0 && !hasSupportAlert && !hasAdminAlert ? (
                      <div className="py-8 text-center text-xs text-slate-500 dark:text-slate-400 space-y-1.5">
                        <Bell className="w-7 h-7 mx-auto text-slate-300 dark:text-slate-600" />
                        <p>لا توجد إشعارات جديدة في الوقت الحالي.</p>
                      </div>
                    ) : (
                      platformNotifications.map((item) => {
                        const key = `${item.id}:${item.updatedAtMs}`;
                        const isUnread = !seenNotificationKeys.includes(key);
                        const meta = ANNOUNCEMENT_TONE_META[item.tone] || ANNOUNCEMENT_TONE_META.cosmic;
                        const timeLabel = new Date(item.updatedAtMs).toLocaleDateString('ar-EG', {
                          month: 'short',
                          day: 'numeric',
                        });
                        return (
                          <div
                            key={item.id}
                            onClick={() => markNotificationsSeen([key])}
                            className={`p-3 rounded-xl border transition-colors cursor-pointer space-y-1.5 ${
                              isUnread
                                ? 'bg-indigo-50/70 dark:bg-indigo-950/35 border-indigo-200 dark:border-indigo-800/70'
                                : 'bg-[#FAFBFD] dark:bg-slate-900/70 border-indigo-100/70 dark:border-slate-800'
                            }`}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="flex items-center gap-1.5 min-w-0">
                                <span className={`w-2 h-2 rounded-full shrink-0 ${meta.dotColorClass}`} />
                                <span className="text-xs font-bold text-slate-900 dark:text-white truncate">
                                  {item.title}
                                </span>
                              </div>
                              <div className="flex items-center gap-1.5 shrink-0 text-[10px] text-slate-400 tabular-nums">
                                <span>{timeLabel}</span>
                                {isUnread && <span className="w-2 h-2 rounded-full bg-[#5028E0]" />}
                              </div>
                            </div>
                            <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">
                              {item.message}
                            </p>
                            {item.ctaTarget !== 'none' && item.ctaLabel.trim() && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  markNotificationsSeen([key]);
                                  navigateAnnouncementTarget(item.ctaTarget as Exclude<AnnouncementCtaTarget, 'none'>);
                                }}
                                className="inline-flex items-center gap-1 text-[11px] font-bold text-[#5028E0] dark:text-indigo-300 hover:underline"
                              >
                                <span>{item.ctaLabel}</span>
                                <ArrowLeft className="w-3 h-3" />
                              </button>
                            )}
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              )}
            </div>

            <div className="flex items-center gap-0.5 sm:gap-1 p-0.5 sm:p-1 rounded-full bg-white/10 border border-white/15 backdrop-blur-xs shrink-0">
              <button
                type="button"
                onClick={() => setDarkMode((v) => !v)}
                className="w-7 h-7 sm:w-8 sm:h-8 shrink-0 rounded-full hover:bg-white/15 text-amber-300 flex items-center justify-center transition-colors"
                aria-label={darkMode ? 'الوضع الفاتح' : 'الوضع الداكن'}
                title={darkMode ? 'الوضع الفاتح' : 'الوضع الداكن'}
              >
                {darkMode ? (
                  <Sun className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
                ) : (
                  <Moon className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-indigo-100 shrink-0" />
                )}
              </button>

              {user ? (
                <button
                  type="button"
                  onClick={() => setActiveTab(isAdmin ? 'admin' : 'settings')}
                  className="inline-flex items-center gap-1.5 sm:gap-2 pl-2.5 sm:pl-3 pr-1 py-0.5 sm:py-1 rounded-full bg-gradient-to-l from-[#5B2EFF] to-[#7E52FF] hover:brightness-110 text-white text-[11px] sm:text-xs font-semibold transition-all whitespace-nowrap shrink-0"
                >
                  <UserAvatar
                    src={resolveUserPhotoUrl(user)}
                    name={user.displayName || user.email || 'حسابي'}
                    alt={user.displayName || 'حسابي'}
                    sizeClass="w-6 h-6"
                    textClass="text-[11px]"
                    fallbackIcon={<UserIcon className="w-3.5 h-3.5 shrink-0" />}
                  />
                  <span className="max-w-[4.5rem] sm:max-w-none truncate">
                    {isAdmin ? 'الإدارة' : 'حسابي'}
                  </span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleSignIn}
                  disabled={isSigningIn}
                  className="inline-flex items-center gap-1 sm:gap-1.5 px-2.5 sm:px-4 py-1 sm:py-1.5 rounded-full bg-gradient-to-l from-[#5B2EFF] to-[#7E52FF] hover:brightness-110 text-white text-[11px] sm:text-xs font-semibold transition-all whitespace-nowrap shrink-0 disabled:opacity-60"
                >
                  <LogIn className="w-3.5 h-3.5 shrink-0" />
                  <span>{isSigningIn ? 'دخول...' : 'حسابي'}</span>
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Mobile & Tablet Single-Row Quick Navigation Bar (< 1024px) */}
        <div className="lg:hidden border-t border-white/10 bg-[#150D42]/95 px-2.5 sm:px-5 pl-[max(0.625rem,env(safe-area-inset-left))] pr-[max(0.625rem,env(safe-area-inset-right))] py-1.5 flex items-center gap-1.5 overflow-x-auto no-scrollbar text-xs">
          {(
            [
              { id: 'home', label: 'الرئيسية' },
              { id: 'studio', label: 'الصور والملفات' },
              { id: 'financial_literacy', label: 'الثقافة المالية' },
              { id: 'features', label: 'المميزات' },
              { id: 'docs', label: 'المواد' },
              { id: 'ratings', label: avgPlatformRating ? `التقييمات (${avgPlatformRating}★)` : 'التقييمات' },
              { id: 'feedback', label: 'الشكاوي' },
              { id: 'faq', label: 'الأسئلة' },
              { id: 'support', label: hasSupportAlert ? 'الدعم ●' : 'الدعم' },
              ...(isAdmin
                ? [{ id: 'admin' as SidebarTab, label: hasAdminAlert ? 'الإدارة ●' : 'الإدارة' }]
                : []),
            ] as { id: SidebarTab; label: string }[]
          ).map((nav) => {
            const active = activeTab === nav.id;
            return (
              <button
                key={nav.id}
                type="button"
                onClick={() => setActiveTab(nav.id)}
                className={`px-3 py-1.5 rounded-full whitespace-nowrap shrink-0 font-semibold transition-colors ${
                  active
                    ? 'bg-gradient-to-l from-[#5B2EFF] to-[#7E52FF] text-white shadow-xs'
                    : 'text-indigo-100/85 hover:bg-white/10'
                }`}
              >
                {nav.label}
              </button>
            );
          })}
        </div>
      </header>

      {/* Main Body */}
      <div className="flex-1 flex min-h-0 max-w-[1600px] w-full mx-auto">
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

        <div className="flex-1 flex min-w-0 min-h-0 p-2 sm:p-3.5 gap-3">
          <main className="flex-1 flex flex-col min-w-0 min-h-0 gap-3">
            {!isOnline && (
              <div
                role="status"
                className="shrink-0 rounded-xl bg-amber-50 dark:bg-amber-950/60 border border-amber-300 dark:border-amber-800 px-4 py-2 text-xs font-semibold text-amber-900 dark:text-amber-200 flex items-center justify-between gap-2"
              >
                <span>انقطع الاتصال بالإنترنت حالياً — ستستأنف المنصة العمل تلقائياً فور عودة الشبكة.</span>
              </div>
            )}
            {activeTab !== 'admin' && visiblePlatformBanners.length > 0 && (
              <PlatformAnnouncementBannerStrip
                banners={visiblePlatformBanners}
                isAdmin={isAdmin}
                onNavigate={navigateAnnouncementTarget}
                onDismiss={handleDismissBanner}
                onOpenAdminStudio={() => {
                  setRequestedAdminSection('announcements');
                  setActiveTab('admin');
                }}
              />
            )}
            {activeTab === 'features' ? (
              <Suspense
                fallback={
                  <div className="flex-1 flex items-center justify-center rounded-2xl bg-white dark:bg-[#11162A] border border-indigo-100 dark:border-slate-800 p-12">
                    <Loader2 className="w-6 h-6 animate-spin text-[#5028E0]" />
                  </div>
                }
              >
                <LazyFeaturesFullPage
                  onGoToChat={(m) => {
                    setMode(m);
                    setActiveTab('home');
                  }}
                  onOpenPicker={openPickerWithAccept}
                  onOpenStudio={() => setActiveTab('studio')}
                />
              </Suspense>
            ) : activeTab === 'financial_literacy' ? (
              <Suspense
                fallback={
                  <div className="flex-1 flex items-center justify-center rounded-2xl bg-white dark:bg-[#11162A] border border-indigo-100 dark:border-slate-800 p-12">
                    <Loader2 className="w-6 h-6 animate-spin text-[#5028E0]" />
                  </div>
                }
              >
                <LazyFinancialLiteracyFullPage
                  onSolveQuestion={(prompt) => {
                    setMode('baccalaureate');
                    setSubject('financial_literacy');
                    setAnswerStyle('solve');
                    setActiveTab('home');
                    void handleSend(prompt);
                  }}
                  onUploadQuestionImage={() => openPickerWithAccept('image/*', 'financial_literacy')}
                  onOpenChatWithSubject={() => {
                    setMode('baccalaureate');
                    setSubject('financial_literacy');
                    setActiveTab('home');
                    window.setTimeout(() => textareaRef.current?.focus(), 60);
                  }}
                />
              </Suspense>
            ) : activeTab === 'studio' ? (
              <Suspense
                fallback={
                  <div className="flex-1 flex items-center justify-center rounded-2xl bg-white dark:bg-[#11162A] border border-indigo-100 dark:border-slate-800 p-12">
                    <Loader2 className="w-6 h-6 animate-spin text-[#5028E0]" />
                  </div>
                }
              >
                <LazyCreativeStudioPage
                  initialSubject={subject}
                  onAttachAndChat={(attachment, suggestedPrompt) => {
                    setAttachments([attachment]);
                    setSessionFiles((prev) => [attachment, ...prev].slice(0, 12));
                    setInputText(suggestedPrompt);
                    setActiveTab('home');
                    window.setTimeout(() => textareaRef.current?.focus(), 60);
                  }}
                  onSaveToLibrary={(att) =>
                    setSessionFiles((prev) => [att, ...prev.filter((x) => x.id !== att.id)].slice(0, 12))
                  }
                  onOpenChat={() => setActiveTab('home')}
                />
              </Suspense>
            ) : activeTab === 'ratings' || activeTab === 'feedback' ? (
              <Suspense
                fallback={
                  <div className="flex-1 flex items-center justify-center rounded-2xl bg-white dark:bg-[#11162A] border border-indigo-100 dark:border-slate-800 p-12">
                    <Loader2 className="w-6 h-6 animate-spin text-[#5028E0]" />
                  </div>
                }
              >
                <LazyFeedbackAndRatingsPage
                  user={user}
                  isSigningIn={isSigningIn}
                  onSignIn={handleSignIn}
                  ratings={platformRatings}
                  userRating={userOwnRating}
                  entries={userFeedbackEntries}
                />
              </Suspense>
            ) : activeTab === 'faq' ? (
              <Suspense
                fallback={
                  <div className="flex-1 flex items-center justify-center rounded-2xl bg-white dark:bg-[#11162A] border border-indigo-100 dark:border-slate-800 p-12">
                    <Loader2 className="w-6 h-6 animate-spin text-[#5028E0]" />
                  </div>
                }
              >
                <LazyFaqFullPage
                  onGoToSupport={() => setActiveTab('support')}
                  onGoToChat={() => setActiveTab('home')}
                />
              </Suspense>
            ) : activeTab === 'support' ? (
              <Suspense
                fallback={
                  <div className="flex-1 flex items-center justify-center rounded-2xl bg-white dark:bg-[#11162A] border border-indigo-100 dark:border-slate-800 p-12">
                    <Loader2 className="w-6 h-6 animate-spin text-[#5028E0]" />
                  </div>
                }
              >
                <LazySupportFullPage
                  user={user}
                  isSigningIn={isSigningIn}
                  onSignIn={handleSignIn}
                  supportThread={userSupportThread}
                  tickets={userTickets}
                  onOpenAdmin={isAdmin ? () => setActiveTab('admin') : undefined}
                  onGoToFeedback={() => setActiveTab('feedback')}
                />
              </Suspense>
            ) : activeTab === 'admin' ? (
              <Suspense
                fallback={
                  <div className="flex-1 flex items-center justify-center rounded-2xl bg-white dark:bg-[#11162A] border border-indigo-100 dark:border-slate-800 p-12">
                    <Loader2 className="w-6 h-6 animate-spin text-[#5028E0]" />
                  </div>
                }
              >
                <LazyAdminDashboardPage
                  user={user}
                  supportThreads={adminSupportThreads}
                  tickets={adminTickets}
                  users={adminUsers}
                  feedbackEntries={adminFeedbackEntries}
                  platformRatings={adminRatings}
                  announcements={adminAnnouncements}
                  requestedSection={requestedAdminSection}
                />
              </Suspense>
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
                <div className="flex flex-wrap items-center justify-between gap-4 border-b border-indigo-100 dark:border-slate-800 pb-4">
                  <div>
                    <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                      دليل مواد البكالوريا والحل النموذجي
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                      اختر المادة لفتح محادثة متخصصة بالمنهجية الرسمية، أو استخدم مؤقت المذاكرة لتنظيم جلسات التركيز.
                    </p>
                  </div>

                  {/* Compact Pomodoro Study Timer */}
                  <div className="flex flex-wrap items-center gap-2.5 px-3.5 py-2 rounded-2xl bg-[#F4F5FF] dark:bg-slate-900 border border-indigo-200 dark:border-slate-700">
                    <div className="flex items-center gap-1.5 text-xs font-bold text-[#5028E0] dark:text-indigo-300">
                      <Timer className="w-4 h-4" />
                      <span>{focusMode === 'study' ? 'جلسة مذاكرة' : 'استراحة'}</span>
                    </div>
                    <span
                      className="text-base font-extrabold text-slate-900 dark:text-white tabular-nums px-2"
                      dir="ltr"
                    >
                      {String(Math.floor(focusSecondsLeft / 60)).padStart(2, '0')}:
                      {String(focusSecondsLeft % 60).padStart(2, '0')}
                    </span>
                    <button
                      type="button"
                      onClick={() => setFocusRunning((r) => !r)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#5028E0] hover:bg-[#4320C7] text-white text-[11px] font-bold transition-colors"
                    >
                      {focusRunning ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
                      <span>{focusRunning ? 'إيقاف' : 'ابدأ'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setFocusRunning(false);
                        setFocusSecondsLeft(focusMode === 'study' ? 25 * 60 : 5 * 60);
                      }}
                      className="p-1.5 rounded-lg border border-indigo-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-[#5028E0]"
                      title="إعادة ضبط المؤقت"
                      aria-label="إعادة ضبط المؤقت"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const next = focusMode === 'study' ? 'break' : 'study';
                        setFocusRunning(false);
                        setFocusMode(next);
                        setFocusSecondsLeft(next === 'study' ? 25 * 60 : 5 * 60);
                      }}
                      className="px-2 py-1 rounded-lg text-[11px] font-semibold text-slate-600 dark:text-slate-300 hover:bg-indigo-100 dark:hover:bg-slate-800"
                    >
                      {focusMode === 'study' ? 'تبديل للاستراحة (5د)' : 'تبديل للمذاكرة (25د)'}
                    </button>
                  </div>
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
                {/* Cosmic Hero Banner Card matching Mockup */}
                {messages.length === 0 && (
                  <section className="relative shrink-0 rounded-2xl sm:rounded-3xl overflow-hidden bg-gradient-to-l from-[#120A3A] via-[#211564] to-[#1D2D8F] text-white shadow-lg border border-indigo-900/40">
                    <img
                      src={HERO_IMAGE_URL}
                      alt="مساعد الذكاء الاصطناعي"
                      referrerPolicy="no-referrer"
                      decoding="async"
                      fetchPriority="high"
                      onError={(e) => {
                        e.currentTarget.style.display = 'none';
                      }}
                      className="absolute inset-0 w-full h-full object-cover object-left opacity-30 sm:opacity-75 md:opacity-90 pointer-events-none select-none"
                    />
                    <div
                      className="absolute inset-0 bg-gradient-to-l from-[#120A3A]/95 via-[#1F1461]/88 to-[#1B2270]/40 pointer-events-none"
                      aria-hidden="true"
                    />

                    <div className="relative z-10 p-4 sm:p-6 md:pl-[33%] lg:pl-[34%] space-y-3">
                      <div className="space-y-1">
                        <h1 className="text-xl sm:text-2xl lg:text-3xl font-extrabold leading-tight text-balance">
                          مساعدك الذكي <span className="text-sky-300">في كل وقت</span>
                        </h1>
                        <p className="text-xs sm:text-sm text-indigo-100/95 leading-relaxed max-w-xl">
                          اسأل .. احصل على إجابات دقيقة ومجانية 100% .. وحل جميع أسئلتك بسهولة تامة
                        </p>
                      </div>

                      <div className="flex items-center gap-2 bg-white rounded-full p-1 pr-3.5 shadow-xl max-w-xl border border-white/60">
                        <Sparkles className="w-4 h-4 text-[#5B2EFF] shrink-0" />
                        <input
                          type="text"
                          value={heroPrompt}
                          onFocus={() => void import('./components/MarkdownRenderer')}
                          onChange={(e) => setHeroPrompt(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              handleHeroSubmit();
                            }
                          }}
                          placeholder="اكتب سؤالك هنا..."
                          className="flex-1 min-w-0 bg-transparent text-xs sm:text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none py-1.5"
                        />
                        <button
                          type="button"
                          onClick={handleHeroSubmit}
                          className="w-9 h-9 rounded-full bg-gradient-to-l from-[#5028E0] to-[#744BF7] hover:from-[#4320C7] hover:to-[#5B35EB] text-white flex items-center justify-center shrink-0 transition-transform active:scale-95 shadow-md"
                          aria-label="إرسال السؤال"
                        >
                          <Send className="w-4 h-4" />
                        </button>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => openPickerWithAccept('image/*')}
                          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#1C1454]/75 hover:bg-[#5B2EFF]/85 border border-white/25 text-white text-xs font-semibold transition-colors whitespace-nowrap backdrop-blur-xs"
                        >
                          <ImageIcon className="w-3.5 h-3.5 text-sky-300" />
                          <span>حل تمرين من صورة</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setMode('baccalaureate');
                            setSubject('financial_literacy');
                            setActiveTab('financial_literacy');
                          }}
                          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-teal-600/85 hover:bg-teal-500 border border-teal-300/40 text-white text-xs font-bold transition-colors whitespace-nowrap backdrop-blur-xs shadow-sm"
                        >
                          <Coins className="w-3.5 h-3.5 text-amber-200" />
                          <span>الثقافة المالية (2 بكالوريا)</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setActiveTab('studio')}
                          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-indigo-600/85 hover:bg-indigo-500 border border-indigo-300/40 text-white text-xs font-bold transition-colors whitespace-nowrap backdrop-blur-xs shadow-sm"
                        >
                          <Wand2 className="w-3.5 h-3.5 text-sky-200" />
                          <span>توليد صور وملفات</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setAnswerStyle('solve');
                            setInputText('اشرح لي الدرس التالي بأسلوب مبسط مع أمثلة: ');
                            textareaRef.current?.focus();
                          }}
                          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#1C1454]/75 hover:bg-[#5B2EFF]/85 border border-white/25 text-white text-xs font-semibold transition-colors whitespace-nowrap backdrop-blur-xs"
                        >
                          <BookOpen className="w-3.5 h-3.5 text-indigo-300" />
                          <span>شرح أي درس</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setAnswerStyle('simplify');
                            setInputText('لخّص النص التالي في نقاط واضحة ومرتبة:\n');
                            textareaRef.current?.focus();
                          }}
                          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#1C1454]/75 hover:bg-[#5B2EFF]/85 border border-white/25 text-white text-xs font-semibold transition-colors whitespace-nowrap backdrop-blur-xs"
                        >
                          <Lightbulb className="w-3.5 h-3.5 text-amber-300" />
                          <span>تلخيص نص طويل</span>
                        </button>
                      </div>
                    </div>
                  </section>
                )}

                {/* Main Interactive Workspace Card */}
                <section
                  className={`flex-1 flex flex-col bg-white dark:bg-[#11162A] rounded-2xl sm:rounded-3xl border border-indigo-100 dark:border-slate-800 shadow-sm ${
                    isActiveChat ? 'min-h-0 overflow-hidden' : ''
                  }`}
                >
                  {/* Elevated Control Toolbar matching Mockup */}
                  <div className="shrink-0 px-3 sm:px-5 py-3 border-b border-indigo-100/80 dark:border-slate-800 bg-[#FAFBFD] dark:bg-[#0E1325] rounded-t-2xl sm:rounded-t-3xl flex flex-wrap items-center justify-between gap-2.5 text-xs">
                    <div className="flex flex-wrap items-center gap-2">
                      {/* 3-Bar Conversations Quick Switcher inside Chat */}
                      <div ref={quickConvsRef} className="relative">
                        <button
                          type="button"
                          onClick={() => setShowQuickConvsMenu((v) => !v)}
                          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-indigo-200 dark:border-slate-700 hover:border-[#5028E0] text-slate-800 dark:text-slate-100 font-bold transition-colors whitespace-nowrap shadow-2xs"
                          title="التنقل بين المحادثات (3 شرط)"
                          aria-label="التنقل بين المحادثات"
                        >
                          <Menu className="w-4 h-4 text-[#5028E0] dark:text-indigo-300" />
                          <span>المحادثات</span>
                          {user && conversations.length > 0 && (
                            <span className="text-[11px] text-[#5028E0] dark:text-indigo-300 tabular-nums">
                              ({conversations.length})
                            </span>
                          )}
                        </button>

                        {showQuickConvsMenu && (
                          <div className="absolute right-0 top-full mt-2 w-72 max-h-80 overflow-y-auto rounded-2xl bg-white dark:bg-[#141A33] border border-indigo-200 dark:border-slate-700 shadow-2xl z-50 p-2 space-y-1.5">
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

                      <div className="flex max-w-full overflow-x-auto no-scrollbar items-center gap-1 p-1 rounded-xl bg-indigo-50/80 dark:bg-slate-900 border border-indigo-100 dark:border-slate-800">
                        {ANSWER_STYLE_OPTIONS.map((opt) => {
                          const Icon = opt.icon;
                          const active = answerStyle === opt.id;
                          return (
                            <button
                              key={opt.id}
                              type="button"
                              onClick={() => setAnswerStyle(opt.id)}
                              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-semibold transition-all whitespace-nowrap shrink-0 ${
                                active
                                  ? 'bg-gradient-to-l from-[#5028E0] to-[#6B46F6] text-white shadow-xs'
                                  : 'text-slate-600 dark:text-slate-300 hover:text-[#5028E0] dark:hover:text-indigo-300'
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
                            className="appearance-none pl-7 pr-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-indigo-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 font-semibold focus:outline-none focus:ring-2 focus:ring-indigo-500/30 shadow-2xs"
                          >
                            {SUBJECT_OPTIONS.map((item) => (
                              <option key={item.id} value={item.id}>
                                {item.label}
                              </option>
                            ))}
                          </select>
                          <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute left-2 top-1/2 -translate-y-1/2 pointer-events-none" />
                        </div>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {messages.length > 0 && !isSending && (
                        <button
                          type="button"
                          onClick={handleExportLessonHtml}
                          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-indigo-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:border-[#5028E0] hover:text-[#5028E0] transition-colors whitespace-nowrap font-semibold shadow-2xs"
                          title="حفظ وتحميل ملخص المحادثة كملف للطباعة أو المراجعة"
                        >
                          <Download className="w-3.5 h-3.5" />
                          <span>حفظ الدرس</span>
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => setDeepThinking((v) => !v)}
                        className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border transition-colors whitespace-nowrap font-semibold shadow-2xs ${
                          deepThinking
                            ? 'bg-indigo-50 dark:bg-indigo-950/60 border-[#5028E0] text-[#5028E0] dark:text-indigo-300'
                            : 'bg-white dark:bg-slate-900 border-indigo-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-[#5028E0]'
                        }`}
                        title="تفعيل تحقق إضافي للمسائل المعقدة"
                      >
                        <Brain className="w-3.5 h-3.5" />
                        <span>تحقق فائق</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setUseSearch((v) => !v)}
                        className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border transition-colors whitespace-nowrap font-semibold shadow-2xs ${
                          useSearch
                            ? 'bg-indigo-50 dark:bg-indigo-950/60 border-[#5028E0] text-[#5028E0] dark:text-indigo-300'
                            : 'bg-white dark:bg-slate-900 border-indigo-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-[#5028E0]'
                        }`}
                        title="بحث الويب عند الحاجة لمعلومات حديثة"
                      >
                        <Globe className="w-3.5 h-3.5" />
                        <span>بحث الويب</span>
                      </button>
                    </div>
                  </div>

                  {/* Messages or Landing Showcase Area */}
                  <div className={`px-3 sm:px-5 py-3.5 sm:py-4 ${isActiveChat ? 'flex-1 overflow-y-auto' : ''}`}>
                    {loadingMessages ? (
                      <div className="py-16 flex flex-col items-center justify-center gap-2.5 text-slate-500">
                        <Loader2 className="w-6 h-6 animate-spin text-[#5028E0]" />
                        <span className="text-sm">جاري تحميل المحادثة...</span>
                      </div>
                    ) : messages.length === 0 ? (
                      <div className="space-y-4">
                        {/* 4 Pastel Feature Cards matching Mockup */}
                        <div className="space-y-2.5">
                          <div className="flex items-center justify-between px-1 text-xs sm:text-sm">
                            <span className="font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                              <Sparkles className="w-4 h-4 text-[#5028E0] dark:text-indigo-400" />
                              <span>مميزات مُعِين AI المتكاملة</span>
                            </span>
                            <button
                              type="button"
                              onClick={() => setActiveTab('features')}
                              className="text-xs font-bold text-[#5028E0] dark:text-indigo-300 hover:underline inline-flex items-center gap-1"
                            >
                              <span>عرض كل المميزات</span>
                              <ArrowLeft className="w-3.5 h-3.5" />
                            </button>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                            {/* Card 1: Warm Peach / Amber */}
                            <button
                              type="button"
                              onClick={() => {
                                setModel('gemini-3.5-flash-lite');
                                textareaRef.current?.focus();
                              }}
                              className="group text-right p-3.5 rounded-2xl border border-amber-200/80 dark:border-amber-800/40 bg-gradient-to-br from-[#FFF6E8] to-[#FFEAD0] dark:from-amber-950/35 dark:to-slate-900/90 hover:border-amber-400 hover:shadow-md transition-all flex flex-col justify-between gap-2.5"
                            >
                              <div className="flex items-start justify-between gap-2">
                                <div className="space-y-1 min-w-0">
                                  <div className="text-sm font-extrabold text-slate-900 dark:text-white">
                                    إجابة فورية ودقيقة
                                  </div>
                                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                                    احصل على حلول موثوقة في الفيزياء والرياضيات بأقل وقت.
                                  </p>
                                </div>
                                <StopwatchArtwork />
                              </div>

                              <div className="flex items-center justify-between pt-0.5">
                                <span className="text-[11px] font-bold text-amber-700 dark:text-amber-300">
                                  تفعيل الوضع السريع
                                </span>
                                <span className="w-7 h-7 rounded-full bg-white/80 dark:bg-slate-800 text-amber-700 dark:text-amber-300 flex items-center justify-center shadow-2xs group-hover:-translate-x-0.5 transition-transform">
                                  <ArrowLeft className="w-3.5 h-3.5" />
                                </span>
                              </div>
                            </button>

                            {/* Card 2: Soft Lavender */}
                            <button
                              type="button"
                              onClick={() => {
                                setSubject('arabic');
                                textareaRef.current?.focus();
                              }}
                              className="group text-right p-3.5 rounded-2xl border border-violet-200/80 dark:border-violet-800/40 bg-gradient-to-br from-[#F4EEFF] to-[#E6DAFF] dark:from-violet-950/35 dark:to-slate-900/90 hover:border-violet-400 hover:shadow-md transition-all flex flex-col justify-between gap-2.5"
                            >
                              <div className="flex items-start justify-between gap-2">
                                <div className="space-y-1 min-w-0">
                                  <div className="text-sm font-extrabold text-slate-900 dark:text-white">
                                    العربية والإنجليزية والمواد
                                  </div>
                                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                                    دعم شامل للإعراب والبلاغة والقواعد والترجمة بدقة عالية.
                                  </p>
                                </div>
                                <BooksArtwork />
                              </div>

                              <div className="flex items-center justify-between pt-0.5">
                                <span className="text-[11px] font-bold text-violet-700 dark:text-violet-300">
                                  اختر المادة وابدأ
                                </span>
                                <span className="w-7 h-7 rounded-full bg-white/80 dark:bg-slate-800 text-violet-700 dark:text-violet-300 flex items-center justify-center shadow-2xs group-hover:-translate-x-0.5 transition-transform">
                                  <ArrowLeft className="w-3.5 h-3.5" />
                                </span>
                              </div>
                            </button>

                            {/* Card 3: Soft Mint */}
                            <button
                              type="button"
                              onClick={() => textareaRef.current?.focus()}
                              className="group text-right p-3.5 rounded-2xl border border-emerald-200/80 dark:border-emerald-800/40 bg-gradient-to-br from-[#EAFAF3] to-[#D4F5E5] dark:from-emerald-950/35 dark:to-slate-900/90 hover:border-emerald-400 hover:shadow-md transition-all flex flex-col justify-between gap-2.5"
                            >
                              <div className="flex items-start justify-between gap-2">
                                <div className="space-y-1 min-w-0">
                                  <div className="text-sm font-extrabold text-slate-900 dark:text-white">
                                    تسميع صوتي ذكي
                                  </div>
                                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                                    استمع للإجابات بصوت واضح وصحّح حفظك ونطقك فوراً.
                                  </p>
                                </div>
                                <HeadphonesArtwork />
                              </div>

                              <div className="flex items-center justify-between pt-0.5">
                                <span className="text-[11px] font-bold text-emerald-700 dark:text-emerald-300">
                                  جرّب التسميع الصوتي
                                </span>
                                <span className="w-7 h-7 rounded-full bg-white/80 dark:bg-slate-800 text-emerald-700 dark:text-emerald-300 flex items-center justify-center shadow-2xs group-hover:-translate-x-0.5 transition-transform">
                                  <ArrowLeft className="w-3.5 h-3.5" />
                                </span>
                              </div>
                            </button>

                            {/* Card 4: Soft Sky Blue */}
                            <button
                              type="button"
                              onClick={() =>
                                openPickerWithAccept('image/*,video/*,application/pdf,.txt,.md,.csv,.py,.js,.ts')
                              }
                              className="group text-right p-3.5 rounded-2xl border border-sky-200/80 dark:border-sky-800/40 bg-gradient-to-br from-[#EDF5FF] to-[#D8E9FF] dark:from-sky-950/35 dark:to-slate-900/90 hover:border-sky-400 hover:shadow-md transition-all flex flex-col justify-between gap-2.5"
                            >
                              <div className="flex items-start justify-between gap-2">
                                <div className="space-y-1 min-w-0">
                                  <div className="text-sm font-extrabold text-slate-900 dark:text-white">
                                    تحليل الصور وملفات PDF
                                  </div>
                                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                                    افهم أوراق الامتحانات والصور والفيديوهات واستخرج الحلول.
                                  </p>
                                </div>
                                <PdfDocumentArtwork />
                              </div>

                              <div className="flex items-center justify-between pt-0.5">
                                <span className="text-[11px] font-bold text-sky-700 dark:text-sky-300">
                                  ارفع صورة أو ملفاً
                                </span>
                                <span className="w-7 h-7 rounded-full bg-white/80 dark:bg-slate-800 text-sky-700 dark:text-sky-300 flex items-center justify-center shadow-2xs group-hover:-translate-x-0.5 transition-transform">
                                  <ArrowLeft className="w-3.5 h-3.5" />
                                </span>
                              </div>
                            </button>
                          </div>
                        </div>

                        {/* Redesigned Quick Start Cards with Interactive Category Filter */}
                        <div className="space-y-3">
                          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400 px-1">
                            <span className="font-extrabold text-slate-800 dark:text-slate-100 flex items-center gap-1.5">
                              <Lightbulb className="w-4 h-4 text-amber-500" />
                              <span>جرّب سؤالاً فورياً أو تدرّب بالامتحانات</span>
                            </span>

                            <div className="flex flex-wrap items-center gap-2">
                              <div className="flex items-center gap-1 p-1 rounded-xl bg-indigo-50/80 dark:bg-slate-900 border border-indigo-100 dark:border-slate-800">
                                {[
                                  { id: 'all' as const, label: 'الكل' },
                                  { id: 'financial' as const, label: 'الثقافة المالية' },
                                  { id: 'stem' as const, label: 'علمي' },
                                  { id: 'humanities' as const, label: 'أدبي ولغات' },
                                ].map((f) => (
                                  <button
                                    key={f.id}
                                    type="button"
                                    onClick={() => setQuickFilter(f.id)}
                                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors whitespace-nowrap ${
                                      quickFilter === f.id
                                        ? 'bg-white dark:bg-slate-800 text-[#5028E0] dark:text-indigo-300 shadow-2xs'
                                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                                    }`}
                                  >
                                    {f.label}
                                  </button>
                                ))}
                              </div>

                              {!user && (
                                <span className="text-[#5028E0] dark:text-indigo-300 font-semibold whitespace-nowrap">
                                  {isGuestLimitReached
                                    ? 'سجّل الدخول للمتابعة مجاناً'
                                    : 'الرسالة الأولى متاحة بدون تسجيل'}
                                </span>
                              )}
                            </div>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 sm:gap-3">
                            {QUICK_START_CARDS.filter(
                              (card) => quickFilter === 'all' || card.category === quickFilter
                            ).map((card) => {
                              const CardIcon = card.icon;
                              return (
                                <button
                                  key={card.id}
                                  type="button"
                                  onClick={() => {
                                    setSubject(card.subject);
                                    void handleSend(card.prompt);
                                  }}
                                  className={`group text-right p-3.5 rounded-2xl border shadow-2xs hover:shadow-md transition-all flex flex-col justify-between gap-2.5 ${card.cardCls}`}
                                >
                                  <div className="flex items-start gap-2.5">
                                    <span
                                      className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 transition-transform group-hover:scale-105 ${card.iconBoxCls}`}
                                    >
                                      <CardIcon className="w-4 h-4" />
                                    </span>
                                    <div className="min-w-0 space-y-1">
                                      <div className="flex items-center justify-between gap-2">
                                        <span className={`text-[11px] font-bold ${card.badgeCls}`}>
                                          {card.badge}
                                        </span>
                                      </div>
                                      <div className="text-xs sm:text-[13px] font-extrabold text-slate-900 dark:text-white leading-snug">
                                        {card.title}
                                      </div>
                                      <p className="text-[11px] text-slate-600 dark:text-slate-300 line-clamp-2 leading-relaxed">
                                        {card.preview}
                                      </p>
                                    </div>
                                  </div>

                                  <div className="flex items-center justify-between pt-1.5 border-t border-slate-200/60 dark:border-slate-800/70">
                                    <span className={`text-[11px] font-bold ${card.badgeCls}`}>
                                      جرّب السؤال الآن
                                    </span>
                                    <ArrowLeft
                                      className={`w-3.5 h-3.5 transition-transform group-hover:-translate-x-1 ${card.badgeCls}`}
                                    />
                                  </div>
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        {/* Bottom Callout Strip */}
                        <div className="rounded-2xl bg-gradient-to-l from-[#EEF0FF] via-[#F7F8FF] to-[#EEF0FF] dark:from-indigo-950/50 dark:via-slate-900 dark:to-indigo-950/50 border border-indigo-200/80 dark:border-indigo-800/60 px-4 py-2.5 text-center text-xs sm:text-sm font-bold text-[#3E1EC4] dark:text-indigo-200 flex items-center justify-center gap-2">
                          <Lightbulb className="w-4 h-4 text-amber-500 shrink-0" />
                          <span>جرّب سؤالك الآن واستمتع بتجربة تعليمية ذكية ومجانية بالكامل 100%!</span>
                        </div>
                      </div>
                    ) : (
                      <div className="max-w-4xl mx-auto w-full space-y-5">
                        {messages.map((msg, idx) => (
                          <MessageBubble
                            key={msg.id}
                            message={msg}
                            userPhotoUrl={resolveUserPhotoUrl(user)}
                            userName={user?.displayName || user?.email}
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
                  <div className="shrink-0 p-3 sm:px-6 sm:pb-4 border-t border-indigo-100/80 dark:border-slate-800 bg-white dark:bg-[#11162A] rounded-b-2xl sm:rounded-b-3xl space-y-2.5">
                    <div className="max-w-4xl mx-auto w-full space-y-2">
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
                                onClick={() =>
                                  setAttachments((prev) => {
                                    const target = prev.find((a) => a.id === att.id);
                                    if (target?.previewUrl?.startsWith('blob:')) {
                                      URL.revokeObjectURL(target.previewUrl);
                                    }
                                    return prev.filter((a) => a.id !== att.id);
                                  })
                                }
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
                              'image/*,video/*,audio/*,application/pdf,.txt,.md,.csv,.json,.py,.js,.jsx,.ts,.tsx,.cpp,.c,.h,.java,.sql,.html,.css,.yaml,.yml,.log'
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
                          onFocus={() => void import('./components/MarkdownRenderer')}
                          onChange={(e) => setInputText(e.target.value)}
                          onKeyDown={handleKeyDown}
                          onPaste={handleComposerPaste}
                          placeholder={
                            isGuestLimitReached
                              ? 'سجّل الدخول بحساب Google لإرسال رسالة جديدة...'
                              : answerStyle === 'grade'
                                ? 'اكتب إجابتك أو الصق/ارفع صورة حلك لمراجعته وتصحيحه...'
                                : 'اكتب سؤالك هنا، أو الصق صورة (Ctrl+V) أو أرفق ملفاً / فويس...'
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
                  onClick={() => setActiveTab('studio')}
                  className="hover:text-[#5028E0] dark:hover:text-indigo-300 transition-colors font-semibold text-[#5028E0] dark:text-indigo-300"
                >
                  الصور والملفات
                </button>
                <span aria-hidden="true">·</span>
                <button
                  type="button"
                  onClick={() => setActiveTab('financial_literacy')}
                  className="hover:text-[#5028E0] dark:hover:text-indigo-300 transition-colors font-semibold text-teal-700 dark:text-teal-300"
                >
                  الثقافة المالية
                </button>
                <span aria-hidden="true">·</span>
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
