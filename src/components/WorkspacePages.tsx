import { useState } from 'react';
import type { User } from 'firebase/auth';
import {
  Brain,
  CheckCircle2,
  ChevronDown,
  FileText,
  Film,
  GraduationCap,
  HelpCircle,
  Image as ImageIcon,
  Inbox,
  LifeBuoy,
  LogIn,
  MessageSquare,
  Mic,
  PenLine,
  Search,
  Send,
  ShieldCheck,
  Sparkles,
  Trash2,
  User as UserIcon,
  Users,
  Zap,
} from 'lucide-react';
import {
  closeSupportTicketUser,
  deleteSupportTicketAdmin,
  replyToSupportTicketAdmin,
  updateSupportThreadStatusAdmin,
} from '../lib/firebase';
import {
  ADMIN_EMAIL,
  type SupportThreadItem,
  type SupportTicketCategory,
  type SupportTicketItem,
  type SupportTicketStatus,
  type UserProfileSummary,
} from '../types/chat';
import { SupportChatPanel } from './SupportChatPanel';

export function FeaturesFullPage({
  onGoToChat,
  onOpenPicker,
}: {
  onGoToChat: (mode: 'baccalaureate' | 'chat') => void;
  onOpenPicker: (accept: string) => void;
}) {
  const cards = [
    {
      title: 'استجابة فائقة السرعة ودقة مضاعفة',
      desc: 'معالجة ذكية تراجع الخطوات الرياضية والإشارات والوحدات مرتين قبل عرض النتيجة، مع تدفق نصي لحظي بلا انتظار طويل.',
      icon: Zap,
      actionLabel: 'ابدأ سؤالاً الآن',
      onClick: () => onGoToChat('baccalaureate'),
    },
    {
      title: 'قراءة وفهم الصور والخط اليدوي',
      desc: 'ارفع صورة ورقة الامتحان أو دفترك المكتوب بخط اليد ليقوم النظام باستخراج المعطيات وحلها خطوة بخطوة بوضوح تام.',
      icon: ImageIcon,
      actionLabel: 'ارفع صورة الآن',
      onClick: () => onOpenPicker('image/*'),
    },
    {
      title: 'تحليل مقاطع الفيديو التعليمية',
      desc: 'ارفع مقطع فيديو لشرح أو تمرين وسيتابع المساعد ما يُشرح ويُلخص الأفكار ويجيب عن سؤالك بدقة.',
      icon: Film,
      actionLabel: 'ارفع فيديو للشرح',
      onClick: () => onOpenPicker('video/*'),
    },
    {
      title: 'فهم مستندات PDF والأكواد البرمجية',
      desc: 'يدعم ملفات PDF، المستندات النصية، الجداول، وملفات البرمجة بمختلف اللغات لتحليلها أو تلخيصها أو إصلاح أخطائها.',
      icon: FileText,
      actionLabel: 'ارفع ملفاً للتحليل',
      onClick: () => onOpenPicker('application/pdf,.txt,.md,.csv,.json,.py,.js,.ts,.html,.css'),
    },
    {
      title: 'تصحيح إجابات طلاب البكالوريا',
      desc: 'صوّر حلك أو اكتبه ليقارنه المساعد بالحل النموذجي، ويحدد موضع الخطأ الدقيق في القانون أو التعويض أو الوحدة.',
      icon: CheckCircle2,
      actionLabel: 'جرّب المصحح الذكي',
      onClick: () => onGoToChat('baccalaureate'),
    },
    {
      title: 'رسائل صوتية واستماع مباشر للحل',
      desc: 'سجّل سؤالك بصوتك مباشرة أو حوّله لنص بضغطة زر، كما يمكنك الاستماع إلى شرح الإجابة بصوت عربي واضح.',
      icon: Mic,
      actionLabel: 'افتح المحادثة الصوتية',
      onClick: () => onGoToChat('chat'),
    },
    {
      title: 'تغطية شاملة لجميع مواد البكالوريا',
      desc: 'الرياضيات، الفيزياء، الكيمياء، العلوم الطبيعية، الفلسفة، اللغة العربية، اللغات الأجنبية، وعلوم الحاسوب.',
      icon: GraduationCap,
      actionLabel: 'تصفح مواد البكالوريا',
      onClick: () => onGoToChat('baccalaureate'),
    },
    {
      title: 'حفظ سحابي ومجاني 100% بلا حدود',
      desc: 'سجّل الدخول بحساب Google لحفظ جميع محادثاتك والرجوع إليها في أي وقت، مجاناً بالكامل دون اشتراكات.',
      icon: Brain,
      actionLabel: 'ابدأ المحادثة المجانية',
      onClick: () => onGoToChat('chat'),
    },
  ];

  return (
    <div className="flex-1 overflow-y-auto bg-white dark:bg-[#11162A] rounded-2xl border border-indigo-100 dark:border-slate-800 p-5 sm:p-8 space-y-8">
      <div className="rounded-2xl bg-gradient-to-l from-[#3D1CC4] via-[#5430E6] to-[#6D47F5] text-white p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-2 max-w-2xl">
          <div className="inline-flex items-center gap-2 text-xs font-semibold text-indigo-100">
            <Sparkles className="w-4 h-4" />
            <span>قدرات متكاملة ومجانية 100%</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold leading-snug">
            مميزات مُعِين AI للدراسة والحل الدقيق
          </h1>
          <p className="text-xs sm:text-sm text-indigo-100/95 leading-relaxed">
            منصة ذكاء اصطناعي مصممة خصيصاً لسرعة الاستجابة وفهم الأسئلة المصورة والمقروءة والمسموعة بأعلى دقة ممكنة.
          </p>
        </div>

        <button
          type="button"
          onClick={() => onGoToChat('baccalaureate')}
          className="px-5 py-3 rounded-xl bg-white text-[#4722D6] hover:bg-indigo-50 text-xs font-bold transition-colors whitespace-nowrap shrink-0 self-start sm:self-center shadow-sm"
        >
          ابدأ المحادثة الآن
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {cards.map((item) => {
          const Icon = item.icon;
          return (
            <div
              key={item.title}
              className="p-5 rounded-2xl border border-indigo-100 dark:border-slate-800 bg-[#FAFBFD] dark:bg-slate-900/70 flex flex-col justify-between gap-4 hover:border-[#5028E0]/50 transition-colors"
            >
              <div className="space-y-2.5">
                <div className="w-10 h-10 rounded-xl bg-indigo-50 dark:bg-indigo-950/70 text-[#5028E0] dark:text-indigo-300 flex items-center justify-center">
                  <Icon className="w-5 h-5" />
                </div>
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  {item.title}
                </h2>
                <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                  {item.desc}
                </p>
              </div>

              <button
                type="button"
                onClick={item.onClick}
                className="self-start text-xs font-semibold text-[#5028E0] dark:text-indigo-300 hover:underline inline-flex items-center gap-1"
              >
                <PenLine className="w-3.5 h-3.5" />
                <span>{item.actionLabel}</span>
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}

const FULL_FAQ_LIST = [
  {
    q: 'هل المنصة مجانية بالكامل أم توجد باقات مدفوعة؟',
    a: 'المنصة مجانية بالكامل 100% لجميع الطلاب والمستخدمين. لا توجد نسخة احترافية مدفوعة ولا حدود شهرية لعدد الأسئلة أو الملفات.',
  },
  {
    q: 'كيف أضمن أعلى دقة ممكنة عند رفع صورة تمرين أو ورقة امتحان؟',
    a: 'احرص على تصوير الورقة بإضاءة جيدة وزاوية واضحة، ثم اختر المادة الصحيحة من شريط البكالوريا. يقوم المساعد بقراءة المعطيات والتحقق من العمليات والإشارات والوحدات مرتين قبل كتابة النتيجة النهائية.',
  },
  {
    q: 'ماذا أفعل إذا لم يعجبني أسلوب الإجابة أو أردت صياغة أفضل؟',
    a: 'اضغط على الدائرة الخاصة بـ "إعادة المحاولة" الموجودة أعلى كل إجابة أو أسفلها، وسيعيد المساعد توليد إجابة جديدة فوراً، كما يمكنك استخدام أزرار (تبسيط · تمرين مشابه · تلخيص).',
  },
  {
    q: 'ما أنواع الملفات والوسائط التي يفهمها المساعد؟',
    a: 'يفهم المساعد الصور (JPG, PNG, WebP)، مقاطع الفيديو التعليمية، ملفات PDF، المستندات النصية والأكواد البرمجية، بالإضافة إلى التسجيلات الصوتية المباشرة.',
  },
  {
    q: 'كيف يعمل وضع "تصحيح إجابتي"؟',
    a: 'اختر "تصحيح إجابتي" من شريط الأساليب ثم اكتب محاولتك أو ارفع صورة حلك. سيقارن المساعد حلك بالمنهجية الصحيحة، ويوضح نقاط الصواب وموضع أي خطأ مع الدرجة التقديرية والحل النموذجي.',
  },
  {
    q: 'كيف يتم حفظ محادثاتي السابقة؟',
    a: 'بمجرد تسجيل الدخول بحساب Google عبر زر "حسابي"، تُحفظ جميع محادثاتك تلقائياً وبشكل خاص وآمن لتتمكن من البحث فيها وإعادة فتحها في أي وقت.',
  },
  {
    q: 'كيف أتواصل مع الإدارة أو أبلغ عن مشكلة؟',
    a: 'يمكنك الانتقال إلى صفحة "الدعم" من الشريط العلوي أو القائمة الجانبية وإرسال رسالتك مباشرة، وسيظهر لك رد الإدارة في نفس الصفحة فور معالجته.',
  },
];

export function FaqFullPage({
  onGoToSupport,
  onGoToChat,
}: {
  onGoToSupport: () => void;
  onGoToChat: () => void;
}) {
  const [openIndex, setOpenIndex] = useState<number>(0);

  return (
    <div className="flex-1 overflow-y-auto bg-white dark:bg-[#11162A] rounded-2xl border border-indigo-100 dark:border-slate-800 p-5 sm:p-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-indigo-100 dark:border-slate-800 pb-5">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#5028E0] dark:text-indigo-300">
            <HelpCircle className="w-4 h-4" />
            <span>مركز المساعدة والإجابات</span>
          </div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
            الأسئلة الشائعة
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400">
            إجابات واضحة حول استخدام مُعِين AI، رفع الصور والفيديوهات، والدعم الفني.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onGoToSupport}
            className="px-4 py-2 rounded-xl border border-indigo-200 dark:border-slate-700 hover:border-[#5028E0] text-xs font-semibold text-[#5028E0] dark:text-indigo-300 transition-colors"
          >
            التواصل مع الدعم
          </button>
          <button
            type="button"
            onClick={onGoToChat}
            className="px-4 py-2 rounded-xl bg-[#5028E0] hover:bg-[#4320C7] text-white text-xs font-semibold transition-colors"
          >
            العودة للدردشة
          </button>
        </div>
      </div>

      <div className="space-y-3 max-w-4xl">
        {FULL_FAQ_LIST.map((item, idx) => {
          const isOpen = openIndex === idx;
          return (
            <div
              key={item.q}
              className={`rounded-2xl border transition-colors ${
                isOpen
                  ? 'border-[#5028E0]/60 bg-[#F7F8FE] dark:bg-indigo-950/30'
                  : 'border-indigo-100 dark:border-slate-800 bg-white dark:bg-slate-900/50'
              }`}
            >
              <button
                type="button"
                onClick={() => setOpenIndex(isOpen ? -1 : idx)}
                className="w-full px-5 py-4 flex items-center justify-between gap-4 text-right"
              >
                <span className="text-sm font-bold text-slate-900 dark:text-white">
                  {item.q}
                </span>
                <ChevronDown
                  className={`w-4 h-4 text-[#5028E0] dark:text-indigo-300 shrink-0 transition-transform ${
                    isOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>
              {isOpen && (
                <div className="px-5 pb-4 text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                  {item.a}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

const CATEGORY_LABELS: Record<SupportTicketCategory, string> = {
  question: 'استفسار عام',
  bug: 'مشكلة تقنية',
  suggestion: 'اقتراح تطوير',
  account: 'الحساب والمحادثات',
};

const STATUS_LABELS: Record<SupportTicketStatus, { label: string; cls: string }> = {
  open: {
    label: 'قيد المراجعة',
    cls: 'text-amber-700 dark:text-amber-300',
  },
  replied: {
    label: 'تم الرد من الإدارة',
    cls: 'text-emerald-700 dark:text-emerald-300',
  },
  closed: {
    label: 'مغلقة',
    cls: 'text-slate-500 dark:text-slate-400',
  },
};

export function SupportFullPage({
  user,
  isSigningIn,
  onSignIn,
  supportThread,
  tickets,
  onOpenAdmin,
}: {
  user: User | null;
  isSigningIn: boolean;
  onSignIn: () => void;
  supportThread: SupportThreadItem | null;
  tickets: SupportTicketItem[];
  onOpenAdmin?: () => void;
}) {
  const [showLegacyTickets, setShowLegacyTickets] = useState(false);
  const isAdmin = Boolean(user?.email && user.email.toLowerCase() === ADMIN_EMAIL);

  return (
    <div className="flex-1 flex flex-col min-h-0 bg-white dark:bg-[#11162A] rounded-2xl border border-indigo-100 dark:border-slate-800 p-4 sm:p-6 gap-4 overflow-hidden">
      <div className="shrink-0 flex flex-wrap items-center justify-between gap-3 border-b border-indigo-100 dark:border-slate-800 pb-4">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#5028E0] dark:text-indigo-300">
            <LifeBuoy className="w-4 h-4" />
            <span>محادثة الدعم الفني المباشرة</span>
          </div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white">
            الدعم والتواصل المباشر
          </h1>
          <p className="text-xs text-slate-600 dark:text-slate-400">
            تحدث مباشرة مع الإدارة وأرسل الصور والملفات والتسجيلات الصوتية، وسيصلك الرد فورياً في نفس المحادثة.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {tickets.length > 0 && (
            <button
              type="button"
              onClick={() => setShowLegacyTickets((v) => !v)}
              className="px-3.5 py-2 rounded-xl border border-indigo-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-[#5028E0]"
            >
              {showLegacyTickets ? 'إخفاء الرسائل السابقة' : `الرسائل المؤرشفة (${tickets.length})`}
            </button>
          )}
          {isAdmin && onOpenAdmin && (
            <button
              type="button"
              onClick={onOpenAdmin}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-gradient-to-l from-[#5028E0] to-[#6B46F6] text-white text-xs font-bold shadow-xs"
            >
              <ShieldCheck className="w-4 h-4" />
              <span>لوحة تحكم الإدارة</span>
            </button>
          )}
        </div>
      </div>

      {!user ? (
        <div className="flex-1 flex items-center justify-center p-4">
          <div className="p-8 rounded-2xl border border-indigo-100 dark:border-slate-800 bg-[#F8F9FE] dark:bg-slate-900/70 text-center space-y-4 max-w-md w-full">
            <LifeBuoy className="w-10 h-10 text-[#5028E0] dark:text-indigo-400 mx-auto" />
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              سجّل الدخول لبدء محادثة الدعم المباشرة
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              تتيح لك المحادثة المباشرة إرسال استفساراتك مع الصور والملفات والفويس ومتابعة ردود الإدارة لحظياً.
            </p>
            <button
              type="button"
              onClick={onSignIn}
              disabled={isSigningIn}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#5028E0] hover:bg-[#4320C7] text-white text-xs font-semibold transition-colors disabled:opacity-60"
            >
              <LogIn className="w-4 h-4" />
              <span>{isSigningIn ? 'جاري تسجيل الدخول...' : 'تسجيل الدخول بحساب Google'}</span>
            </button>
          </div>
        </div>
      ) : (
        <div className="flex-1 flex flex-col min-h-0 gap-4">
          <div className="flex-1 min-h-0">
            <SupportChatPanel
              threadId={user.uid}
              currentUser={user}
              viewerRole="user"
              headerTitle="الدعم الفني المباشر · مُعِين AI"
              headerSubtitle="بإشراف المطور محمد رمضان الحرباوي — يدعم النص والصور والملفات والفويس"
              hasUnreadForViewer={Boolean(supportThread?.unreadByUser)}
              emptyStateText="مرحباً بك في محادثة الدعم المباشرة! اكتب استفسارك أو أرفق صورة أو ملفاً أو رسالة صوتية وسيرد عليك الدعم في أقرب وقت."
            />
          </div>

          {showLegacyTickets && tickets.length > 0 && (
            <div className="shrink-0 max-h-56 overflow-y-auto space-y-2 pt-2 border-t border-indigo-100 dark:border-slate-800">
              {tickets.map((t) => {
                const st = STATUS_LABELS[t.status] || STATUS_LABELS.open;
                return (
                  <div
                    key={t.id}
                    className="p-3.5 rounded-xl border border-indigo-100 dark:border-slate-800 bg-[#FAFBFD] dark:bg-slate-900/60 space-y-1.5 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-slate-900 dark:text-white">{t.subject}</span>
                      <span className={`font-semibold ${st.cls}`}>{st.label}</span>
                    </div>
                    <p className="text-slate-600 dark:text-slate-300">{t.message}</p>
                    {t.adminReply && (
                      <div className="p-2.5 rounded-lg bg-[#EEF0FF] dark:bg-indigo-950/60 text-slate-800 dark:text-slate-100">
                        <strong className="text-[#5028E0] dark:text-indigo-300">رد الإدارة: </strong>
                        {t.adminReply}
                      </div>
                    )}
                    {!t.adminReply && t.status === 'open' && (
                      <button
                        type="button"
                        onClick={() => void closeSupportTicketUser(t.id)}
                        className="text-[11px] text-slate-500 hover:text-rose-600"
                      >
                        إغلاق التذكرة
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

const ADMIN_MODEL_LABELS: Record<string, string> = {
  'gemini-3.5-flash-lite': 'الوضع الفوري السريع',
  'gemini-4-hydrogen': 'التحقق المتقدم السريع',
  'gemini-4-neon': 'النموذج المتفوق (Neon)',
  'gemini-4-carbon': 'التفكير العميق (Carbon)',
};

export function AdminDashboardPage({
  user,
  supportThreads,
  tickets,
  users,
}: {
  user: User | null;
  supportThreads: SupportThreadItem[];
  tickets: SupportTicketItem[];
  users: UserProfileSummary[];
}) {
  const [adminSection, setAdminSection] = useState<'chats' | 'users' | 'legacy'>('chats');
  const [selectedThreadId, setSelectedThreadId] = useState<string | null>(null);
  const [userSearch, setUserSearch] = useState('');
  const [filterStatus, setFilterStatus] = useState<'all' | SupportTicketStatus>('all');
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [savingId, setSavingId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const isAdmin = Boolean(user?.email && user.email.toLowerCase() === ADMIN_EMAIL);

  if (!isAdmin) {
    return (
      <div className="flex-1 flex items-center justify-center bg-white dark:bg-[#11162A] rounded-2xl border border-indigo-100 dark:border-slate-800 p-8 text-center">
        <div className="space-y-2 max-w-md">
          <ShieldCheck className="w-10 h-10 text-rose-500 mx-auto" />
          <h2 className="text-base font-bold text-slate-900 dark:text-white">
            صلاحية مقصورة على حساب المدير فقط
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            هذه اللوحة مخصصة لحساب الإدارة المعتمد لإدارة المستخدمين والرد على محادثات الدعم الفني.
          </p>
        </div>
      </div>
    );
  }

  const activeThread =
    supportThreads.find((t) => t.id === selectedThreadId) || supportThreads[0] || null;
  const unreadThreadsCount = supportThreads.filter((t) => t.unreadByAdmin).length;

  const filteredTickets =
    filterStatus === 'all' ? tickets : tickets.filter((t) => t.status === filterStatus);

  const filteredUsers = users.filter((u) => {
    const q = userSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      u.displayName.toLowerCase().includes(q) ||
      u.email.toLowerCase().includes(q)
    );
  });

  const handleSendReply = async (ticket: SupportTicketItem, nextStatus: SupportTicketStatus = 'replied') => {
    const draft = (replyDrafts[ticket.id] ?? ticket.adminReply).trim();
    if (!draft) {
      setNotice('يرجى كتابة نص الرد أولاً.');
      return;
    }
    setSavingId(ticket.id);
    setNotice(null);
    try {
      await replyToSupportTicketAdmin(ticket.id, user!.email || ADMIN_EMAIL, draft, nextStatus);
      setNotice(`تم حفظ وإرسال الرد على "${ticket.subject}".`);
    } catch {
      setNotice('حدث خطأ أثناء إرسال الرد.');
    } finally {
      setSavingId(null);
    }
  };

  return (
    <div className="flex-1 flex flex-col min-h-0 bg-white dark:bg-[#11162A] rounded-2xl border border-indigo-100 dark:border-slate-800 p-4 sm:p-6 gap-4 overflow-hidden">
      <div className="shrink-0 flex flex-wrap items-center justify-between gap-3 border-b border-indigo-100 dark:border-slate-800 pb-4">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#5028E0] dark:text-indigo-300">
            <ShieldCheck className="w-4 h-4" />
            <span>لوحة تحكم الإدارة الحصرية · {user?.email}</span>
          </div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white">
            {adminSection === 'chats'
              ? 'محادثات الدعم المباشرة'
              : adminSection === 'users'
                ? 'المستخدمون المسجلون في المنصة'
                : 'سجل التذاكر المؤرشفة'}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-4 text-xs tabular-nums">
          <span>
            المستخدمون: <strong className="text-[#5028E0] dark:text-indigo-300">{users.length}</strong>
          </span>
          <span aria-hidden="true">·</span>
          <span>
            المحادثات: <strong className="text-slate-900 dark:text-white">{supportThreads.length}</strong>
          </span>
          {unreadThreadsCount > 0 && (
            <>
              <span aria-hidden="true">·</span>
              <span>
                رسائل غير مقروءة: <strong className="text-rose-600 dark:text-rose-400">{unreadThreadsCount}</strong>
              </span>
            </>
          )}
        </div>
      </div>

      {/* Main Section Switcher */}
      <div className="shrink-0 flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex flex-wrap items-center gap-1 p-1 rounded-xl bg-indigo-50/80 dark:bg-slate-900 border border-indigo-100 dark:border-slate-800 text-xs">
          <button
            type="button"
            onClick={() => setAdminSection('chats')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg font-semibold transition-colors whitespace-nowrap ${
              adminSection === 'chats'
                ? 'bg-[#5028E0] text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-300 hover:text-[#5028E0]'
            }`}
          >
            <MessageSquare className="w-3.5 h-3.5" />
            <span>محادثات الدعم ({supportThreads.length})</span>
            {unreadThreadsCount > 0 && (
              <span className="px-1.5 py-0.2 rounded-full bg-rose-500 text-white text-[10px]">
                {unreadThreadsCount}
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={() => setAdminSection('users')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg font-semibold transition-colors whitespace-nowrap ${
              adminSection === 'users'
                ? 'bg-[#5028E0] text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-300 hover:text-[#5028E0]'
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            <span>المستخدمون المسجلون ({users.length})</span>
          </button>
          {tickets.length > 0 && (
            <button
              type="button"
              onClick={() => setAdminSection('legacy')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg font-semibold transition-colors whitespace-nowrap ${
                adminSection === 'legacy'
                  ? 'bg-[#5028E0] text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:text-[#5028E0]'
              }`}
            >
              <Inbox className="w-3.5 h-3.5" />
              <span>التذاكر السابقة ({tickets.length})</span>
            </button>
          )}
        </div>

        {notice && <span className="text-xs font-medium text-[#5028E0] dark:text-indigo-300">{notice}</span>}
      </div>

      {adminSection === 'chats' ? (
        <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* Threads Inbox List */}
          <div className="lg:col-span-4 flex flex-col min-h-[200px] max-h-64 lg:max-h-none overflow-y-auto rounded-2xl border border-indigo-100 dark:border-slate-800 bg-[#FAFBFD] dark:bg-slate-900/60 p-2.5 space-y-1.5">
            {supportThreads.length === 0 ? (
              <div className="py-12 text-center space-y-2">
                <MessageSquare className="w-8 h-8 text-slate-400 mx-auto" />
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  لا توجد محادثات دعم من المستخدمين بعد
                </p>
              </div>
            ) : (
              supportThreads.map((thread) => {
                const isSelected = activeThread?.id === thread.id;
                const timeStr = new Date(thread.updatedAtMs).toLocaleTimeString('ar-EG', {
                  hour: '2-digit',
                  minute: '2-digit',
                });
                return (
                  <button
                    key={thread.id}
                    type="button"
                    onClick={() => setSelectedThreadId(thread.id)}
                    className={`w-full text-right p-3 rounded-xl border transition-all flex items-start gap-2.5 ${
                      isSelected
                        ? 'bg-white dark:bg-slate-800 border-[#5028E0] shadow-2xs'
                        : 'bg-transparent border-transparent hover:bg-white/80 dark:hover:bg-slate-800/50'
                    }`}
                  >
                    {thread.userPhotoURL ? (
                      <img
                        src={thread.userPhotoURL}
                        alt={thread.userName}
                        referrerPolicy="no-referrer"
                        className="w-9 h-9 rounded-full object-cover shrink-0"
                      />
                    ) : (
                      <div className="w-9 h-9 rounded-full bg-indigo-100 dark:bg-indigo-950 text-[#5028E0] dark:text-indigo-300 flex items-center justify-center shrink-0">
                        <UserIcon className="w-4 h-4" />
                      </div>
                    )}

                    <div className="flex-1 min-w-0 space-y-0.5">
                      <div className="flex items-center justify-between gap-1.5">
                        <span className="text-xs font-bold text-slate-900 dark:text-white truncate">
                          {thread.userName}
                        </span>
                        <div className="flex items-center gap-1.5 shrink-0">
                          {thread.unreadByAdmin && (
                            <span className="w-2 h-2 rounded-full bg-rose-500" title="رسالة جديدة" />
                          )}
                          <span className="text-[10px] text-slate-400 tabular-nums">{timeStr}</span>
                        </div>
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate" dir="ltr">
                        {thread.userEmail}
                      </div>
                      <div className="text-[11px] text-slate-600 dark:text-slate-300 truncate">
                        {thread.lastMessagePreview || 'بدء محادثة جديدة'}
                      </div>
                    </div>
                  </button>
                );
              })
            )}
          </div>

          {/* Active Live Chat Window */}
          <div className="lg:col-span-8 flex flex-col min-h-0 gap-2">
            {activeThread && user ? (
              <>
                <div className="shrink-0 flex flex-wrap items-center justify-between gap-2 px-1">
                  <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                    حساب المستخدم: <strong className="text-slate-800 dark:text-slate-200">{activeThread.userEmail}</strong>
                  </div>
                  <div className="flex items-center gap-1.5 text-[11px]">
                    {(['open', 'replied', 'closed'] as const).map((st) => (
                      <button
                        key={st}
                        type="button"
                        onClick={() => void updateSupportThreadStatusAdmin(activeThread.id, st)}
                        className={`px-2.5 py-1 rounded-lg border transition-colors ${
                          activeThread.status === st
                            ? 'bg-[#5028E0] border-[#5028E0] text-white font-semibold'
                            : 'border-indigo-100 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-[#5028E0]'
                        }`}
                      >
                        {st === 'open' ? 'مفتوحة' : st === 'replied' ? 'تم الرد' : 'مغلقة'}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex-1 min-h-0">
                  <SupportChatPanel
                    threadId={activeThread.id}
                    currentUser={user}
                    viewerRole="admin"
                    headerTitle={activeThread.userName}
                    headerSubtitle={`${activeThread.userEmail} · محادثة مباشرة`}
                    hasUnreadForViewer={activeThread.unreadByAdmin}
                    emptyStateText="لا توجد رسائل في هذه المحادثة بعد."
                  />
                </div>
              </>
            ) : (
              <div className="flex-1 flex items-center justify-center rounded-2xl border border-dashed border-indigo-200 dark:border-slate-700 p-8 text-center">
                <div className="space-y-2">
                  <MessageSquare className="w-9 h-9 text-slate-400 mx-auto" />
                  <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
                    اختر محادثة من القائمة للرد عليها مباشرة بالنص أو الصور أو الملفات أو الفويس
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>
      ) : adminSection === 'users' ? (
        <div className="flex-1 overflow-y-auto space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="relative flex-1 min-w-[220px] max-w-md">
              <Search className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={userSearch}
                onChange={(e) => setUserSearch(e.target.value)}
                placeholder="ابحث باسم المستخدم أو البريد الإلكتروني..."
                className="w-full pr-9 pl-3 py-2 text-xs rounded-xl bg-[#FAFBFD] dark:bg-slate-900 border border-indigo-100 dark:border-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
              />
            </div>

            <div className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              المعروض: <strong className="text-slate-800 dark:text-slate-200">{filteredUsers.length}</strong> من أصل {users.length}
            </div>
          </div>

          {filteredUsers.length === 0 ? (
            <div className="py-16 text-center rounded-2xl border border-dashed border-indigo-200 dark:border-slate-700 space-y-2">
              <Users className="w-9 h-9 text-slate-400 mx-auto" />
              <div className="text-sm font-semibold text-slate-700 dark:text-slate-300">
                {userSearch.trim() ? 'لا توجد نتائج مطابقة للبحث' : 'لا يوجد مستخدمون مسجلون حتى الآن'}
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {filteredUsers.map((u) => {
                const isAccountAdmin = u.email.toLowerCase() === ADMIN_EMAIL;
                const joinedDate = new Date(u.createdAtMs).toLocaleDateString('ar-EG', {
                  dateStyle: 'medium',
                });
                const lastActive = new Date(u.updatedAtMs).toLocaleString('ar-EG', {
                  dateStyle: 'short',
                  timeStyle: 'short',
                });
                return (
                  <div
                    key={u.uid}
                    className="p-4 rounded-2xl border border-indigo-100 dark:border-slate-800 bg-[#FAFBFD] dark:bg-slate-900/70 flex items-start gap-3.5"
                  >
                    {u.photoURL ? (
                      <img
                        src={u.photoURL}
                        alt={u.displayName}
                        referrerPolicy="no-referrer"
                        className="w-11 h-11 rounded-full object-cover shrink-0 border border-indigo-200 dark:border-slate-700"
                      />
                    ) : (
                      <div className="w-11 h-11 rounded-full bg-indigo-100 dark:bg-indigo-950 text-[#5028E0] dark:text-indigo-300 flex items-center justify-center shrink-0">
                        <UserIcon className="w-5 h-5" />
                      </div>
                    )}

                    <div className="flex-1 min-w-0 space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-bold text-slate-900 dark:text-white truncate">
                          {u.displayName}
                        </span>
                        {isAccountAdmin && (
                          <span className="text-[11px] font-bold text-[#5028E0] dark:text-indigo-300 shrink-0">
                            المدير
                          </span>
                        )}
                      </div>

                      <div className="text-xs text-slate-600 dark:text-slate-300 truncate" dir="ltr">
                        {u.email}
                      </div>

                      <div className="pt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                        <span>التسجيل: {joinedDate}</span>
                        <span aria-hidden="true">·</span>
                        <span>آخر ظهور: {lastActive}</span>
                        <span aria-hidden="true">·</span>
                        <span>{ADMIN_MODEL_LABELS[u.preferredModel] || u.preferredModel}</span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : (
        <div className="flex-1 overflow-y-auto space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-1 p-1 rounded-xl bg-indigo-50/70 dark:bg-slate-900 border border-indigo-100 dark:border-slate-800 text-xs">
              {(
                [
                  { id: 'all', label: 'الكل' },
                  { id: 'open', label: 'بانتظار الرد' },
                  { id: 'replied', label: 'تم الرد' },
                  { id: 'closed', label: 'مغلقة' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFilterStatus(tab.id)}
                  className={`px-3 py-1.5 rounded-lg font-medium transition-colors whitespace-nowrap ${
                    filterStatus === tab.id
                      ? 'bg-white dark:bg-slate-800 text-[#5028E0] dark:text-indigo-300 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {filteredTickets.map((ticket) => {
            const draftVal = replyDrafts[ticket.id] ?? ticket.adminReply;
            const st = STATUS_LABELS[ticket.status] || STATUS_LABELS.open;
            const dateStr = new Date(ticket.createdAtMs).toLocaleString('ar-EG', {
              dateStyle: 'short',
              timeStyle: 'short',
            });

            return (
              <div
                key={ticket.id}
                className="p-5 rounded-2xl border border-indigo-100 dark:border-slate-800 bg-[#FAFBFD] dark:bg-slate-900/70 space-y-3.5"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1">
                    <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">
                      {ticket.subject}
                    </h3>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                      <span className="font-semibold text-slate-700 dark:text-slate-300">
                        {ticket.userName}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{ticket.userEmail}</span>
                      <span aria-hidden="true">·</span>
                      <span>{CATEGORY_LABELS[ticket.category] || ticket.category}</span>
                      <span aria-hidden="true">·</span>
                      <span>{dateStr}</span>
                      <span aria-hidden="true">·</span>
                      <span className={`font-semibold ${st.cls}`}>{st.label}</span>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => void deleteSupportTicketAdmin(ticket.id)}
                    className="p-2 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors"
                    title="حذف الرسالة"
                    aria-label="حذف الرسالة"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>

                <div className="p-3.5 rounded-xl bg-white dark:bg-slate-950 border border-indigo-100/80 dark:border-slate-800 text-xs sm:text-sm text-slate-800 dark:text-slate-200 leading-relaxed whitespace-pre-wrap">
                  {ticket.message}
                </div>

                <div className="space-y-2">
                  <textarea
                    rows={2}
                    value={draftVal}
                    onChange={(e) =>
                      setReplyDrafts((prev) => ({ ...prev, [ticket.id]: e.target.value }))
                    }
                    placeholder="اكتب رد الإدارة..."
                    className="w-full px-3.5 py-2 text-xs rounded-xl bg-white dark:bg-slate-950 border border-indigo-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 resize-none"
                  />
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      disabled={savingId === ticket.id}
                      onClick={() => void handleSendReply(ticket, 'closed')}
                      className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs"
                    >
                      إغلاق
                    </button>
                    <button
                      type="button"
                      disabled={savingId === ticket.id}
                      onClick={() => void handleSendReply(ticket, 'replied')}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#5028E0] text-white text-xs font-semibold"
                    >
                      <Send className="w-3 h-3" />
                      <span>إرسال الرد</span>
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
