import { useEffect, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  AlertCircle,
  ArrowLeft,
  Bell,
  BookOpen,
  Brain,
  Calculator,
  Check,
  CheckCircle2,
  ChevronDown,
  Clock,
  Cog,
  Coins,
  Download,
  Eye,
  EyeOff,
  FileText,
  Film,
  Globe,
  GraduationCap,
  Headphones,
  Heart,
  HelpCircle,
  History,
  Image as ImageIcon,
  Inbox,
  Languages,
  LifeBuoy,
  Lightbulb,
  LogIn,
  Megaphone,
  MessageSquare,
  MessageSquarePlus,
  Mic,
  Moon,
  MoreHorizontal,
  PenLine,
  Pin,
  RotateCcw,
  Search,
  Send,
  ShieldCheck,
  Sparkles,
  Star,
  Trash2,
  TrendingUp,
  UploadCloud,
  User as UserIcon,
  Users,
  Volume2,
  X,
  XCircle,
  Zap,
} from 'lucide-react';
import {
  closeSupportTicketUser,
  createFeedbackEntry,
  deleteFeedbackEntryAdmin,
  deletePlatformAnnouncementAdmin,
  deletePlatformRatingAdmin,
  deleteSupportTicketAdmin,
  moderatePlatformRatingAdmin,
  replyToSupportTicketAdmin,
  savePlatformAnnouncementAdmin,
  submitPlatformRating,
  togglePlatformAnnouncementAdmin,
  updateFeedbackEntryAdmin,
  updateSupportThreadStatusAdmin,
} from '../lib/firebase';
import { UserAvatar } from './UserAvatar';
import {
  ADMIN_EMAIL,
  type AnnouncementCtaTarget,
  type AnnouncementDisplayMode,
  type AnnouncementTone,
  type FeedbackCategory,
  type FeedbackEntryItem,
  type FeedbackStatus,
  type FeedbackType,
  type PlatformAnnouncementItem,
  type PlatformRatingItem,
  type PlatformRatingStatus,
  type SupportThreadItem,
  type SupportTicketCategory,
  type SupportTicketItem,
  type SupportTicketStatus,
  type UserProfileSummary,
} from '../types/chat';
import {
  ANNOUNCEMENT_MODE_LABELS,
  ANNOUNCEMENT_TARGET_LABELS,
  ANNOUNCEMENT_TONE_META,
  PlatformAnnouncementBannerStrip,
} from './PlatformBannerStrip';
import { SupportChatPanel } from './SupportChatPanel';

interface FinancialPracticeItem {
  id: string;
  unitLabel: string;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

const FINANCIAL_PRACTICE_BANK: FinancialPracticeItem[] = [
  {
    id: 'fp-1',
    unitLabel: 'الوحدة 1 · الدورة الحميدة',
    question: 'ما الترتيب الصحيح لمراحل الحلقة الفاضلة (الدورة الحميدة) للاقتصاد؟',
    options: [
      'الأموال ← الاستثمار ← التوظيف ← الاستهلاك ← الإيرادات الضريبية',
      'الاستهلاك ← الأموال ← التوظيف ← الاستثمار ← الإيرادات الضريبية',
      'الإيرادات الضريبية ← التوظيف ← الاستثمار ← الأموال ← الاستهلاك',
      'الاستثمار ← الاستهلاك ← الأموال ← التوظيف ← الإيرادات الضريبية',
    ],
    correctIndex: 0,
    explanation: 'تبدأ الدورة بتوافر الأموال التي تُوجَّه للاستثمار فتُخلق فرص التوظيف، ما يرفع الدخول ويزيد الاستهلاك، وبالتالي تزيد الإيرادات الضريبية.',
  },
  {
    id: 'fp-2',
    unitLabel: 'الوحدة 1 · دور التمويل',
    question: 'أيٌّ مما يلي يُعد مثالاً على «التمويل المباشر»؟',
    options: [
      'حصول شركة على قرض تجاري من بنك مصر',
      'طرح شركة لأسهم أو سندات في البورصة للاكتتاب العام',
      'إيداع مواطن لمدخراته في دفتر توفير بريدي',
      'تمويل متناهي الصغر عبر مؤسسة وساطة مالية',
    ],
    correctIndex: 1,
    explanation: 'التمويل المباشر يتم عبر أسواق المال (البورصة) مباشرةً بين وحدات الفائض ووحدات العجز عن طريق الأسهم والسندات دون وسيط مصرفي.',
  },
  {
    id: 'fp-3',
    unitLabel: 'الوحدة 1 · البنك المركزي',
    question: 'يُطلق على البنك المركزي «بنك البنوك» لأنه:',
    options: [
      'يقدّم حسابات جارية وقروضاً شخصية مباشرة للأفراد',
      'يمثل الملاذ الأخير لإقراض البنوك التجارية والرقابة عليها',
      'يتولى تحصيل الضرائب الجمركية من المستوردين',
      'يبيع الأسهم والسندات للشركات الناشئة في البورصة',
    ],
    correctIndex: 1,
    explanation: 'البنك المركزي يحتفظ بالاحتياطيات الإلزامية للبنوك التجارية ويُقرضها كملاذ أخير عند أزمات السيولة، ولا يتعامل مع الأفراد.',
  },
  {
    id: 'fp-4',
    unitLabel: 'الوحدة 1 · الزكاة والتمويل الإسلامي',
    question: 'مزارع حصد محصولاً زراعياً قيمته 60,000 جنيه تم ريه بالآلات والتكلفة. ما مقدار الزكاة الواجبة؟',
    options: ['6,000 جنيه (10%)', '3,000 جنيه (5%)', '1,500 جنيه (2.5%)', '12,000 جنيه (20%)'],
    correctIndex: 1,
    explanation: 'الزروع المسقية بآلات وتكلفة زكاتها نصف العشر (5% = ÷ 20): 60,000 × 5% = 3,000 جنيه، بينما المسقية بالمطر دون تكلفة زكاتها 10%.',
  },
  {
    id: 'fp-5',
    unitLabel: 'الوحدة 1 · التمويل الإسلامي',
    question: 'صيغة تمويل إسلامي يشترك فيها طرف برأس المال والطرف الآخر بالعمل والخبرة فقط، هي:',
    options: ['المرابحة', 'المضاربة', 'المشاركة المتناقصة', 'الاستصناع'],
    correctIndex: 1,
    explanation: 'في المضاربة يقدّم «رب المال» رأس المال ويقدّم «المضارب» الجهد والخبرة، ويُقتسم الربح حسب الاتفاق، والخسارة المالية على رب المال ما لم يقصّر المضارب.',
  },
  {
    id: 'fp-6',
    unitLabel: 'الوحدة 2 · المالية الشخصية',
    question: 'تُعرف «تكلفة الفرصة البديلة» بأنها:',
    options: [
      'مجموع الفوائد المدفوعة على القرض البنكي',
      'قيمة أفضل بديل تم التنازل عنه عند اتخاذ قرار معين',
      'الفرق بين التضخم السنوي وسعر الفائدة الاسمي',
      'نسبة الادخار الموصى بها في الموازنة الشخصية',
    ],
    correctIndex: 1,
    explanation: 'تكلفة الفرصة البديلة هي العائد أو المنفعة لأفضل خيار بديل ضحّينا به عند اختيار بديل آخر بموارد محدودة.',
  },
  {
    id: 'fp-7',
    unitLabel: 'الوحدة 3 · قاعدة 72',
    question: 'إذا استثمرت مبلغاً بمعدل فائدة مركبة 8% سنوياً، فكم سنة تقريباً يحتاج ليتضاعف وفق قاعدة 72؟',
    options: ['6 سنوات', '8 سنوات', '9 سنوات', '12 سنة'],
    correctIndex: 2,
    explanation: 'بتطبيق قاعدة 72: سنوات التضاعف ≈ 72 ÷ معدل الفائدة السنوي = 72 ÷ 8 = 9 سنوات تقريباً.',
  },
  {
    id: 'fp-8',
    unitLabel: 'الوحدة 5 · البورصة المصرية',
    question: 'أيٌّ مما يلي يميّز «السهم» عن «السند» في البورصة؟',
    options: [
      'السهم يمثل حصة ملكية وعائده متغير حسب الأرباح',
      'السند يمنح صاحبه حق التصويت في الجمعية العمومية',
      'السهم يمثل قرضاً بفائدة ثابتة واجبة السداد دورياً',
      'السند يخلو تماماً من أي مخاطر سعرية أو ائتمانية',
    ],
    correctIndex: 0,
    explanation: 'السهم صك ملكية في الشركة وعائده متغير مع الأرباح، بينما السند صك دين يمنح عائداً ثابتاً غالباً وله أولوية عند التصفية.',
  },
];

export function FinancialLiteracyFullPage({
  onSolveQuestion,
  onUploadQuestionImage,
  onOpenChatWithSubject,
}: {
  onSolveQuestion: (prompt: string) => void;
  onUploadQuestionImage: () => void;
  onOpenChatWithSubject: () => void;
}) {
  const [quickQuestion, setQuickQuestion] = useState('');
  const [selectedUnitForGen, setSelectedUnitForGen] = useState<string>('جميع الوحدات (1 إلى 6)');
  const [selectedFormatForGen, setSelectedFormatForGen] = useState<
    'mcq' | 'tf' | 'calc' | 'mixed'
  >('mcq');

  const [quizIndex, setQuizIndex] = useState(0);
  const [quizPicked, setQuizPicked] = useState<number | null>(null);
  const [quizScore, setQuizScore] = useState({ correct: 0, answered: 0 });

  const [calcTab, setCalcTab] = useState<'zakat' | 'interest' | 'budget'>('zakat');
  const [zakatKind, setZakatKind] = useState<'money' | 'rain' | 'machine'>('money');
  const [zakatAmountInput, setZakatAmountInput] = useState('200000');
  const [principalInput, setPrincipalInput] = useState('10000');
  const [rateInput, setRateInput] = useState('12');
  const [yearsInput, setYearsInput] = useState('3');
  const [incomeInput, setIncomeInput] = useState('6000');

  const currentQuiz = FINANCIAL_PRACTICE_BANK[quizIndex] || FINANCIAL_PRACTICE_BANK[0];
  const zakatAmount = Math.max(0, Number(zakatAmountInput) || 0);
  const zakatRate = zakatKind === 'money' ? 0.025 : zakatKind === 'rain' ? 0.1 : 0.05;
  const zakatDue = zakatAmount * zakatRate;

  const principal = Math.max(0, Number(principalInput) || 0);
  const ratePct = Math.max(0.1, Number(rateInput) || 0);
  const years = Math.max(0, Number(yearsInput) || 0);
  const simpleInterest = principal * (ratePct / 100) * years;
  const simpleTotal = principal + simpleInterest;
  const compoundTotal = principal * Math.pow(1 + ratePct / 100, years);
  const compoundInterest = compoundTotal - principal;
  const rule72Years = 72 / ratePct;

  const monthlyIncome = Math.max(0, Number(incomeInput) || 0);

  const units = [
    {
      badge: 'الوحدة الأولى · الدرس 1',
      title: 'دور النقود والمقايضة والبنك المركزي',
      topics: 'عيوب المقايضة، تطور النقود الإلزامية، وظائف النقود، الشمول المالي، والعملات الرقمية CBDC.',
      samplePrompt:
        'اشرح عيوب نظام المقايضة الأربعة بالتفصيل، وكيف تعالجها النقود الإلزامية؟ ثم وضّح الفرق بين أدوار البنك المركزي الثلاثة (بنك الإصدار، بنك الحكومة، وبنك البنوك).',
    },
    {
      badge: 'الوحدة الأولى · الدرس 2',
      title: 'دور التمويل والدورة الحميدة للاقتصاد',
      topics: 'التمويل المباشر وغير المباشر، وحدات الفائض والعجز، الأسهم والسندات، والجمعيات والتمويل متناهي الصغر.',
      samplePrompt:
        'قارن بدقة بين التمويل المباشر والتمويل غير المباشر مع أمثلة، ثم رتّب مراحل الحلقة الفاضلة (الدورة الحميدة) في الاقتصاد من البداية حتى الإيرادات الضريبية مع شرح أثر كل مرحلة.',
    },
    {
      badge: 'الوحدة الأولى · الدرس 3',
      title: 'البنية الأساسية للاقتصاد والمؤشرات',
      topics: 'العرض والطلب ونقطة التوازن، هياكل السوق، الناتج المحلي GDP، التضخم والبطالة، والسياسة المالية والنقدية.',
      samplePrompt:
        'اشرح كيف يتحدد سعر التوازن في السوق، وما أثر التضخم على القوة الشرائية للنقود؟ ثم فرّق بين أدوات السياسة المالية والسياسة النقدية في معالجة التضخم.',
    },
    {
      badge: 'الوحدة الأولى · الدرس 4',
      title: 'فهم الزكاة والتمويل الإسلامي',
      topics: 'شروط ونصاب الزكاة (2.5% للنقود وعروض التجارة، 10% و5% للزروع)، المرابحة، المضاربة، والصكوك.',
      samplePrompt:
        'رجل يمتلك مبلغ 200,000 جنيه حال عليه الحول وبلغ النصاب، كما يمتلك محصولاً زراعياً قيمته 80,000 جنيه سُقي بالآلات. احسب مقدار الزكاة الواجبة لكل منهما بالخطوات، مع التمييز بين المرابحة والمضاربة والصكوك.',
    },
    {
      badge: 'الوحدتان الثانية والثالثة',
      title: 'الموازنة الشخصية والفائدة وقاعدة 72',
      topics: 'الاحتياجات مقابل الرغبات، إعداد الميزانية، تكلفة الفرصة البديلة، الفائدة البسيطة والمركبة، وقاعدة 72.',
      samplePrompt:
        'ما الفرق بين الفائدة البسيطة والفائدة المركبة؟ وإذا أُودع مبلغ 10,000 جنيه بمعدل فائدة مركبة 9% سنوياً، كم سنة تقريباً يحتاج المبلغ ليتضاعف باستخدام قاعدة 72؟ وما المقصود بتكلفة الفرصة البديلة؟',
    },
    {
      badge: 'الوحدات 4 و 5 و 6',
      title: 'ريادة الأعمال والبورصة والذكاء المالي',
      topics: 'الشركات الناشئة، الأسهم مقابل السندات في البورصة المصرية، العائد والمخاطرة، والتكنولوجيا المالية FinTech.',
      samplePrompt:
        'في البورصة المصرية: ما الفرق الجوهري بين السهم والسند من حيث الملكية والعائد والمخاطرة؟ وكيف يطبّق المستثمر تنويع المحفظة المالية لتقليل المخاطر؟',
    },
  ];

  const handleGenerateQuestions = () => {
    const formatInstruction =
      selectedFormatForGen === 'mcq'
        ? 'أنشئ 5 أسئلة اختيار من متعدد (4 خيارات لكل سؤال) بمستوى امتحانات البكالوريا المصرية'
        : selectedFormatForGen === 'tf'
          ? 'أنشئ 5 عبارات (صح أم خطأ مع تصويب الخطأ) مركّزة على الفخاخ الشائعة'
          : selectedFormatForGen === 'calc'
            ? 'أنشئ 3 مسائل حسابية تطبيقية متدرجة الصعوبة (الزكاة / الفائدة البسيطة والمركبة / قاعدة 72 / الموازنة)'
            : 'أنشئ اختباراً متكاملاً من 6 أسئلة (3 اختر من متعدد + 2 صح أم خطأ + 1 مسألة حسابية تطبيقية) مع توزيع الدرجات من 10';
    onSolveQuestion(
      `في مادة الثقافة المالية (الصف الثاني الثانوي — نظام البكالوريا المصرية)، نطاق: (${selectedUnitForGen}): ${formatInstruction}. اعرض الأسئلة أولاً بوضوح تام، ثم ضع نموذج الإجابة الرسمي والتعليل في نهاية الرد بعد فاصل واضح.`
    );
  };

  return (
    <div className="flex-1 overflow-y-auto bg-white dark:bg-[#11162A] rounded-2xl border border-indigo-100 dark:border-slate-800 p-4 sm:p-6 space-y-6">
      {/* Dedicated Egyptian Baccalaureate Financial Literacy Hero */}
      <div className="rounded-2xl bg-gradient-to-l from-[#064E3B] via-[#047857] to-[#0F766E] text-white p-5 sm:p-7 shadow-md space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-2 max-w-2xl">
            <div className="inline-flex items-center gap-2 text-xs font-bold text-emerald-100">
              <Coins className="w-4 h-4 text-amber-300" />
              <span>المنهج المصري المعتمد · الصف الثاني الثانوي (نظام البكالوريا)</span>
            </div>
            <h1 className="text-xl sm:text-3xl font-extrabold leading-snug text-balance">
              بوابة الثقافة المالية — حلّ الأسئلة والصور والتدريب الذكي
            </h1>
            <p className="text-xs sm:text-sm text-emerald-50/95 leading-relaxed">
              صوّر أو ارفع لقطة شاشة لأي سؤال من التقييمات الأسبوعية أو المنصات أو الكتاب المدرسي، أو تدرّب مباشرة على بنك الأسئلة وحاسبة المنهج بدقة 100%.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={onUploadQuestionImage}
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold text-xs sm:text-sm transition-colors shadow-sm whitespace-nowrap"
            >
              <ImageIcon className="w-4 h-4" />
              <span>ارفع صورة السؤال الآن</span>
            </button>
            <button
              type="button"
              onClick={onOpenChatWithSubject}
              className="inline-flex items-center gap-2 px-4 py-3 rounded-xl bg-white/15 hover:bg-white/25 border border-white/25 text-white font-bold text-xs sm:text-sm transition-colors whitespace-nowrap"
            >
              <MessageSquare className="w-4 h-4" />
              <span>فتح الدردشة الحرة</span>
            </button>
          </div>
        </div>

        {/* Instant Text Question Solver Inside the Portal */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const q = quickQuestion.trim();
            if (!q) {
              onUploadQuestionImage();
              return;
            }
            setQuickQuestion('');
            onSolveQuestion(q);
          }}
          className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 bg-white rounded-2xl p-1.5 shadow-lg"
        >
          <input
            type="text"
            value={quickQuestion}
            onChange={(e) => setQuickQuestion(e.target.value)}
            placeholder="أو اكتب / الصق نص سؤال الثقافة المالية هنا للحصول على الحل المعتمد والتعليل فوراً..."
            className="flex-1 min-w-0 px-3.5 py-2 text-xs sm:text-sm text-slate-900 placeholder:text-slate-400 bg-transparent focus:outline-none"
          />
          <button
            type="submit"
            className="inline-flex items-center justify-center gap-1.5 px-5 py-2.5 rounded-xl bg-[#047857] hover:bg-[#065F46] text-white text-xs sm:text-sm font-bold transition-colors whitespace-nowrap"
          >
            <Send className="w-4 h-4" />
            <span>حل السؤال بدقة 100%</span>
          </button>
        </form>
      </div>

      {/* Smart Exam Question Generator + Interactive Self-Test Practice Bank */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        {/* Left/First Column: Instant Interactive Question Bank */}
        <section className="lg:col-span-7 rounded-2xl border border-emerald-200/80 dark:border-emerald-900/50 bg-[#F7FCFA] dark:bg-slate-900/70 p-4 sm:p-5 flex flex-col justify-between gap-4">
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-emerald-100 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <GraduationCap className="w-5 h-5 text-emerald-700 dark:text-emerald-400" />
                <h2 className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-white">
                  بنك الأسئلة السريع التفاعلي
                </h2>
              </div>
              <div className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300 tabular-nums">
                <span>
                  سؤال {quizIndex + 1} / {FINANCIAL_PRACTICE_BANK.length}
                </span>
                <span aria-hidden="true">·</span>
                <span className="font-bold text-emerald-700 dark:text-emerald-300">
                  النتيجة: {quizScore.correct}/{quizScore.answered}
                </span>
              </div>
            </div>

            <div className="text-[11px] font-bold text-emerald-700 dark:text-emerald-400">
              {currentQuiz.unitLabel}
            </div>
            <p className="text-sm font-bold text-slate-900 dark:text-white leading-relaxed">
              {currentQuiz.question}
            </p>

            <div className="space-y-2">
              {currentQuiz.options.map((opt, idx) => {
                const isPicked = quizPicked === idx;
                const isCorrect = idx === currentQuiz.correctIndex;
                const showResult = quizPicked !== null;
                let cls =
                  'bg-white dark:bg-slate-950 border-slate-200 dark:border-slate-800 hover:border-emerald-500 text-slate-800 dark:text-slate-100';
                if (showResult && isCorrect) {
                  cls =
                    'bg-emerald-50 dark:bg-emerald-950/60 border-emerald-500 text-emerald-900 dark:text-emerald-100 font-bold';
                } else if (showResult && isPicked && !isCorrect) {
                  cls =
                    'bg-rose-50 dark:bg-rose-950/50 border-rose-400 text-rose-800 dark:text-rose-200';
                }

                return (
                  <button
                    key={opt}
                    type="button"
                    disabled={showResult}
                    onClick={() => {
                      setQuizPicked(idx);
                      setQuizScore((prev) => ({
                        correct: prev.correct + (idx === currentQuiz.correctIndex ? 1 : 0),
                        answered: prev.answered + 1,
                      }));
                    }}
                    className={`w-full text-right px-3.5 py-2.5 rounded-xl border text-xs sm:text-[13px] transition-colors flex items-center justify-between gap-2 ${cls}`}
                  >
                    <span>{opt}</span>
                    {showResult && isCorrect && (
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                    )}
                    {showResult && isPicked && !isCorrect && (
                      <XCircle className="w-4 h-4 text-rose-600 shrink-0" />
                    )}
                  </button>
                );
              })}
            </div>

            {quizPicked !== null && (
              <div className="p-3 rounded-xl bg-white dark:bg-slate-950 border border-emerald-200 dark:border-emerald-800/60 text-xs text-slate-700 dark:text-slate-200 leading-relaxed space-y-1.5">
                <div className="font-extrabold text-emerald-700 dark:text-emerald-300">
                  {quizPicked === currentQuiz.correctIndex ? 'إجابة صحيحة!' : 'التعليل المعتمد:'}
                </div>
                <p>{currentQuiz.explanation}</p>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-emerald-100 dark:border-slate-800">
            <button
              type="button"
              onClick={() =>
                onSolveQuestion(
                  `اشرح هذا السؤال في الثقافة المالية بالتفصيل واستبعد الخيارات الخاطئة، ثم أعطني سؤالاً مشابهاً للتدريب:\n${currentQuiz.question}\nالخيارات: ${currentQuiz.options.join(' | ')}`
                )
              }
              className="text-xs font-bold text-[#5028E0] dark:text-indigo-300 hover:underline inline-flex items-center gap-1"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>اشرح بتوسع مع تمرين إضافي</span>
            </button>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setQuizPicked(null);
                  setQuizIndex(
                    (prev) =>
                      (prev - 1 + FINANCIAL_PRACTICE_BANK.length) %
                      FINANCIAL_PRACTICE_BANK.length
                  );
                }}
                className="px-3 py-1.5 rounded-lg border border-emerald-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-emerald-500"
              >
                السابق
              </button>
              <button
                type="button"
                onClick={() => {
                  setQuizPicked(null);
                  setQuizIndex((prev) => (prev + 1) % FINANCIAL_PRACTICE_BANK.length);
                }}
                className="px-3.5 py-1.5 rounded-lg bg-[#047857] hover:bg-[#065F46] text-white text-xs font-bold transition-colors"
              >
                السؤال التالي
              </button>
            </div>
          </div>
        </section>

        {/* Right/Second Column: AI Exam Question Generator + Interactive Formulas Calculator */}
        <section className="lg:col-span-5 flex flex-col gap-4">
          {/* Exam Question Generator */}
          <div className="rounded-2xl border border-indigo-200/80 dark:border-slate-800 bg-[#FAFBFD] dark:bg-slate-900/70 p-4 sm:p-5 space-y-3">
            <div className="flex items-center gap-2">
              <Zap className="w-4 h-4 text-amber-500" />
              <h2 className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-white">
                مولّد الأسئلة الامتحانية بالذكاء الاصطناعي
              </h2>
            </div>

            <div className="space-y-2.5 text-xs">
              <div>
                <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  اختر الوحدة أو النطاق
                </label>
                <select
                  value={selectedUnitForGen}
                  onChange={(e) => setSelectedUnitForGen(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-white dark:bg-slate-950 border border-indigo-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 font-semibold focus:outline-none"
                >
                  <option value="جميع الوحدات (1 إلى 6)">جميع الوحدات (اختبار شامل)</option>
                  <option value="الوحدة 1: النقود والمقايضة والبنك المركزي">
                    الوحدة 1: النقود والمقايضة والبنك المركزي
                  </option>
                  <option value="الوحدة 1: التمويل المباشر وغير المباشر والدورة الحميدة">
                    الوحدة 1: التمويل والدورة الحميدة
                  </option>
                  <option value="الوحدة 1: الزكاة والتمويل الإسلامي">
                    الوحدة 1: الزكاة والتمويل الإسلامي
                  </option>
                  <option value="الوحدتان 2 و 3: الموازنة والفائدة وقاعدة 72">
                    الوحدتان 2 و 3: الموازنة والفائدة وقاعدة 72
                  </option>
                  <option value="الوحدات 4 و 5 و 6: البورصة وريادة الأعمال والتكنولوجيا المالية">
                    الوحدات 4 و 5 و 6: البورصة وريادة الأعمال
                  </option>
                </select>
              </div>

              <div>
                <span className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  نوع الأسئلة
                </span>
                <div className="grid grid-cols-2 gap-1.5">
                  {[
                    { id: 'mcq' as const, label: 'اختر من متعدد (5)' },
                    { id: 'tf' as const, label: 'صح أم خطأ (5)' },
                    { id: 'calc' as const, label: 'مسائل حسابية (3)' },
                    { id: 'mixed' as const, label: 'امتحان شامل (10 د)' },
                  ].map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setSelectedFormatForGen(item.id)}
                      className={`px-2.5 py-2 rounded-xl border text-[11px] font-bold transition-colors ${
                        selectedFormatForGen === item.id
                          ? 'bg-[#5028E0] border-[#5028E0] text-white'
                          : 'bg-white dark:bg-slate-950 border-indigo-100 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:border-[#5028E0]'
                      }`}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              </div>

              <button
                type="button"
                onClick={handleGenerateQuestions}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-l from-[#5028E0] to-[#6B46F6] hover:brightness-110 text-white text-xs font-bold transition-all"
              >
                <Sparkles className="w-4 h-4" />
                <span>ولّد الأسئلة الآن مع نموذج الإجابة</span>
              </button>
            </div>
          </div>

          {/* Interactive Financial Calculator */}
          <div className="flex-1 rounded-2xl border border-indigo-200/80 dark:border-slate-800 bg-[#FAFBFD] dark:bg-slate-900/70 p-4 sm:p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Calculator className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                <h2 className="text-sm font-extrabold text-slate-900 dark:text-white">
                  حاسبة قوانين المنهج الفورية
                </h2>
              </div>
              <div className="flex items-center gap-1 p-0.5 rounded-lg bg-slate-200/70 dark:bg-slate-800 text-[11px]">
                {[
                  { id: 'zakat' as const, label: 'الزكاة' },
                  { id: 'interest' as const, label: 'الفائدة و72' },
                  { id: 'budget' as const, label: 'الموازنة' },
                ].map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setCalcTab(t.id)}
                    className={`px-2 py-1 rounded-md font-bold transition-colors ${
                      calcTab === t.id
                        ? 'bg-white dark:bg-slate-950 text-emerald-700 dark:text-emerald-300 shadow-2xs'
                        : 'text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
            </div>

            {calcTab === 'zakat' ? (
              <div className="space-y-2.5 text-xs">
                <div className="grid grid-cols-3 gap-1.5">
                  {[
                    { id: 'money' as const, label: 'نقود/تجارة 2.5%' },
                    { id: 'rain' as const, label: 'زروع بمطر 10%' },
                    { id: 'machine' as const, label: 'زروع بآلة 5%' },
                  ].map((k) => (
                    <button
                      key={k.id}
                      type="button"
                      onClick={() => setZakatKind(k.id)}
                      className={`px-2 py-1.5 rounded-lg border font-semibold transition-colors ${
                        zakatKind === k.id
                          ? 'bg-emerald-600 border-emerald-600 text-white'
                          : 'bg-white dark:bg-slate-950 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      {k.label}
                    </button>
                  ))}
                </div>
                <input
                  type="number"
                  min={0}
                  value={zakatAmountInput}
                  onChange={(e) => setZakatAmountInput(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 font-mono tabular-nums text-slate-900 dark:text-white focus:outline-none"
                  placeholder="أدخل المبلغ بالجنيه"
                />
                <div className="p-3 rounded-xl bg-emerald-50/90 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/60 flex items-center justify-between">
                  <span className="text-slate-700 dark:text-slate-200 font-semibold">
                    الزكاة الواجبة ({zakatRate * 100}%):
                  </span>
                  <span className="text-base font-extrabold text-emerald-700 dark:text-emerald-300 tabular-nums">
                    {zakatDue.toLocaleString('ar-EG', { maximumFractionDigits: 2 })} جنيه
                  </span>
                </div>
              </div>
            ) : calcTab === 'interest' ? (
              <div className="space-y-2 text-xs">
                <div className="grid grid-cols-3 gap-2">
                  <label className="space-y-1">
                    <span className="text-[11px] text-slate-500 dark:text-slate-400">المبلغ (P)</span>
                    <input
                      type="number"
                      min={0}
                      value={principalInput}
                      onChange={(e) => setPrincipalInput(e.target.value)}
                      className="w-full px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 tabular-nums"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-[11px] text-slate-500 dark:text-slate-400">الفائدة % (r)</span>
                    <input
                      type="number"
                      min={0.1}
                      step="0.5"
                      value={rateInput}
                      onChange={(e) => setRateInput(e.target.value)}
                      className="w-full px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 tabular-nums"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-[11px] text-slate-500 dark:text-slate-400">السنوات (t)</span>
                    <input
                      type="number"
                      min={0}
                      value={yearsInput}
                      onChange={(e) => setYearsInput(e.target.value)}
                      className="w-full px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 tabular-nums"
                    />
                  </label>
                </div>
                <div className="grid grid-cols-3 gap-2 tabular-nums">
                  <div className="p-2 rounded-xl bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                    <div className="text-[10px] text-slate-500">جملة البسيطة</div>
                    <div className="font-extrabold text-slate-900 dark:text-white">
                      {simpleTotal.toLocaleString('ar-EG', { maximumFractionDigits: 1 })}
                    </div>
                  </div>
                  <div className="p-2 rounded-xl bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                    <div className="text-[10px] text-slate-500">جملة المركبة</div>
                    <div className="font-extrabold text-emerald-700 dark:text-emerald-300">
                      {compoundTotal.toLocaleString('ar-EG', { maximumFractionDigits: 1 })}
                    </div>
                  </div>
                  <div className="p-2 rounded-xl bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                    <div className="text-[10px] text-slate-500">تضاعف (72)</div>
                    <div className="font-extrabold text-[#5028E0] dark:text-indigo-300">
                      {rule72Years.toLocaleString('ar-EG', { maximumFractionDigits: 1 })} س
                    </div>
                  </div>
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                  الربح البسيط: {simpleInterest.toLocaleString('ar-EG', { maximumFractionDigits: 1 })} ج · الربح المركب:{' '}
                  {compoundInterest.toLocaleString('ar-EG', { maximumFractionDigits: 1 })} ج
                </div>
              </div>
            ) : (
              <div className="space-y-2.5 text-xs">
                <input
                  type="number"
                  min={0}
                  value={incomeInput}
                  onChange={(e) => setIncomeInput(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 tabular-nums text-slate-900 dark:text-white focus:outline-none"
                  placeholder="أدخل الدخل الشهري بالجنيه"
                />
                <div className="grid grid-cols-3 gap-2 tabular-nums">
                  <div className="p-2.5 rounded-xl bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                    <div className="text-[10px] text-slate-500">50% احتياجات</div>
                    <div className="font-extrabold text-slate-900 dark:text-white">
                      {(monthlyIncome * 0.5).toLocaleString('ar-EG')} ج
                    </div>
                  </div>
                  <div className="p-2.5 rounded-xl bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                    <div className="text-[10px] text-slate-500">30% رغبات</div>
                    <div className="font-extrabold text-amber-700 dark:text-amber-300">
                      {(monthlyIncome * 0.3).toLocaleString('ar-EG')} ج
                    </div>
                  </div>
                  <div className="p-2.5 rounded-xl bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                    <div className="text-[10px] text-slate-500">20% ادخار</div>
                    <div className="font-extrabold text-emerald-700 dark:text-emerald-300">
                      {(monthlyIncome * 0.2).toLocaleString('ar-EG')} ج
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </section>
      </div>

      {/* All 6 Official Egyptian Curriculum Units */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
            <TrendingUp className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
            <span>وحدات منهج الثقافة المالية المصرية (تانية بكالوريا)</span>
          </h2>
          <span className="text-xs text-slate-500 dark:text-slate-400">
            اختر أي وحدة لعرض شرحها مع سؤال تدريبي مجاب بالخطوات
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {units.map((u) => (
            <button
              key={u.title}
              type="button"
              onClick={() => onSolveQuestion(u.samplePrompt)}
              className="group text-right p-4 rounded-2xl border border-emerald-200/80 dark:border-emerald-900/50 bg-[#F7FCFA] dark:bg-slate-900/70 hover:border-emerald-500 hover:shadow-md transition-all flex flex-col justify-between gap-3"
            >
              <div className="space-y-1.5">
                <div className="text-[11px] font-bold text-emerald-700 dark:text-emerald-400">
                  {u.badge}
                </div>
                <h3 className="text-sm font-extrabold text-slate-900 dark:text-white leading-snug">
                  {u.title}
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  {u.topics}
                </p>
              </div>
              <div className="flex items-center justify-between pt-2 border-t border-emerald-100 dark:border-slate-800 text-xs font-bold text-emerald-700 dark:text-emerald-300">
                <span>شرح وتطبيق نموذجي</span>
                <ArrowLeft className="w-3.5 h-3.5 group-hover:-translate-x-1 transition-transform" />
              </div>
            </button>
          ))}
        </div>
      </div>

      {/* Fast Revision Cheat Sheet Strip */}
      <div className="rounded-2xl border border-indigo-100 dark:border-slate-800 bg-[#FAFBFD] dark:bg-slate-900/60 p-4 sm:p-5 space-y-2.5">
        <div className="text-xs sm:text-sm font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          <span>ثوابت سريعة للمراجعة قبل الحل</span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 text-xs text-slate-700 dark:text-slate-300">
          <div className="p-3 rounded-xl bg-white dark:bg-slate-950 border border-indigo-100/70 dark:border-slate-800">
            <strong className="block text-emerald-700 dark:text-emerald-300 mb-1">الدورة الحميدة للاقتصاد</strong>
            الأموال ← الاستثمار ← التوظيف ← الاستهلاك ← الإيرادات الضريبية.
          </div>
          <div className="p-3 rounded-xl bg-white dark:bg-slate-950 border border-indigo-100/70 dark:border-slate-800">
            <strong className="block text-emerald-700 dark:text-emerald-300 mb-1">مقادير الزكاة المعتمدة</strong>
            2.5% للنقود وعروض التجارة، 10% للزروع بمطر، 5% للزروع بآلة.
          </div>
          <div className="p-3 rounded-xl bg-white dark:bg-slate-950 border border-indigo-100/70 dark:border-slate-800">
            <strong className="block text-emerald-700 dark:text-emerald-300 mb-1">التمويل المباشر vs غير المباشر</strong>
            المباشر عبر البورصة (أسهم/سندات)، وغير المباشر عبر البنوك الوسيطة.
          </div>
          <div className="p-3 rounded-xl bg-white dark:bg-slate-950 border border-indigo-100/70 dark:border-slate-800">
            <strong className="block text-emerald-700 dark:text-emerald-300 mb-1">قاعدة 72 والفرصة البديلة</strong>
            سنوات التضاعف ≈ 72 ÷ نسبة الفائدة؛ والفرصة البديلة هي أفضل بديل مُضحّى به.
          </div>
        </div>
      </div>
    </div>
  );
}

export function FeaturesFullPage({
  onGoToChat,
  onOpenPicker,
  onOpenStudio,
}: {
  onGoToChat: (mode: 'baccalaureate' | 'chat') => void;
  onOpenPicker: (accept: string) => void;
  onOpenStudio?: () => void;
}) {
  const cards = [
    {
      title: 'استوديو الصور الواقعية والملفات',
      desc: 'توليد صور واقعية وفنية ومخططات تعليمية مجاناً، وإنشاء مذكرات Word وملفات PDF وجداول Excel باللغة العربية الفصحى.',
      icon: Sparkles,
      accent: 'bg-indigo-50 dark:bg-indigo-950/60 text-[#5028E0] dark:text-indigo-300',
      actionLabel: 'افتح الاستوديو الإبداعي',
      onClick: () => (onOpenStudio ? onOpenStudio() : onGoToChat('baccalaureate')),
    },
    {
      title: 'استجابة فورية ودقة مضاعفة',
      desc: 'معالجة ذكية تراجع الخطوات الرياضية والإشارات والوحدات مرتين قبل عرض النتيجة بأقل وقت ممكن.',
      icon: Zap,
      accent: 'bg-amber-50 dark:bg-amber-950/50 text-amber-600 dark:text-amber-300',
      actionLabel: 'ابدأ سؤالاً الآن',
      onClick: () => onGoToChat('baccalaureate'),
    },
    {
      title: 'قراءة الصور والخط اليدوي',
      desc: 'ارفع صورة التمرين أو ورقة الامتحان ليقرأ النظام المعطيات بدقة ويحلها خطوة بخطوة بوضوح تام.',
      icon: ImageIcon,
      accent: 'bg-indigo-50 dark:bg-indigo-950/60 text-[#5028E0] dark:text-indigo-300',
      actionLabel: 'ارفع صورة الآن',
      onClick: () => onOpenPicker('image/*'),
    },
    {
      title: 'إتقان العربية والإنجليزية',
      desc: 'إعراب تفصيلي كلمة بكلمة وبلاغة في العربية، وشرح القواعد والأزمنة والترجمة والمقالات في الإنجليزية.',
      icon: Languages,
      accent: 'bg-violet-50 dark:bg-violet-950/60 text-violet-600 dark:text-violet-300',
      actionLabel: 'جرّب اللغات الآن',
      onClick: () => onGoToChat('baccalaureate'),
    },
    {
      title: 'تسميع صوتي وقراءة ناطقة',
      desc: 'سجّل تسميعك لتصحيح الحفظ والنطق تلقائياً، أو استمع لأي إجابة بالعربية والإنجليزية بسرعات متعددة.',
      icon: Volume2,
      accent: 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-300',
      actionLabel: 'جرّب التسميع الصوتي',
      onClick: () => onGoToChat('chat'),
    },
    {
      title: 'تحليل الفيديو ومستندات PDF',
      desc: 'ارفع مقاطع الفيديو التعليمية أو ملفات PDF والأكواد البرمجية لتحليلها وتلخيصها وحل مسائلها بدقة.',
      icon: Film,
      accent: 'bg-sky-50 dark:bg-sky-950/50 text-sky-600 dark:text-sky-300',
      actionLabel: 'ارفع فيديو أو ملفاً',
      onClick: () => onOpenPicker('video/*,application/pdf,.txt,.md,.csv,.json,.py,.js,.ts'),
    },
    {
      title: 'تصحيح إجابات الطلاب',
      desc: 'اكتب محاولتك أو صوّر حلك ليكتشف المساعد موضع الخطأ الدقيق في القانون أو التعويض ويعرض الحل النموذجي.',
      icon: CheckCircle2,
      accent: 'bg-rose-50 dark:bg-rose-950/50 text-rose-600 dark:text-rose-300',
      actionLabel: 'جرّب المصحح الذكي',
      onClick: () => onGoToChat('baccalaureate'),
    },
    {
      title: 'الثقافة المالية ومواد البكالوريا',
      desc: 'تغطية دقيقة 100% لمنهج الثقافة المالية والرياضيات والفيزياء والكيمياء والعلوم والفلسفة والتاريخ، مجاناً بالكامل.',
      icon: GraduationCap,
      accent: 'bg-purple-50 dark:bg-purple-950/50 text-purple-600 dark:text-purple-300',
      actionLabel: 'ابدأ المذاكرة المجانية',
      onClick: () => onGoToChat('baccalaureate'),
    },
  ];

  return (
    <div className="flex-1 overflow-y-auto bg-white dark:bg-[#11162A] rounded-2xl border border-indigo-100 dark:border-slate-800 p-5 sm:p-7 space-y-6">
      <div className="rounded-2xl bg-gradient-to-l from-[#3D1CC4] via-[#5430E6] to-[#6D47F5] text-white p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-sm">
        <div className="space-y-2 max-w-2xl">
          <div className="inline-flex items-center gap-2 text-xs font-semibold text-indigo-100">
            <Sparkles className="w-4 h-4" />
            <span>منصة متكاملة · سريعة · دقيقة · مجانية 100%</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold leading-snug">
            مميزات مُعِين AI للدراسة والتفوق
          </h1>
          <p className="text-xs sm:text-sm text-indigo-100/95 leading-relaxed">
            مصمم خصيصاً لسرعة الاستجابة، التنظيم الواضح، قراءة الصور والملفات، التسميع الصوتي، وإتقان جميع مواد البكالوريا.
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

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {cards.map((item) => {
          const Icon = item.icon;
          return (
            <div
              key={item.title}
              className="p-5 rounded-2xl border border-indigo-100 dark:border-slate-800 bg-[#FAFBFD] dark:bg-slate-900/70 flex flex-col justify-between gap-4 hover:border-[#5028E0]/60 hover:shadow-xs transition-all"
            >
              <div className="space-y-2.5">
                <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${item.accent}`}>
                  <Icon className="w-5 h-5" />
                </div>
                <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">
                  {item.title}
                </h2>
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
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

const SUPPORT_QUICK_PROMPTS = [
  {
    label: 'مشكلة في التحميل',
    promptText: 'مرحباً، أواجه مشكلة في تحميل أو رفع الملف...',
    icon: 'upload' as const,
  },
  {
    label: 'استفسار عن ميزة',
    promptText: 'مرحباً، لدي استفسار حول إحدى مميزات المنصة...',
    icon: 'feature' as const,
  },
  {
    label: 'مشكلة في الحساب',
    promptText: 'مرحباً، أواجه مشكلة متعلقة بالحساب أو تسجيل الدخول...',
    icon: 'account' as const,
  },
  {
    label: 'أخرى ...',
    promptText: '',
    focusOnly: true,
    icon: 'other' as const,
  },
];

export function SupportFullPage({
  user,
  isSigningIn,
  onSignIn,
  supportThread,
  tickets,
  onOpenAdmin,
  onGoToFeedback,
}: {
  user: User | null;
  isSigningIn: boolean;
  onSignIn: () => void;
  supportThread: SupportThreadItem | null;
  tickets: SupportTicketItem[];
  onOpenAdmin?: () => void;
  onGoToFeedback?: () => void;
}) {
  const [showLegacyTickets, setShowLegacyTickets] = useState(false);
  const isAdmin = Boolean(user?.email && user.email.toLowerCase() === ADMIN_EMAIL);

  return (
    <div className="flex-1 flex flex-col gap-4">
      {/* Cosmic Technical Support Hero Banner matching Mockup */}
      <section className="relative shrink-0 rounded-2xl sm:rounded-3xl overflow-hidden bg-gradient-to-l from-[#100938] via-[#211564] to-[#1D2D8F] text-white shadow-lg border border-indigo-900/40">
        <img
          src="/src/assets/images/hero_ai_tutor_banner_1797190838475.jpg"
          alt="الدعم الفني المباشر"
          referrerPolicy="no-referrer"
          decoding="async"
          onError={(e) => {
            e.currentTarget.style.display = 'none';
          }}
          className="absolute inset-0 w-full h-full object-cover object-left opacity-25 sm:opacity-70 md:opacity-85 pointer-events-none select-none"
        />
        <div
          className="absolute inset-0 bg-gradient-to-l from-[#100938]/95 via-[#1F1461]/85 to-[#1B2270]/35 pointer-events-none"
          aria-hidden="true"
        />

        {/* Subtle glowing headset & chat speech SVG accents on the cosmic canvas */}
        <svg
          viewBox="0 0 240 120"
          className="hidden md:block absolute left-8 top-1/2 -translate-y-1/2 w-48 h-24 opacity-80 pointer-events-none select-none"
          aria-hidden="true"
        >
          <rect x="12" y="18" width="76" height="46" rx="14" fill="#5B2EFF" fillOpacity="0.35" stroke="#7DD3FC" strokeOpacity="0.6" strokeWidth="1.5" />
          <rect x="26" y="32" width="44" height="5" rx="2.5" fill="#E0F2FE" fillOpacity="0.8" />
          <rect x="26" y="43" width="32" height="5" rx="2.5" fill="#BAE6FD" fillOpacity="0.6" />
          <circle cx="155" cy="56" r="34" fill="#3B82F6" fillOpacity="0.18" stroke="#60A5FA" strokeOpacity="0.45" strokeWidth="1.5" />
          <path d="M137 58 C137 38, 173 38, 173 58" fill="none" stroke="#93C5FD" strokeWidth="4.5" strokeLinecap="round" />
          <rect x="132" y="54" width="9" height="16" rx="4.5" fill="#7C3AED" />
          <rect x="169" y="54" width="9" height="16" rx="4.5" fill="#7C3AED" />
        </svg>

        <div className="relative z-10 p-5 sm:p-7 md:pl-[34%] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex items-center gap-3">
              <span className="w-11 h-11 rounded-2xl bg-gradient-to-br from-[#6B46F6] to-[#38BDF8] text-white flex items-center justify-center shadow-[0_0_20px_rgba(56,189,248,0.4)] shrink-0">
                <Headphones className="w-6 h-6" />
              </span>
              <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
                الدعم الفني
              </h1>
            </div>
            <p className="text-xs sm:text-sm text-indigo-100/95 leading-relaxed">
              تواصل معنا مباشرة .. وسنكون سعداء بمساعدتك فوراً بالرسائل والصور والملفات والفويس
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {tickets.length > 0 && (
              <button
                type="button"
                onClick={() => setShowLegacyTickets((v) => !v)}
                className="px-3.5 py-2 rounded-full bg-white/10 hover:bg-white/20 border border-white/20 text-xs font-semibold text-white transition-colors"
              >
                {showLegacyTickets ? 'إخفاء المؤرشف' : `الرسائل المؤرشفة (${tickets.length})`}
              </button>
            )}
            {isAdmin && onOpenAdmin && (
              <button
                type="button"
                onClick={onOpenAdmin}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white text-[#3D1CC4] hover:bg-indigo-50 text-xs font-bold shadow-md transition-colors"
              >
                <ShieldCheck className="w-4 h-4" />
                <span>لوحة تحكم الإدارة</span>
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Two-Column Support Workspace matching Mockup (Chat Main + Quick Info Sidebar) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* Main Live Chat Column */}
        <div className="lg:col-span-8 xl:col-span-9 space-y-4 min-w-0">
          {!user ? (
            <div className="bg-white dark:bg-[#11162A] rounded-2xl sm:rounded-3xl border border-indigo-100 dark:border-slate-800 p-8 sm:p-12 text-center shadow-sm flex flex-col items-center justify-center gap-4 min-h-[420px]">
              <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-[#5B2EFF] to-[#3B82F6] text-white flex items-center justify-center shadow-md">
                <Headphones className="w-7 h-7" />
              </div>
              <div className="space-y-1.5 max-w-md">
                <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">
                  سجّل الدخول لبدء محادثة الدعم المباشرة
                </h2>
                <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                  تتيح لك المحادثة المباشرة التواصل مع فريق الدعم وإرسال الصور والملفات والتسجيلات الصوتية ومتابعة الرد فورياً.
                </p>
              </div>
              <button
                type="button"
                onClick={onSignIn}
                disabled={isSigningIn}
                className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-full bg-gradient-to-l from-[#5B2EFF] to-[#3B82F6] hover:brightness-110 text-white text-xs sm:text-sm font-bold transition-all shadow-md disabled:opacity-60"
              >
                <LogIn className="w-4 h-4" />
                <span>{isSigningIn ? 'جاري تسجيل الدخول...' : 'تسجيل الدخول بحساب Google'}</span>
              </button>
            </div>
          ) : (
            <SupportChatPanel
              threadId={user.uid}
              currentUser={user}
              viewerRole="user"
              headerTitle="فريق الدعم الفني"
              headerSubtitle="يسعدنا مساعدتك · بإشراف المطور محمد رمضان الحرباوي"
              onlineLabel="متصل الآن"
              hasUnreadForViewer={Boolean(supportThread?.unreadByUser)}
              emptyStateText="أهلاً بك! إذا واجهتك أي مشكلة في تحميل الملفات أو الحساب أو أردت الاستفسار عن ميزة، اكتب رسالتك أو اختر من الأزرار السريعة بالأسفل."
              quickPrompts={SUPPORT_QUICK_PROMPTS}
              containerClassName="h-[520px] sm:h-[580px]"
            />
          )}

          {showLegacyTickets && tickets.length > 0 && (
            <div className="bg-white dark:bg-[#11162A] rounded-2xl border border-indigo-100 dark:border-slate-800 p-4 space-y-2.5">
              <div className="text-xs font-bold text-slate-700 dark:text-slate-200">
                الرسائل والتذاكر المؤرشفة ({tickets.length})
              </div>
              <div className="max-h-60 overflow-y-auto space-y-2">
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
            </div>
          )}
        </div>

        {/* Side Column: Quick Info + Suggestions Card matching Mockup */}
        <aside className="lg:col-span-4 xl:col-span-3 space-y-4">
          {/* Card 1: معلومات سريعة */}
          <div className="bg-white dark:bg-[#11162A] rounded-2xl sm:rounded-3xl border border-indigo-100 dark:border-slate-800 p-5 shadow-sm space-y-3.5">
            <div className="flex items-center gap-2 text-base font-extrabold text-slate-900 dark:text-white">
              <Zap className="w-5 h-5 text-amber-500 fill-amber-400" />
              <h2>معلومات سريعة</h2>
            </div>

            <div className="divide-y divide-indigo-100/70 dark:divide-slate-800 text-xs sm:text-sm">
              <div className="py-2.5 flex items-center gap-3 text-slate-700 dark:text-slate-200 font-semibold">
                <Clock className="w-4 h-4 text-[#5028E0] dark:text-indigo-300 shrink-0" />
                <span>متوسط الرد أقل من دقيقة</span>
              </div>
              <div className="py-2.5 flex items-center gap-3 text-slate-700 dark:text-slate-200 font-semibold">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <span>متاح طوال اليوم 24/7</span>
              </div>
              <div className="py-2.5 flex items-center gap-3 text-slate-700 dark:text-slate-200 font-semibold">
                <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <span>دعم فني متخصص</span>
              </div>
            </div>
          </div>

          {/* Card 2: اقتراحاتك تهمنا */}
          <div className="bg-gradient-to-br from-[#F7F5FF] to-[#EEF2FF] dark:from-[#151B34] dark:to-[#11162A] rounded-2xl sm:rounded-3xl border border-indigo-200/80 dark:border-slate-800 p-5 shadow-sm text-center space-y-3">
            <div className="inline-flex items-center justify-center gap-2 text-base font-extrabold text-slate-900 dark:text-white">
              <Lightbulb className="w-5 h-5 text-amber-500" />
              <h2>اقتراحاتك تهمنا</h2>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              شاركنا اقتراحك أو ملاحظاتك لتحسين تجربتك على المنصة باستمرار
            </p>
            <button
              type="button"
              onClick={onGoToFeedback}
              className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-full bg-gradient-to-l from-[#5B2EFF] to-[#2563EB] hover:brightness-110 text-white text-xs sm:text-sm font-bold shadow-md transition-all"
            >
              <Send className="w-4 h-4" />
              <span>إرسال اقتراح</span>
            </button>
          </div>
        </aside>
      </div>
    </div>
  );
}

const FEEDBACK_STATUS_MAP: Record<FeedbackStatus, { label: string; cls: string }> = {
  new: { label: 'جديدة · بانتظار المراجعة', cls: 'text-amber-600 dark:text-amber-300' },
  reviewed: { label: 'قيد المراجعة', cls: 'text-[#5028E0] dark:text-indigo-300' },
  resolved: { label: 'تمت المعالجة', cls: 'text-emerald-600 dark:text-emerald-300' },
};

const FEEDBACK_CATEGORY_OPTIONS: {
  id: FeedbackCategory;
  label: string;
  type: FeedbackType;
  defaultSubject: string;
  placeholder: string;
  icon: 'lightbulb' | 'cog' | 'file' | 'more';
}[] = [
  {
    id: 'general_suggestion',
    label: 'اقتراح عام',
    type: 'suggestion',
    defaultSubject: 'اقتراح تطوير عام',
    placeholder: 'اكتب اقتراحك أو فكرتك لتطوير المنصة بالتفصيل هنا ...',
    icon: 'lightbulb',
  },
  {
    id: 'technical_issue',
    label: 'مشكلة تقنية',
    type: 'complaint',
    defaultSubject: 'بلاغ عن مشكلة تقنية',
    placeholder: 'صف المشكلة التقنية التي واجهتك ومتى ظهرت بالتفصيل ...',
    icon: 'cog',
  },
  {
    id: 'content_issue',
    label: 'مشكلة في المحتوى',
    type: 'complaint',
    defaultSubject: 'ملاحظة على المحتوى أو الإجابات',
    placeholder: 'أخبرنا عن الخطأ أو الملاحظة في المحتوى أو الشرح ...',
    icon: 'file',
  },
  {
    id: 'other',
    label: 'أخرى',
    type: 'suggestion',
    defaultSubject: 'ملاحظة عامة',
    placeholder: 'اكتب اقتراحك أو شكواك بالتفصيل هنا ...',
    icon: 'more',
  },
];

const RATING_MOODS: {
  value: number;
  label: string;
  emoji: string;
  activeRing: string;
}[] = [
  { value: 5, label: 'ممتازة', emoji: '😍', activeRing: 'border-[#5B2EFF] bg-[#F4F0FF] dark:bg-indigo-950/70' },
  { value: 4, label: 'جيدة', emoji: '😊', activeRing: 'border-emerald-500 bg-emerald-50/70 dark:bg-emerald-950/40' },
  { value: 3, label: 'مقبولة', emoji: '😐', activeRing: 'border-amber-400 bg-amber-50/70 dark:bg-amber-950/40' },
  { value: 2, label: 'سيئة', emoji: '🙁', activeRing: 'border-orange-400 bg-orange-50/70 dark:bg-orange-950/40' },
  { value: 1, label: 'سيئة جداً', emoji: '😡', activeRing: 'border-rose-500 bg-rose-50/70 dark:bg-rose-950/40' },
];

const QUICK_SUGGESTION_IDEAS: {
  label: string;
  subject: string;
  details: string;
  icon: 'zap' | 'moon' | 'globe';
}[] = [
  {
    label: 'تحسين سرعة البحث',
    subject: 'تحسين سرعة البحث في المحادثات',
    details: 'أقترح تسريع وتسهيل البحث داخل المحادثات القديمة حسب اسم المادة الدراسية.',
    icon: 'zap',
  },
  {
    label: 'إضافة وضع مظلم أفضل',
    subject: 'تحسين تباين الوضع الليلي',
    details: 'أقترح إضافة خيارات إضافية لتباين الوضع الليلي للمذاكرة الطويلة ليلاً.',
    icon: 'moon',
  },
  {
    label: 'دعم لغات أكثر',
    subject: 'دعم تمارين اللغات الإضافية',
    details: 'أقترح توسيع شروحات وتمارين اللغات الأجنبية والترجمة الفورية.',
    icon: 'globe',
  },
];

const CATEGORY_NAME_MAP: Record<FeedbackCategory, string> = {
  general_suggestion: 'اقتراح عام',
  technical_issue: 'مشكلة تقنية',
  content_issue: 'مشكلة في المحتوى',
  other: 'أخرى',
};

const MAX_FEEDBACK_FILE_BYTES = 340 * 1024;

async function compressFeedbackImage(file: File): Promise<{
  kind: 'image';
  name: string;
  dataUrl: string;
}> {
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
        while (compressed.length > 480000 && quality > 0.35) {
          quality -= 0.12;
          compressed = canvas.toDataURL('image/jpeg', quality);
        }
        if (compressed.length > 515000) {
          reject(new Error('حجم الصورة كبير جداً بعد الضغط، اختر صورة أصغر.'));
          return;
        }
        resolve({ kind: 'image', name: file.name || 'image.jpg', dataUrl: compressed });
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
  });
}

export function FeedbackAndRatingsPage({
  user,
  isSigningIn,
  onSignIn,
  ratings,
  userRating,
  entries,
}: {
  user: User | null;
  isSigningIn: boolean;
  onSignIn: () => void;
  ratings: PlatformRatingItem[];
  userRating: PlatformRatingItem | null;
  entries: FeedbackEntryItem[];
}) {
  const [selectedStars, setSelectedStars] = useState<number>(userRating?.rating || 5);
  const [comment, setComment] = useState<string>(userRating?.comment || '');
  const [submittingRating, setSubmittingRating] = useState(false);
  const [ratingSuccessMsg, setRatingSuccessMsg] = useState<string | null>(null);
  const [ratingErrorMsg, setRatingErrorMsg] = useState<string | null>(null);
  const syncedRatingKeyRef = useRef<string>('');

  const [category, setCategory] = useState<FeedbackCategory>('general_suggestion');
  const [otherType, setOtherType] = useState<FeedbackType>('suggestion');
  const [subject, setSubject] = useState('');
  const [details, setDetails] = useState('');
  const [attachment, setAttachment] = useState<{
    kind: 'image' | 'file';
    name: string;
    dataUrl: string;
  } | null>(null);
  const [submittingFeedback, setSubmittingFeedback] = useState(false);
  const [feedbackNotice, setFeedbackNotice] = useState<{
    tone: 'ok' | 'err';
    text: string;
  } | null>(null);

  const [showHistorySection, setShowHistorySection] = useState(true);
  const [historyFilter, setHistoryFilter] = useState<'all' | 'suggestion' | 'complaint' | 'resolved'>('all');
  const [historySearch, setHistorySearch] = useState('');

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const historySectionRef = useRef<HTMLDivElement | null>(null);
  const detailsTextareaRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    const key = userRating
      ? `${userRating.uid}:${userRating.updatedAtMs}:${userRating.status}`
      : user?.uid || 'anon';
    if (syncedRatingKeyRef.current !== key) {
      syncedRatingKeyRef.current = key;
      if (userRating) {
        setSelectedStars(userRating.rating);
        setComment(userRating.comment || '');
      }
    }
  }, [userRating, user?.uid]);

  const activeCategoryMeta =
    FEEDBACK_CATEGORY_OPTIONS.find((c) => c.id === category) || FEEDBACK_CATEGORY_OPTIONS[0];

  const effectiveType: FeedbackType =
    category === 'other' ? otherType : activeCategoryMeta.type;

  const avgRating =
    ratings.length > 0
      ? (ratings.reduce((acc, r) => acc + r.rating, 0) / ratings.length).toFixed(1)
      : '5.0';

  const handleRatingSubmit = async () => {
    if (!user) {
      onSignIn();
      return;
    }
    setSubmittingRating(true);
    setRatingSuccessMsg(null);
    setRatingErrorMsg(null);
    try {
      await submitPlatformRating(user, selectedStars, comment);
      setRatingSuccessMsg('شكراً لك! تم استلام تقييمك وهو الآن بانتظار مراجعة الإدارة قبل النشر.');
    } catch {
      setRatingErrorMsg('تعذر حفظ التقييم حالياً. يرجى المحاولة مجدداً.');
    } finally {
      setSubmittingRating(false);
    }
  };

  const handleFeedbackFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setFeedbackNotice(null);

    try {
      if (file.type.startsWith('image/')) {
        const imgAtt = await compressFeedbackImage(file);
        setAttachment(imgAtt);
        return;
      }

      if (file.size > MAX_FEEDBACK_FILE_BYTES) {
        setFeedbackNotice({
          tone: 'err',
          text: 'الحد الأقصى لحجم الملف المرفق هو 340 كيلوبايت.',
        });
        return;
      }

      const reader = new FileReader();
      reader.onerror = () =>
        setFeedbackNotice({ tone: 'err', text: 'تعذر قراءة الملف المرفق.' });
      reader.onload = () => {
        const dataUrl = String(reader.result || '');
        if (!dataUrl || dataUrl.length > 515000) {
          setFeedbackNotice({
            tone: 'err',
            text: 'حجم الملف بعد الترميز يتجاوز الحد المسموح.',
          });
          return;
        }
        setAttachment({
          kind: 'file',
          name: file.name || 'attachment',
          dataUrl,
        });
      };
      reader.readAsDataURL(file);
    } catch (err) {
      setFeedbackNotice({
        tone: 'err',
        text: err instanceof Error ? err.message : 'تعذر إرفاق الملف.',
      });
    }
  };

  const handleResetForm = () => {
    setCategory('general_suggestion');
    setOtherType('suggestion');
    setSubject('');
    setDetails('');
    setAttachment(null);
    setFeedbackNotice(null);
  };

  const handleFeedbackSubmit = async () => {
    if (!user) {
      onSignIn();
      return;
    }
    const cleanDetails = details.trim();
    if (cleanDetails.length < 4) {
      setFeedbackNotice({
        tone: 'err',
        text: 'يرجى كتابة تفاصيل الاقتراح أو الشكوى (4 أحرف على الأقل).',
      });
      detailsTextareaRef.current?.focus();
      return;
    }

    const derivedSubject =
      subject.trim().length >= 2
        ? subject.trim()
        : `${activeCategoryMeta.defaultSubject}: ${cleanDetails.slice(0, 42)}`;

    setSubmittingFeedback(true);
    setFeedbackNotice(null);
    try {
      await createFeedbackEntry(user, {
        type: effectiveType,
        category,
        subject: derivedSubject,
        details: cleanDetails,
        attachment,
      });
      setSubject('');
      setDetails('');
      setAttachment(null);
      setShowHistorySection(true);
      setFeedbackNotice({
        tone: 'ok',
        text: 'تم إرسال رسالتك بنجاح! ستظهر للإدارة فوراً ويمكنك متابعتها في السجل بالأسفل.',
      });
    } catch {
      setFeedbackNotice({
        tone: 'err',
        text: 'تعذر الإرسال حالياً. يرجى المحاولة مرة أخرى.',
      });
    } finally {
      setSubmittingFeedback(false);
    }
  };

  const filteredEntries = entries.filter((entry) => {
    if (historyFilter === 'suggestion' && entry.type !== 'suggestion') return false;
    if (historyFilter === 'complaint' && entry.type !== 'complaint') return false;
    if (historyFilter === 'resolved' && entry.status !== 'resolved') return false;
    const q = historySearch.trim().toLowerCase();
    if (!q) return true;
    return (
      entry.subject.toLowerCase().includes(q) ||
      entry.details.toLowerCase().includes(q)
    );
  });

  const scrollToHistory = () => {
    setShowHistorySection(true);
    window.setTimeout(() => {
      historySectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 60);
  };

  return (
    <div className="flex-1 flex flex-col gap-5">
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*,application/pdf,.txt,.md,.csv,.json,.doc,.docx"
        onChange={handleFeedbackFileChange}
        className="hidden"
      />

      {/* 1. Cosmic Hero Banner matching Mockup */}
      <section className="relative shrink-0 rounded-2xl sm:rounded-3xl overflow-hidden bg-gradient-to-l from-[#100938] via-[#211564] to-[#1D2D8F] text-white shadow-lg border border-indigo-900/40">
        <img
          src="/src/assets/images/hero_ai_tutor_banner_1797190838475.jpg"
          alt="اقتراحاتك تهمنا وتقييم تجربتك"
          referrerPolicy="no-referrer"
          decoding="async"
          onError={(e) => {
            e.currentTarget.style.display = 'none';
          }}
          className="absolute inset-0 w-full h-full object-cover object-left opacity-25 sm:opacity-65 md:opacity-80 pointer-events-none select-none"
        />
        <div
          className="absolute inset-0 bg-gradient-to-l from-[#100938]/95 via-[#1F1461]/85 to-[#1B2270]/35 pointer-events-none"
          aria-hidden="true"
        />

        {/* Subtle glowing Lightbulb & 5-Star Rating card SVG overlay on the left side */}
        <svg
          viewBox="0 0 240 120"
          className="hidden md:block absolute left-8 top-1/2 -translate-y-1/2 w-52 h-28 opacity-90 pointer-events-none select-none"
          aria-hidden="true"
        >
          <rect x="8" y="14" width="104" height="66" rx="16" fill="#4F46E5" fillOpacity="0.28" stroke="#7DD3FC" strokeOpacity="0.55" strokeWidth="1.5" />
          <circle cx="60" cy="40" r="14" fill="#38BDF8" fillOpacity="0.25" stroke="#BAE6FD" strokeWidth="1.5" />
          <path d="M55 40 C55 34, 65 34, 65 40 C65 44, 62 46, 62 49 L58 49 C58 46, 55 44, 55 40 Z" fill="#FDE047" />
          <g fill="#FBBF24">
            <circle cx="30" cy="67" r="3.5" />
            <circle cx="45" cy="67" r="3.5" />
            <circle cx="60" cy="67" r="3.5" />
            <circle cx="75" cy="67" r="3.5" />
            <circle cx="90" cy="67" r="3.5" />
          </g>
          <rect x="135" y="24" width="58" height="44" rx="14" fill="#6366F1" fillOpacity="0.35" stroke="#93C5FD" strokeOpacity="0.55" strokeWidth="1.5" />
          <path d="M164 54 C156 48, 152 43, 156 38 C159 35, 162 37, 164 40 C166 37, 169 35, 172 38 C176 43, 172 48, 164 54 Z" fill="#38BDF8" />
        </svg>

        <div className="relative z-10 p-5 sm:p-8 md:pl-[34%] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-2">
            <div className="flex items-center gap-3">
              <span className="w-11 h-11 rounded-2xl bg-gradient-to-br from-amber-400 to-orange-500 text-white flex items-center justify-center shadow-[0_0_24px_rgba(251,191,36,0.45)] shrink-0">
                <Lightbulb className="w-6 h-6" />
              </span>
              <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
                اقتراحاتك تهمنا
              </h1>
            </div>
            <p className="text-xs sm:text-sm text-indigo-100/95 leading-relaxed">
              شاركنا باقتراحاتك أو أبلغنا عن أي مشكلة لنقدم لك تجربة أفضل، وقيّم تجربتك معنا بعد مراجعة الإدارة
            </p>
          </div>

          <div className="flex items-center gap-3 shrink-0 px-4 py-2.5 rounded-2xl bg-white/10 border border-white/20 backdrop-blur-xs">
            <div className="text-center">
              <div className="text-lg sm:text-xl font-extrabold tabular-nums flex items-center gap-1">
                <span>{avgRating}</span>
                <Star className="w-4 h-4 fill-amber-300 text-amber-300" />
              </div>
              <div className="text-[11px] text-indigo-100/90 tabular-nums">
                {ratings.length > 0 ? `${ratings.length} تقييم معتمد` : 'بانتظار التقييمات'}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Two-Column Cosmic Workspace matching Mockup */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* RIGHT COLUMN IN RTL: قيم تجربتك (Rate Your Experience + Moderation Status) */}
        <div className="lg:col-span-5 space-y-4">
          <div className="bg-white dark:bg-[#11162A] rounded-2xl sm:rounded-3xl border border-indigo-100 dark:border-slate-800 overflow-hidden shadow-sm">
            {/* Cosmic Star Card Top Header */}
            <div className="relative bg-gradient-to-l from-[#3D1CC4] via-[#5430E6] to-[#6B46F6] text-white p-5 sm:p-6 overflow-hidden">
              <svg
                viewBox="0 0 120 90"
                className="absolute left-3 top-2 w-24 h-20 opacity-95 pointer-events-none select-none"
                aria-hidden="true"
              >
                <path
                  d="M62 12 L71 32 L93 35 L77 50 L81 72 L62 61 L43 72 L47 50 L31 35 L53 32 Z"
                  fill="#FBBF24"
                  stroke="#FEF08A"
                  strokeWidth="2"
                />
                <path
                  d="M22 44 L26 52 L35 53 L28 59 L30 68 L22 63 L14 68 L16 59 L9 53 L18 52 Z"
                  fill="#FDE047"
                />
                <circle cx="96" cy="24" r="3" fill="#E0F2FE" />
                <circle cx="24" cy="22" r="2.5" fill="#DDD6FE" />
              </svg>

              <div className="relative z-10 pl-20 space-y-1">
                <div className="flex items-center gap-2">
                  <Star className="w-5 h-5 fill-amber-300 text-amber-300 shrink-0" />
                  <h2 className="text-lg sm:text-xl font-extrabold">قيم تجربتك</h2>
                </div>
                <p className="text-xs text-indigo-100/95 leading-relaxed">
                  رأيك يساعدنا على التحسين وتقديم الأفضل
                </p>
              </div>
            </div>

            {/* Card Body */}
            <div className="p-5 sm:p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-sm font-extrabold text-slate-900 dark:text-white">
                  كيف كانت تجربتك مع مُعِين AI؟
                </span>
                <span className="text-xs font-bold text-[#5028E0] dark:text-indigo-300 tabular-nums">
                  {selectedStars} / 5 نجوم
                </span>
              </div>

              {/* 5 Emoji Reaction Cards */}
              <div className="grid grid-cols-5 gap-1.5 sm:gap-2">
                {RATING_MOODS.map((mood) => {
                  const selected = selectedStars === mood.value;
                  return (
                    <button
                      key={mood.value}
                      type="button"
                      onClick={() => setSelectedStars(mood.value)}
                      className={`relative flex flex-col items-center justify-center gap-1.5 py-3 px-1 rounded-2xl border transition-all ${
                        selected
                          ? `${mood.activeRing} ring-2 ring-[#5B2EFF]/25 shadow-xs scale-[1.02]`
                          : 'border-indigo-100 dark:border-slate-800 bg-[#FAFBFD] dark:bg-slate-900/70 hover:border-indigo-300'
                      }`}
                    >
                      {selected && (
                        <span className="absolute -top-1.5 -left-1.5 w-5 h-5 rounded-full bg-[#5B2EFF] text-white flex items-center justify-center shadow-xs">
                          <Check className="w-3 h-3" />
                        </span>
                      )}
                      <span className="text-2xl sm:text-[26px] leading-none">{mood.emoji}</span>
                      <span
                        className={`text-[10px] sm:text-[11px] font-bold whitespace-nowrap ${
                          selected
                            ? 'text-[#3D1CC4] dark:text-indigo-200'
                            : 'text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        {mood.label}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Optional Comment Field */}
              <div className="relative">
                <PenLine className="w-4 h-4 text-[#5028E0] dark:text-indigo-300 absolute right-3.5 top-3.5 pointer-events-none" />
                <input
                  type="text"
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  maxLength={600}
                  placeholder="أضف تعليقاً اختيارياً ..."
                  className="w-full pr-10 pl-4 py-3 text-xs sm:text-sm rounded-2xl bg-[#F7F8FD] dark:bg-slate-900 border border-indigo-100 dark:border-slate-700 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
                />
              </div>

              {ratingErrorMsg && (
                <div className="text-xs font-semibold text-rose-600 dark:text-rose-400">
                  {ratingErrorMsg}
                </div>
              )}

              <button
                type="button"
                onClick={() => void handleRatingSubmit()}
                disabled={submittingRating || (!user && isSigningIn)}
                className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-full bg-gradient-to-l from-[#5B2EFF] to-[#0EA5E9] hover:brightness-110 text-white text-xs sm:text-sm font-bold shadow-md transition-all disabled:opacity-60"
              >
                <Star className="w-4 h-4 fill-white" />
                <span>
                  {!user
                    ? isSigningIn
                      ? 'جاري تسجيل الدخول...'
                      : 'سجّل الدخول لإرسال التقييم'
                    : submittingRating
                      ? 'جاري الإرسال للمراجعة...'
                      : userRating
                        ? 'تحديث التقييم وإرساله للمراجعة'
                        : 'إرسال التقييم'}
                </span>
              </button>

              <p className="text-[11px] text-center text-slate-500 dark:text-slate-400">
                تخضع جميع التقييمات لمراجعة الإدارة قبل عرضها في الصفحة العامة.
              </p>
            </div>
          </div>

          {/* Thank-You & Real Moderation Status Strip */}
          <div className="rounded-2xl sm:rounded-3xl bg-white dark:bg-[#11162A] border border-indigo-100 dark:border-slate-800 px-5 py-4 shadow-xs flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              {userRating?.status === 'rejected' ? (
                <AlertCircle className="w-6 h-6 text-amber-500 shrink-0" />
              ) : (
                <CheckCircle2 className="w-6 h-6 text-emerald-500 shrink-0" />
              )}
              <div className="text-xs sm:text-sm font-bold text-slate-800 dark:text-slate-100 leading-snug">
                {ratingSuccessMsg ? (
                  ratingSuccessMsg
                ) : userRating?.status === 'pending' ? (
                  'تقييمك قيد مراجعة الإدارة وسيُعتمد ويُعرض قريباً'
                ) : userRating?.status === 'approved' ? (
                  'شكراً لك! .. تم اعتماد تقييمك ونشره في المنصة'
                ) : userRating?.status === 'rejected' ? (
                  <span>
                    لم يتم نشر التقييم{userRating.adminNote ? `: ${userRating.adminNote}` : ' — يمكنك تعديله وإعادة إرساله'}
                  </span>
                ) : (
                  'شكراً لك! .. رأيك يصنع فرقاً كبيراً معنا'
                )}
              </div>
            </div>
            <Heart className="w-5 h-5 text-[#6B46F6] fill-[#6B46F6] shrink-0" />
          </div>
        </div>

        {/* LEFT COLUMN IN RTL: الاقتراحات والشكاوي */}
        <div className="lg:col-span-7 bg-white dark:bg-[#11162A] rounded-2xl sm:rounded-3xl border border-indigo-100 dark:border-slate-800 p-5 sm:p-6 shadow-sm space-y-5">
          {/* Header Row */}
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <span className="w-10 h-10 rounded-2xl bg-gradient-to-br from-[#5B2EFF] to-[#4320C7] text-white flex items-center justify-center shrink-0 shadow-xs">
                <MessageSquare className="w-5 h-5" />
              </span>
              <div>
                <h2 className="text-lg sm:text-xl font-extrabold text-slate-900 dark:text-white">
                  الاقتراحات والشكاوي
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  أخبرنا بما يدور في ذهنك .. نحن نستمع إليك دائماً
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={scrollToHistory}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#F4F6FD] dark:bg-slate-900 hover:bg-indigo-50 dark:hover:bg-slate-800 border border-indigo-100 dark:border-slate-700 text-xs font-bold text-[#3D1CC4] dark:text-indigo-300 transition-colors whitespace-nowrap"
            >
              <History className="w-3.5 h-3.5" />
              <span>السجل السابق ({entries.length})</span>
            </button>
          </div>

          {/* 4 Interactive Category Pills */}
          <div className="flex flex-wrap items-center gap-2">
            {FEEDBACK_CATEGORY_OPTIONS.map((opt) => {
              const active = category === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setCategory(opt.id)}
                  className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-full text-xs sm:text-[13px] font-bold transition-all whitespace-nowrap ${
                    active
                      ? 'bg-gradient-to-l from-[#5B2EFF] to-[#4F46E5] text-white shadow-md'
                      : 'bg-[#F7F8FD] dark:bg-slate-900 border border-indigo-100 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-[#5028E0]'
                  }`}
                >
                  {opt.icon === 'lightbulb' ? (
                    <Lightbulb className={`w-4 h-4 ${active ? 'text-amber-300' : 'text-[#5028E0] dark:text-indigo-300'}`} />
                  ) : opt.icon === 'cog' ? (
                    <Cog className={`w-4 h-4 ${active ? 'text-sky-200' : 'text-[#5028E0] dark:text-indigo-300'}`} />
                  ) : opt.icon === 'file' ? (
                    <FileText className={`w-4 h-4 ${active ? 'text-indigo-100' : 'text-[#5028E0] dark:text-indigo-300'}`} />
                  ) : (
                    <MoreHorizontal className={`w-4 h-4 ${active ? 'text-white' : 'text-[#5028E0] dark:text-indigo-300'}`} />
                  )}
                  <span>{opt.label}</span>
                </button>
              );
            })}
          </div>

          {category === 'other' && (
            <div className="flex items-center gap-2 text-xs">
              <span className="text-slate-500 dark:text-slate-400 font-semibold">التصنيف:</span>
              <button
                type="button"
                onClick={() => setOtherType('suggestion')}
                className={`px-3 py-1 rounded-full font-bold transition-colors ${
                  otherType === 'suggestion'
                    ? 'bg-[#5028E0] text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                }`}
              >
                اقتراح
              </button>
              <button
                type="button"
                onClick={() => setOtherType('complaint')}
                className={`px-3 py-1 rounded-full font-bold transition-colors ${
                  otherType === 'complaint'
                    ? 'bg-rose-600 text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                }`}
              >
                شكوى
              </button>
            </div>
          )}

          {/* Optional Clean Subject + Detailed Textarea */}
          <div className="space-y-3">
            <input
              type="text"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              maxLength={160}
              placeholder="عنوان مختصر للموضوع (اختياري)..."
              className="w-full px-4 py-2.5 text-xs sm:text-sm rounded-2xl bg-[#FAFBFD] dark:bg-slate-900 border border-indigo-100 dark:border-slate-700 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
            />

            <div className="relative">
              <PenLine className="w-4 h-4 text-[#5028E0] dark:text-indigo-300 absolute right-4 top-3.5 pointer-events-none" />
              <textarea
                ref={detailsTextareaRef}
                rows={5}
                value={details}
                onChange={(e) => setDetails(e.target.value)}
                maxLength={1000}
                placeholder={activeCategoryMeta.placeholder}
                className="w-full pr-10 pl-4 pt-3 pb-7 text-xs sm:text-sm rounded-2xl bg-[#FAFBFD] dark:bg-slate-900 border border-indigo-200/80 dark:border-slate-700 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/30 resize-none"
              />
              <span className="absolute left-3.5 bottom-2.5 text-[11px] font-semibold text-slate-400 tabular-nums">
                {details.length} / 1000
              </span>
            </div>
          </div>

          {/* Dashed Optional File Attachment Box */}
          {attachment ? (
            <div className="flex items-center justify-between gap-3 px-4 py-3 rounded-2xl bg-[#F4F6FD] dark:bg-slate-900 border border-indigo-200 dark:border-slate-700">
              <div className="flex items-center gap-3 min-w-0">
                {attachment.kind === 'image' ? (
                  <img
                    src={attachment.dataUrl}
                    alt={attachment.name}
                    className="w-11 h-11 rounded-xl object-cover shrink-0 border border-indigo-200"
                  />
                ) : (
                  <div className="w-10 h-10 rounded-xl bg-indigo-100 dark:bg-indigo-950 text-[#5028E0] dark:text-indigo-300 flex items-center justify-center shrink-0">
                    <FileText className="w-5 h-5" />
                  </div>
                )}
                <div className="min-w-0">
                  <div className="text-xs font-bold text-slate-900 dark:text-white truncate">
                    {attachment.name}
                  </div>
                  <div className="text-[11px] text-emerald-600 dark:text-emerald-400">
                    جاهز للإرسال مع رسالتك
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setAttachment(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600"
                aria-label="إزالة الملف"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="w-full py-3.5 px-4 rounded-2xl border-2 border-dashed border-indigo-200 dark:border-slate-700 bg-[#FAFBFD] dark:bg-slate-900/50 hover:border-[#5028E0] hover:bg-indigo-50/40 dark:hover:bg-indigo-950/20 transition-colors flex items-center justify-center gap-3 text-right"
            >
              <UploadCloud className="w-6 h-6 text-[#5028E0] dark:text-indigo-300 shrink-0" />
              <div>
                <div className="text-xs sm:text-sm font-bold text-slate-800 dark:text-slate-100">
                  إرفاق ملف (اختياري)
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  صور، مستندات PDF، ملفات نصية...
                </div>
              </div>
            </button>
          )}

          {feedbackNotice && (
            <div
              className={`px-4 py-2.5 rounded-xl text-xs font-semibold ${
                feedbackNotice.tone === 'ok'
                  ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800'
                  : 'bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800'
              }`}
            >
              {feedbackNotice.text}
            </div>
          )}

          {/* Action Buttons Row */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            <button
              type="button"
              onClick={() => void handleFeedbackSubmit()}
              disabled={submittingFeedback || (!user && isSigningIn)}
              className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-full bg-gradient-to-l from-[#5B2EFF] to-[#2563EB] hover:brightness-110 text-white text-xs sm:text-sm font-bold shadow-md transition-all disabled:opacity-60"
            >
              <Send className="w-4 h-4" />
              <span>
                {!user
                  ? isSigningIn
                    ? 'جاري تسجيل الدخول...'
                    : 'سجّل الدخول للإرسال'
                  : submittingFeedback
                    ? 'جاري الإرسال...'
                    : 'إرسال'}
              </span>
            </button>

            <button
              type="button"
              onClick={handleResetForm}
              className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-full bg-[#F7F8FD] dark:bg-slate-900 hover:bg-indigo-50 dark:hover:bg-slate-800 border border-indigo-200/80 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-xs sm:text-sm font-bold transition-colors"
            >
              <RotateCcw className="w-4 h-4 text-[#5028E0] dark:text-indigo-300" />
              <span>مسح النموذج</span>
            </button>
          </div>
        </div>
      </div>

      {/* 3. Quick Recent Suggestions Strip matching Mockup */}
      <div className="bg-white dark:bg-[#11162A] rounded-2xl sm:rounded-3xl border border-indigo-100 dark:border-slate-800 px-4 sm:px-6 py-3.5 shadow-xs flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5 min-w-0">
          <div className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-extrabold text-slate-900 dark:text-white shrink-0">
            <Star className="w-4 h-4 fill-amber-400 text-amber-400" />
            <span>أبرز الاقتراحات الأخيرة</span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {entries.length > 0
              ? entries.slice(0, 3).map((e) => (
                  <button
                    key={e.id}
                    type="button"
                    onClick={scrollToHistory}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#F4F6FD] dark:bg-slate-900 hover:bg-indigo-50 dark:hover:bg-slate-800 border border-indigo-200/70 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 transition-colors max-w-[200px]"
                  >
                    <Lightbulb className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                    <span className="truncate">{e.subject}</span>
                  </button>
                ))
              : QUICK_SUGGESTION_IDEAS.map((idea) => (
                  <button
                    key={idea.label}
                    type="button"
                    onClick={() => {
                      setCategory('general_suggestion');
                      setSubject(idea.subject);
                      setDetails(idea.details);
                      detailsTextareaRef.current?.focus();
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#F4F6FD] dark:bg-slate-900 hover:bg-indigo-50 dark:hover:bg-slate-800 border border-indigo-200/70 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 transition-colors"
                  >
                    {idea.icon === 'zap' ? (
                      <Zap className="w-3.5 h-3.5 text-amber-500" />
                    ) : idea.icon === 'moon' ? (
                      <Moon className="w-3.5 h-3.5 text-[#5028E0] dark:text-indigo-300" />
                    ) : (
                      <Globe className="w-3.5 h-3.5 text-sky-500" />
                    )}
                    <span>{idea.label}</span>
                  </button>
                ))}
          </div>
        </div>

        <button
          type="button"
          onClick={scrollToHistory}
          className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-[#EEF2FF] dark:bg-indigo-950/60 hover:bg-indigo-100 text-xs font-bold text-[#3D1CC4] dark:text-indigo-300 transition-colors shrink-0"
        >
          <span>عرض الكل</span>
          <ArrowLeft className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* 4. Organized Suggestions & Complaints History Section */}
      {showHistorySection && (
        <section
          ref={historySectionRef}
          className="bg-white dark:bg-[#11162A] rounded-2xl sm:rounded-3xl border border-indigo-100 dark:border-slate-800 p-5 sm:p-6 shadow-sm space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-indigo-100 dark:border-slate-800 pb-4">
            <div className="space-y-0.5">
              <h3 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                <MessageSquarePlus className="w-5 h-5 text-[#5028E0] dark:text-indigo-300" />
                <span>سجل اقتراحاتك وشكاويك المنظم</span>
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                متابعة فورية لحالة كل طلب وتعليق الإدارة عليه
              </p>
            </div>

            {user && (
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={historySearch}
                    onChange={(e) => setHistorySearch(e.target.value)}
                    placeholder="بحث في السجل..."
                    className="pr-8 pl-3 py-1.5 text-xs rounded-full bg-[#F7F8FD] dark:bg-slate-900 border border-indigo-100 dark:border-slate-700 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
                  />
                </div>

                <div className="flex items-center gap-1 p-1 rounded-full bg-[#F4F6FD] dark:bg-slate-900 border border-indigo-100 dark:border-slate-800 text-xs">
                  {(
                    [
                      { id: 'all', label: 'الكل' },
                      { id: 'suggestion', label: 'الاقتراحات' },
                      { id: 'complaint', label: 'الشكاوي' },
                      { id: 'resolved', label: 'المعالَجة' },
                    ] as const
                  ).map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setHistoryFilter(f.id)}
                      className={`px-3 py-1 rounded-full font-semibold transition-colors whitespace-nowrap ${
                        historyFilter === f.id
                          ? 'bg-[#5028E0] text-white shadow-2xs'
                          : 'text-slate-600 dark:text-slate-300 hover:text-[#5028E0]'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {!user ? (
            <div className="py-8 text-center space-y-3">
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300">
                سجّل الدخول بحساب Google لعرض سجل اقتراحاتك وشكاويك ومتابعة ردود الإدارة.
              </p>
              <button
                type="button"
                onClick={onSignIn}
                disabled={isSigningIn}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#5028E0] hover:bg-[#4320C7] text-white text-xs font-bold"
              >
                <LogIn className="w-4 h-4" />
                <span>{isSigningIn ? 'جاري الدخول...' : 'تسجيل الدخول بـ Google'}</span>
              </button>
            </div>
          ) : filteredEntries.length === 0 ? (
            <div className="py-10 text-center rounded-2xl border border-dashed border-indigo-200 dark:border-slate-700 text-xs text-slate-500 dark:text-slate-400">
              {entries.length === 0
                ? 'لم ترسل أي اقتراحات أو شكاوى بعد.'
                : 'لا توجد عناصر مطابقة للبحث أو التصنيف المحدد.'}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filteredEntries.map((entry) => {
                const st = FEEDBACK_STATUS_MAP[entry.status] || FEEDBACK_STATUS_MAP.new;
                const catLabel = entry.category
                  ? CATEGORY_NAME_MAP[entry.category]
                  : entry.type === 'complaint'
                    ? 'شكوى'
                    : 'اقتراح';
                const dateStr = new Date(entry.createdAtMs).toLocaleDateString('ar-EG', {
                  dateStyle: 'medium',
                });

                return (
                  <article
                    key={entry.id}
                    className="p-4 sm:p-5 rounded-2xl border border-indigo-100 dark:border-slate-800 bg-[#FAFBFD] dark:bg-slate-900/60 flex flex-col justify-between gap-3"
                  >
                    <div className="space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                        <div className="flex items-center gap-2 text-slate-500 dark:text-slate-400">
                          <span
                            className={`font-bold ${
                              entry.type === 'complaint'
                                ? 'text-rose-600 dark:text-rose-300'
                                : 'text-[#5028E0] dark:text-indigo-300'
                            }`}
                          >
                            {catLabel}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="tabular-nums">{dateStr}</span>
                        </div>
                        <span className={`font-bold ${st.cls}`}>{st.label}</span>
                      </div>

                      <h4 className="text-sm font-extrabold text-slate-900 dark:text-white leading-snug">
                        {entry.subject}
                      </h4>

                      <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed whitespace-pre-wrap">
                        {entry.details}
                      </p>

                      {entry.attachmentKind === 'image' && entry.attachmentDataUrl && (
                        <img
                          src={entry.attachmentDataUrl}
                          alt={entry.attachmentName || 'مرفق'}
                          className="max-h-40 rounded-xl border border-indigo-100 dark:border-slate-700 object-cover"
                        />
                      )}
                      {entry.attachmentKind === 'file' && entry.attachmentDataUrl && (
                        <a
                          href={entry.attachmentDataUrl}
                          download={entry.attachmentName || 'attachment'}
                          className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-white dark:bg-slate-800 border border-indigo-100 dark:border-slate-700 text-xs font-semibold text-[#5028E0] dark:text-indigo-300"
                        >
                          <Download className="w-3.5 h-3.5" />
                          <span>{entry.attachmentName || 'ملف مرفق'}</span>
                        </a>
                      )}
                    </div>

                    {entry.adminNote && (
                      <div className="p-3 rounded-xl bg-[#EEF0FF] dark:bg-indigo-950/60 border border-indigo-200/70 dark:border-indigo-800/60 text-xs text-slate-800 dark:text-slate-100">
                        <strong className="text-[#5028E0] dark:text-indigo-300">رد الإدارة: </strong>
                        {entry.adminNote}
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* 5. Approved Student Ratings Feed (Moderated by Admin) */}
      <section className="bg-white dark:bg-[#11162A] rounded-2xl sm:rounded-3xl border border-indigo-100 dark:border-slate-800 p-5 sm:p-6 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-indigo-100 dark:border-slate-800 pb-3.5">
          <div>
            <h3 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
              <Star className="w-5 h-5 fill-amber-400 text-amber-400" />
              <span>تقييمات الطلاب المعتمدة ({ratings.length})</span>
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              التقييمات المعروضة هنا تمت مراجعتها واعتمادها من إدارة المنصة
            </p>
          </div>
        </div>

        {ratings.length === 0 ? (
          <div className="py-10 text-center rounded-2xl border border-dashed border-indigo-200 dark:border-slate-700 text-xs text-slate-500 dark:text-slate-400">
            لا توجد تقييمات معتمدة للعرض العام بعد — شاركنا تقييمك وستتم مراجعته فوراً!
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {ratings.map((item) => (
              <div
                key={item.id}
                className="p-4 rounded-2xl border border-indigo-100 dark:border-slate-800 bg-[#FAFBFD] dark:bg-slate-900/60 space-y-2.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <UserAvatar
                      src={item.userPhotoURL}
                      name={item.userName}
                      sizeClass="w-8 h-8"
                      fallbackIcon={<UserIcon className="w-4 h-4" />}
                    />
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-slate-900 dark:text-white truncate">
                        {item.userName}
                      </div>
                      <div className="text-[10px] text-slate-400 tabular-nums">
                        {new Date(item.updatedAtMs).toLocaleDateString('ar-EG')}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-0.5 shrink-0">
                    {[1, 2, 3, 4, 5].map((s) => (
                      <Star
                        key={s}
                        className={`w-3.5 h-3.5 ${
                          s <= item.rating
                            ? 'fill-amber-400 text-amber-400'
                            : 'text-slate-200 dark:text-slate-700'
                        }`}
                      />
                    ))}
                  </div>
                </div>

                {item.comment && (
                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed whitespace-pre-wrap">
                    {item.comment}
                  </p>
                )}
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

const ADMIN_MODEL_LABELS: Record<string, string> = {
  'gemini-3.5-flash-lite': 'الوضع الفوري السريع',
  'gemini-4-hydrogen': 'التحقق المتقدم السريع',
  'gemini-4-neon': 'النموذج المتفوق (Neon)',
  'gemini-4-carbon': 'التفكير العميق (Carbon)',
};

export type AdminSectionTab =
  | 'chats'
  | 'announcements'
  | 'users'
  | 'feedback'
  | 'ratings'
  | 'legacy';

const ANNOUNCEMENT_PRESETS: Array<{
  name: string;
  title: string;
  message: string;
  displayMode: AnnouncementDisplayMode;
  tone: AnnouncementTone;
  badgeLabel: string;
  ctaLabel: string;
  ctaTarget: AnnouncementCtaTarget;
  isPinned: boolean;
}> = [
  {
    name: 'تحديث السرعة والتدقيق',
    title: 'تم تطوير سرعة التحليل والتدقيق في جميع المواد!',
    message:
      'أصبح مُعِين AI يراجع إجاباتك في اللغة العربية والتاريخ والثقافة المالية والعلوم بسرعة فائقة ودقة كاملة.',
    displayMode: 'both',
    tone: 'cosmic',
    badgeLabel: 'تحديث جديد',
    ctaLabel: 'جرّب الآن',
    ctaTarget: 'home',
    isPinned: true,
  },
  {
    name: 'الثقافة المالية 2 بكالوريا',
    title: 'قسم الثقافة المالية لطلاب تانية بكالوريا جاهز بالكامل',
    message:
      'ارفع صورة السؤال أو اكتبه ليحل جميع مسائل الزكاة والمقايضة والبنك المركزي والتضخم بالخطوات.',
    displayMode: 'both',
    tone: 'emerald',
    badgeLabel: 'تانية بكالوريا',
    ctaLabel: 'افتح القسم',
    ctaTarget: 'financial_literacy',
    isPinned: false,
  },
  {
    name: 'تنبيه مراجعة هام',
    title: 'تذكير: راجع أسئلتك الصعبة أولاً بأول قبل الامتحان',
    message:
      'يمكنك اختيار وضع "تقييم إجابتي" لتصحيح حلك خطوة بخطوة وتصويب أي خطأ في النحو أو التواريخ.',
    displayMode: 'notification',
    tone: 'amber',
    badgeLabel: 'تنبيه دراسي',
    ctaLabel: 'ابدأ المراجعة',
    ctaTarget: 'home',
    isPinned: false,
  },
];

export function AdminDashboardPage({
  user,
  supportThreads,
  tickets,
  users,
  feedbackEntries,
  platformRatings,
  announcements,
  requestedSection,
}: {
  user: User | null;
  supportThreads: SupportThreadItem[];
  tickets: SupportTicketItem[];
  users: UserProfileSummary[];
  feedbackEntries: FeedbackEntryItem[];
  platformRatings: PlatformRatingItem[];
  announcements: PlatformAnnouncementItem[];
  requestedSection?: AdminSectionTab | null;
}) {
  const [adminSection, setAdminSection] = useState<AdminSectionTab>(
    requestedSection || 'chats'
  );
  const [selectedThreadId, setSelectedThreadId] = useState<string | null>(null);
  const [userSearch, setUserSearch] = useState('');
  const [feedbackSearch, setFeedbackSearch] = useState('');
  const [feedbackFilter, setFeedbackFilter] = useState<'all' | FeedbackType>('all');
  const [ratingFilter, setRatingFilter] = useState<'all' | PlatformRatingStatus>('pending');
  const [ratingNoteDrafts, setRatingNoteDrafts] = useState<Record<string, string>>({});
  const [feedbackNoteDrafts, setFeedbackNoteDrafts] = useState<Record<string, string>>({});
  const [filterStatus, setFilterStatus] = useState<'all' | SupportTicketStatus>('all');
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [savingId, setSavingId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Banner & Notification Studio state
  const [editingAnnouncementId, setEditingAnnouncementId] = useState<string | null>(null);
  const [annTitle, setAnnTitle] = useState('');
  const [annMessage, setAnnMessage] = useState('');
  const [annDisplayMode, setAnnDisplayMode] = useState<AnnouncementDisplayMode>('both');
  const [annTone, setAnnTone] = useState<AnnouncementTone>('cosmic');
  const [annBadgeLabel, setAnnBadgeLabel] = useState('إعلان المنصة');
  const [annCtaTarget, setAnnCtaTarget] = useState<AnnouncementCtaTarget>('home');
  const [annCtaLabel, setAnnCtaLabel] = useState('');
  const [annIsPinned, setAnnIsPinned] = useState(true);
  const [annIsActive, setAnnIsActive] = useState(true);
  const [savingAnnouncement, setSavingAnnouncement] = useState(false);

  useEffect(() => {
    if (requestedSection) {
      setAdminSection(requestedSection);
    }
  }, [requestedSection]);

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

  const totalUserConversations = users.reduce((sum, u) => sum + (u.conversationCount || 0), 0);
  const totalUserMessages = users.reduce((sum, u) => sum + (u.messageCount || 0), 0);
  const approvedRatings = platformRatings.filter((r) => r.status === 'approved');
  const pendingRatingsCount = platformRatings.filter((r) => r.status === 'pending').length;
  const avgScore =
    approvedRatings.length > 0
      ? (approvedRatings.reduce((acc, r) => acc + r.rating, 0) / approvedRatings.length).toFixed(1)
      : '5.0';

  const filteredFeedback = feedbackEntries.filter((f) => {
    if (feedbackFilter !== 'all' && f.type !== feedbackFilter) return false;
    const q = feedbackSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      f.userName.toLowerCase().includes(q) ||
      f.userEmail.toLowerCase().includes(q) ||
      f.subject.toLowerCase().includes(q) ||
      f.details.toLowerCase().includes(q)
    );
  });

  const filteredAdminRatings =
    ratingFilter === 'all'
      ? platformRatings
      : platformRatings.filter((r) => r.status === ratingFilter);

  const handleModerateRating = async (item: PlatformRatingItem, nextStatus: PlatformRatingStatus) => {
    setSavingId(item.id);
    setNotice(null);
    try {
      const note = (ratingNoteDrafts[item.id] ?? item.adminNote ?? '').trim();
      await moderatePlatformRatingAdmin(item.id, nextStatus, note);
      setNotice(
        nextStatus === 'approved'
          ? `تم اعتماد ونشر تقييم "${item.userName}".`
          : `تم تحديث حالة تقييم "${item.userName}" إلى مرفوض.`
      );
    } catch {
      setNotice('تعذر تحديث حالة التقييم.');
    } finally {
      setSavingId(null);
    }
  };

  const handleSaveFeedbackAdmin = async (entry: FeedbackEntryItem, status: FeedbackStatus) => {
    setSavingId(entry.id);
    setNotice(null);
    try {
      const note = (feedbackNoteDrafts[entry.id] ?? entry.adminNote).trim();
      await updateFeedbackEntryAdmin(entry.id, status, note);
      setNotice(`تم تحديث حالة "${entry.subject}".`);
    } catch {
      setNotice('تعذر حفظ التحديث.');
    } finally {
      setSavingId(null);
    }
  };

  return (
    <div className="flex-1 flex flex-col min-h-0 bg-white dark:bg-[#11162A] rounded-2xl border border-indigo-100 dark:border-slate-800 p-4 sm:p-5 gap-4 xl:overflow-hidden">
      <div className="shrink-0 flex flex-wrap items-center justify-between gap-3 border-b border-indigo-100 dark:border-slate-800 pb-4">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#5028E0] dark:text-indigo-300">
            <ShieldCheck className="w-4 h-4" />
            <span>لوحة تحكم الإدارة الحصرية · {user?.email}</span>
          </div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white">
            {adminSection === 'chats'
              ? 'محادثات الدعم المباشرة'
              : adminSection === 'announcements'
                ? 'استوديو البانر والإشعارات'
                : adminSection === 'users'
                  ? 'المستخدمون وإحصائيات النشاط'
                  : adminSection === 'feedback'
                    ? 'الاقتراحات والشكاوي'
                    : adminSection === 'ratings'
                      ? 'تقييمات المنصة'
                      : 'سجل التذاكر المؤرشفة'}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs tabular-nums">
          <span>
            المستخدمون: <strong className="text-[#5028E0] dark:text-indigo-300">{users.length}</strong>
          </span>
          <span aria-hidden="true">·</span>
          <span>
            المحادثات: <strong className="text-slate-900 dark:text-white">{totalUserConversations}</strong>
          </span>
          <span aria-hidden="true">·</span>
          <span>
            الرسائل: <strong className="text-slate-900 dark:text-white">{totalUserMessages}</strong>
          </span>
          <span aria-hidden="true">·</span>
          <span>
            التقييم: <strong className="text-amber-500">{avgScore} ★</strong>
          </span>
          {unreadThreadsCount > 0 && (
            <>
              <span aria-hidden="true">·</span>
              <span>
                دعم غير مقروء: <strong className="text-rose-600 dark:text-rose-400">{unreadThreadsCount}</strong>
              </span>
            </>
          )}
        </div>
      </div>

      {/* Main Section Switcher */}
      <div className="shrink-0 flex flex-wrap items-center justify-between gap-3">
        <div className="flex max-w-full overflow-x-auto no-scrollbar items-center gap-1 p-1 rounded-xl bg-indigo-50/80 dark:bg-slate-900 border border-indigo-100 dark:border-slate-800 text-xs">
          <button
            type="button"
            onClick={() => setAdminSection('chats')}
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg font-semibold transition-colors whitespace-nowrap ${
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
            onClick={() => setAdminSection('announcements')}
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg font-semibold transition-colors whitespace-nowrap ${
              adminSection === 'announcements'
                ? 'bg-[#5028E0] text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-300 hover:text-[#5028E0]'
            }`}
          >
            <Megaphone className="w-3.5 h-3.5" />
            <span>البانر والإشعارات ({announcements.filter((a) => a.isActive).length})</span>
          </button>
          <button
            type="button"
            onClick={() => setAdminSection('users')}
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg font-semibold transition-colors whitespace-nowrap ${
              adminSection === 'users'
                ? 'bg-[#5028E0] text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-300 hover:text-[#5028E0]'
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            <span>المستخدمون ({users.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setAdminSection('feedback')}
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg font-semibold transition-colors whitespace-nowrap ${
              adminSection === 'feedback'
                ? 'bg-[#5028E0] text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-300 hover:text-[#5028E0]'
            }`}
          >
            <MessageSquarePlus className="w-3.5 h-3.5" />
            <span>الاقتراحات والشكاوي ({feedbackEntries.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setAdminSection('ratings')}
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg font-semibold transition-colors whitespace-nowrap ${
              adminSection === 'ratings'
                ? 'bg-[#5028E0] text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-300 hover:text-[#5028E0]'
            }`}
          >
            <Star className="w-3.5 h-3.5" />
            <span>التقييمات ({platformRatings.length})</span>
            {pendingRatingsCount > 0 && (
              <span className="px-1.5 py-0.2 rounded-full bg-amber-500 text-white text-[10px] tabular-nums">
                {pendingRatingsCount}
              </span>
            )}
          </button>
          {tickets.length > 0 && (
            <button
              type="button"
              onClick={() => setAdminSection('legacy')}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg font-semibold transition-colors whitespace-nowrap ${
                adminSection === 'legacy'
                  ? 'bg-[#5028E0] text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:text-[#5028E0]'
              }`}
            >
              <Inbox className="w-3.5 h-3.5" />
              <span>التذاكر ({tickets.length})</span>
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
                    <UserAvatar
                      src={thread.userPhotoURL}
                      name={thread.userName}
                      sizeClass="w-9 h-9"
                      textClass="text-xs"
                      fallbackIcon={<UserIcon className="w-4 h-4" />}
                    />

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
                      <div className="text-[11px] truncate">
                        {thread.userTyping &&
                        typeof thread.userTypingAtMs === 'number' &&
                        Math.abs(Date.now() - thread.userTypingAtMs) < 15000 ? (
                          <span className="font-bold text-[#5028E0] dark:text-sky-400">
                            يكتب الآن...
                          </span>
                        ) : (
                          <span className="text-slate-600 dark:text-slate-300">
                            {thread.lastMessagePreview || 'بدء محادثة جديدة'}
                          </span>
                        )}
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
                    otherUserPhotoUrl={activeThread.userPhotoURL}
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
      ) : adminSection === 'announcements' ? (
        <div className="flex-1 overflow-y-auto space-y-5">
          {/* Live Banner Preview */}
          <div className="rounded-2xl border border-indigo-100 dark:border-slate-800 bg-[#FAFBFD] dark:bg-slate-900/60 p-4 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="inline-flex items-center gap-1.5 font-bold text-[#5028E0] dark:text-indigo-300">
                <Sparkles className="w-4 h-4" />
                <span>معاينة حية للبانر كما يراه جميع الطلاب في المنصة</span>
              </div>
              <span className="text-[11px] text-slate-500 dark:text-slate-400">
                {ANNOUNCEMENT_MODE_LABELS[annDisplayMode]}
              </span>
            </div>
            <PlatformAnnouncementBannerStrip
              isPreview
              banners={[
                {
                  id: editingAnnouncementId || 'preview',
                  title: annTitle.trim() || 'عنوان البانر أو الإشعار يظهر هنا',
                  message:
                    annMessage.trim() ||
                    'اكتب رسالة واضحة ومميزة للطلاب وستظهر هنا فوراً بالتنسيق والألوان المختارة.',
                  displayMode: annDisplayMode,
                  tone: annTone,
                  badgeLabel: annBadgeLabel.trim(),
                  ctaLabel: annCtaTarget === 'none' ? '' : annCtaLabel.trim() || 'انتقل الآن',
                  ctaTarget: annCtaTarget,
                  isPinned: annIsPinned,
                  isActive: annIsActive,
                  createdByEmail: user?.email || ADMIN_EMAIL,
                  createdAtMs: Date.now(),
                  updatedAtMs: Date.now(),
                },
              ]}
            />
          </div>

          {/* Creator / Editor Form */}
          <div className="rounded-2xl border border-indigo-100 dark:border-slate-800 bg-[#FAFBFD] dark:bg-slate-900/70 p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">
                {editingAnnouncementId ? 'تعديل الإعلان / البانر الحالي' : 'إنشاء بانر أو إشعار جديد للجميع'}
              </h2>
              <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                <span className="text-slate-500 dark:text-slate-400">قوالب جاهزة:</span>
                {ANNOUNCEMENT_PRESETS.map((preset) => (
                  <button
                    key={preset.name}
                    type="button"
                    onClick={() => {
                      setAnnTitle(preset.title);
                      setAnnMessage(preset.message);
                      setAnnDisplayMode(preset.displayMode);
                      setAnnTone(preset.tone);
                      setAnnBadgeLabel(preset.badgeLabel);
                      setAnnCtaTarget(preset.ctaTarget);
                      setAnnCtaLabel(preset.ctaLabel);
                      setAnnIsPinned(preset.isPinned);
                      setAnnIsActive(true);
                    }}
                    className="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-800 border border-indigo-100 dark:border-slate-700 hover:border-[#5028E0] text-slate-700 dark:text-slate-200 font-semibold transition-colors"
                  >
                    {preset.name}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 text-xs">
              <div className="space-y-1.5">
                <label className="font-bold text-slate-700 dark:text-slate-300 block">
                  عنوان البانر أو الإشعار *
                </label>
                <input
                  type="text"
                  maxLength={120}
                  value={annTitle}
                  onChange={(e) => setAnnTitle(e.target.value)}
                  placeholder="مثال: تم تحديث سرعة التحليل ودعم الثقافة المالية..."
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white dark:bg-slate-950 border border-indigo-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
                />
              </div>

              <div className="space-y-1.5">
                <label className="font-bold text-slate-700 dark:text-slate-300 block">
                  وسم صغير (اختياري)
                </label>
                <input
                  type="text"
                  maxLength={40}
                  value={annBadgeLabel}
                  onChange={(e) => setAnnBadgeLabel(e.target.value)}
                  placeholder="مثال: إعلان المنصة · تحديث عاجل · جديد"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white dark:bg-slate-950 border border-indigo-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
                />
              </div>

              <div className="md:col-span-2 space-y-1.5">
                <label className="font-bold text-slate-700 dark:text-slate-300 block">
                  النص التفصيلي *
                </label>
                <textarea
                  rows={2}
                  maxLength={500}
                  value={annMessage}
                  onChange={(e) => setAnnMessage(e.target.value)}
                  placeholder="اكتب التفاصيل التي تود إيصالها للطلاب عند فتح المنصة أو في جرس الإشعارات..."
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white dark:bg-slate-950 border border-indigo-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500/30 resize-none"
                />
              </div>

              <div className="space-y-1.5">
                <label className="font-bold text-slate-700 dark:text-slate-300 block">
                  مكان العرض
                </label>
                <select
                  value={annDisplayMode}
                  onChange={(e) => setAnnDisplayMode(e.target.value as AnnouncementDisplayMode)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white dark:bg-slate-950 border border-indigo-200 dark:border-slate-700 text-slate-900 dark:text-slate-100"
                >
                  {(Object.keys(ANNOUNCEMENT_MODE_LABELS) as AnnouncementDisplayMode[]).map((m) => (
                    <option key={m} value={m}>
                      {ANNOUNCEMENT_MODE_LABELS[m]}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="font-bold text-slate-700 dark:text-slate-300 block">
                  الطابع اللوني للبانر
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {(Object.keys(ANNOUNCEMENT_TONE_META) as AnnouncementTone[]).map((toneKey) => {
                    const meta = ANNOUNCEMENT_TONE_META[toneKey];
                    const selected = annTone === toneKey;
                    return (
                      <button
                        key={toneKey}
                        type="button"
                        onClick={() => setAnnTone(toneKey)}
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border text-[11px] font-semibold transition-all ${
                          selected
                            ? 'border-[#5028E0] bg-indigo-50 dark:bg-indigo-950/60 text-[#5028E0] dark:text-indigo-200 ring-1 ring-[#5028E0]'
                            : 'border-indigo-100 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        <span className={`w-2.5 h-2.5 rounded-full ${meta.dotColorClass}`} />
                        <span>{meta.label.split(' (')[0]}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="font-bold text-slate-700 dark:text-slate-300 block">
                  وجهة زر الإجراء (اختياري)
                </label>
                <select
                  value={annCtaTarget}
                  onChange={(e) => setAnnCtaTarget(e.target.value as AnnouncementCtaTarget)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white dark:bg-slate-950 border border-indigo-200 dark:border-slate-700 text-slate-900 dark:text-slate-100"
                >
                  {(Object.keys(ANNOUNCEMENT_TARGET_LABELS) as AnnouncementCtaTarget[]).map((t) => (
                    <option key={t} value={t}>
                      {ANNOUNCEMENT_TARGET_LABELS[t]}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="font-bold text-slate-700 dark:text-slate-300 block">
                  نص زر الإجراء (عند تفعيل الوجهة)
                </label>
                <input
                  type="text"
                  maxLength={40}
                  disabled={annCtaTarget === 'none'}
                  value={annCtaLabel}
                  onChange={(e) => setAnnCtaLabel(e.target.value)}
                  placeholder="مثال: افتح القسم الآن"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white dark:bg-slate-950 border border-indigo-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 disabled:opacity-50"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <div className="flex flex-wrap items-center gap-4 text-xs">
                <label className="inline-flex items-center gap-2 cursor-pointer font-semibold text-slate-700 dark:text-slate-200">
                  <input
                    type="checkbox"
                    checked={annIsPinned}
                    onChange={(e) => setAnnIsPinned(e.target.checked)}
                    className="w-4 h-4 accent-[#5028E0] rounded"
                  />
                  <span>تثبيت في المقدمة</span>
                </label>
                <label className="inline-flex items-center gap-2 cursor-pointer font-semibold text-slate-700 dark:text-slate-200">
                  <input
                    type="checkbox"
                    checked={annIsActive}
                    onChange={(e) => setAnnIsActive(e.target.checked)}
                    className="w-4 h-4 accent-emerald-600 rounded"
                  />
                  <span>نشط ويظهر فوراً لجميع المستخدمين</span>
                </label>
              </div>

              <div className="flex flex-wrap items-center gap-2 text-xs">
                {editingAnnouncementId && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditingAnnouncementId(null);
                      setAnnTitle('');
                      setAnnMessage('');
                      setAnnBadgeLabel('إعلان المنصة');
                      setAnnCtaLabel('');
                      setAnnCtaTarget('home');
                      setAnnTone('cosmic');
                      setAnnDisplayMode('both');
                      setAnnIsPinned(true);
                      setAnnIsActive(true);
                    }}
                    className="px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300 font-semibold"
                  >
                    إلغاء التعديل
                  </button>
                )}
                <button
                  type="button"
                  disabled={savingAnnouncement}
                  onClick={async () => {
                    if (annTitle.trim().length < 2 || annMessage.trim().length < 2) {
                      setNotice('يرجى كتابة عنوان ونص واضحين قبل النشر.');
                      return;
                    }
                    setSavingAnnouncement(true);
                    setNotice(null);
                    try {
                      await savePlatformAnnouncementAdmin(
                        user?.email || ADMIN_EMAIL,
                        {
                          title: annTitle,
                          message: annMessage,
                          displayMode: annDisplayMode,
                          tone: annTone,
                          badgeLabel: annBadgeLabel,
                          ctaLabel: annCtaTarget === 'none' ? '' : annCtaLabel || 'انتقل الآن',
                          ctaTarget: annCtaTarget,
                          isPinned: annIsPinned,
                          isActive: annIsActive,
                        },
                        editingAnnouncementId || undefined
                      );
                      setNotice(
                        editingAnnouncementId
                          ? 'تم تحديث البانر/الإشعار بنجاح.'
                          : 'تم نشر البانر/الإشعار لجميع المستخدمين بنجاح.'
                      );
                      setEditingAnnouncementId(null);
                      setAnnTitle('');
                      setAnnMessage('');
                      setAnnCtaLabel('');
                    } catch (err) {
                      setNotice(
                        err instanceof Error ? err.message : 'تعذر حفظ البانر أو الإشعار.'
                      );
                    } finally {
                      setSavingAnnouncement(false);
                    }
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-l from-[#5028E0] to-[#6E44FF] hover:brightness-110 text-white font-bold shadow-xs disabled:opacity-60"
                >
                  <Megaphone className="w-3.5 h-3.5" />
                  <span>
                    {savingAnnouncement
                      ? 'جارٍ الحفظ...'
                      : editingAnnouncementId
                        ? 'حفظ التعديلات'
                        : 'نشر البانر / الإشعار'}
                  </span>
                </button>
              </div>
            </div>
          </div>

          {/* Existing Announcements List */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between text-xs font-bold text-slate-700 dark:text-slate-300">
              <span>سجل البانرات والإشعارات المنشورة ({announcements.length})</span>
            </div>

            {announcements.length === 0 ? (
              <div className="py-12 text-center rounded-2xl border border-dashed border-indigo-200 dark:border-slate-700 space-y-2 text-xs text-slate-500 dark:text-slate-400">
                <Bell className="w-8 h-8 mx-auto text-slate-400" />
                <p>لا توجد بانرات أو إشعارات منشورة بعد. استخدم النموذج أعلاه لإضافة أول إعلان.</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {announcements.map((item) => {
                  const meta = ANNOUNCEMENT_TONE_META[item.tone] || ANNOUNCEMENT_TONE_META.cosmic;
                  const updatedStr = new Date(item.updatedAtMs).toLocaleString('ar-EG', {
                    dateStyle: 'short',
                    timeStyle: 'short',
                  });
                  return (
                    <div
                      key={item.id}
                      className={`p-4 rounded-2xl border bg-white dark:bg-slate-900/80 space-y-2.5 ${
                        item.isActive
                          ? 'border-indigo-200 dark:border-indigo-800/70'
                          : 'border-slate-200 dark:border-slate-800 opacity-75'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                            <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${meta.dotColorClass}`} />
                            <span className="font-bold text-slate-900 dark:text-white text-xs sm:text-sm">
                              {item.title}
                            </span>
                          </div>
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                            <span
                              className={`font-bold ${
                                item.isActive
                                  ? 'text-emerald-600 dark:text-emerald-400'
                                  : 'text-slate-400'
                              }`}
                            >
                              {item.isActive ? 'نشط' : 'متوقف'}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span>{ANNOUNCEMENT_MODE_LABELS[item.displayMode]}</span>
                            {item.isPinned && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="text-[#5028E0] dark:text-indigo-300 font-semibold">
                                  مثبت
                                </span>
                              </>
                            )}
                            <span aria-hidden="true">·</span>
                            <span>{updatedStr}</span>
                          </div>
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() =>
                              void togglePlatformAnnouncementAdmin(item.id, {
                                isActive: !item.isActive,
                              })
                            }
                            className="p-1.5 rounded-lg border border-indigo-100 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-[#5028E0]"
                            title={item.isActive ? 'إيقاف العرض مؤقتاً' : 'تفعيل العرض'}
                            aria-label={item.isActive ? 'إيقاف العرض' : 'تفعيل العرض'}
                          >
                            {item.isActive ? (
                              <EyeOff className="w-3.5 h-3.5" />
                            ) : (
                              <Eye className="w-3.5 h-3.5" />
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              void togglePlatformAnnouncementAdmin(item.id, {
                                isPinned: !item.isPinned,
                              })
                            }
                            className={`p-1.5 rounded-lg border transition-colors ${
                              item.isPinned
                                ? 'border-[#5028E0] bg-indigo-50 dark:bg-indigo-950/60 text-[#5028E0] dark:text-indigo-300'
                                : 'border-indigo-100 dark:border-slate-700 text-slate-500'
                            }`}
                            title={item.isPinned ? 'إلغاء التثبيت' : 'تثبيت بالأعلى'}
                            aria-label={item.isPinned ? 'إلغاء التثبيت' : 'تثبيت بالأعلى'}
                          >
                            <Pin className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingAnnouncementId(item.id);
                              setAnnTitle(item.title);
                              setAnnMessage(item.message);
                              setAnnDisplayMode(item.displayMode);
                              setAnnTone(item.tone);
                              setAnnBadgeLabel(item.badgeLabel);
                              setAnnCtaTarget(item.ctaTarget);
                              setAnnCtaLabel(item.ctaLabel);
                              setAnnIsPinned(item.isPinned);
                              setAnnIsActive(item.isActive);
                            }}
                            className="p-1.5 rounded-lg border border-indigo-100 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:text-[#5028E0]"
                            title="تعديل"
                            aria-label="تعديل"
                          >
                            <PenLine className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              await deletePlatformAnnouncementAdmin(item.id);
                              if (editingAnnouncementId === item.id) {
                                setEditingAnnouncementId(null);
                              }
                            }}
                            className="p-1.5 rounded-lg border border-rose-100 dark:border-rose-900/50 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                            title="حذف"
                            aria-label="حذف"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                        {item.message}
                      </p>
                    </div>
                  );
                })}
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
                    <UserAvatar
                      src={u.photoURL}
                      name={u.displayName}
                      sizeClass="w-11 h-11"
                      textClass="text-sm"
                      className="border border-indigo-200 dark:border-slate-700"
                      fallbackIcon={<UserIcon className="w-5 h-5" />}
                    />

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

                      <div className="pt-1.5 flex flex-wrap items-center gap-2 text-xs tabular-nums">
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-indigo-50 dark:bg-indigo-950/60 text-[#5028E0] dark:text-indigo-300 font-bold">
                          <BookOpen className="w-3.5 h-3.5" />
                          <span>المحادثات: {u.conversationCount ?? 0}</span>
                        </span>
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 font-bold">
                          <MessageSquare className="w-3.5 h-3.5" />
                          <span>الرسائل: {u.messageCount ?? 0}</span>
                        </span>
                      </div>

                      <div className="pt-1 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                          <span>التسجيل: {joinedDate}</span>
                          <span aria-hidden="true">·</span>
                          <span>آخر ظهور: {lastActive}</span>
                          <span aria-hidden="true">·</span>
                          <span>{ADMIN_MODEL_LABELS[u.preferredModel] || u.preferredModel}</span>
                        </div>
                        {supportThreads.some((t) => t.id === u.uid) && (
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedThreadId(u.uid);
                              setAdminSection('chats');
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#EEF0FF] dark:bg-indigo-950/70 text-[#5028E0] dark:text-indigo-300 font-bold hover:brightness-95 transition-all"
                          >
                            <MessageSquare className="w-3 h-3" />
                            <span>فتح الدعم</span>
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : adminSection === 'feedback' ? (
        <div className="flex-1 overflow-y-auto space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex flex-wrap items-center gap-2">
              {(
                [
                  { id: 'all', label: 'الكل' },
                  { id: 'suggestion', label: 'الاقتراحات' },
                  { id: 'complaint', label: 'الشكاوي' },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setFeedbackFilter(f.id)}
                  className={`px-3 py-1.5 rounded-lg border transition-colors ${
                    feedbackFilter === f.id
                      ? 'bg-[#5028E0] border-[#5028E0] text-white font-semibold'
                      : 'border-indigo-100 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>

            <div className="relative flex-1 min-w-[200px] max-w-xs">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={feedbackSearch}
                onChange={(e) => setFeedbackSearch(e.target.value)}
                placeholder="بحث بالاسم أو العنوان أو التفاصيل..."
                className="w-full pr-8 pl-3 py-1.5 text-xs rounded-xl bg-[#FAFBFD] dark:bg-slate-900 border border-indigo-100 dark:border-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
              />
            </div>
          </div>

          {filteredFeedback.length === 0 ? (
            <div className="py-16 text-center rounded-2xl border border-dashed border-indigo-200 dark:border-slate-700 text-xs text-slate-500">
              لا توجد اقتراحات أو شكاوى مطابقة حتى الآن.
            </div>
          ) : (
            filteredFeedback.map((entry) => {
              const st = FEEDBACK_STATUS_MAP[entry.status] || FEEDBACK_STATUS_MAP.new;
              const noteDraft = feedbackNoteDrafts[entry.id] ?? entry.adminNote;
              return (
                <div
                  key={entry.id}
                  className="p-5 rounded-2xl border border-indigo-100 dark:border-slate-800 bg-[#FAFBFD] dark:bg-slate-900/70 space-y-3"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span
                          className={`text-[11px] font-bold px-2 py-0.5 rounded-md ${
                            entry.type === 'complaint'
                              ? 'bg-rose-50 dark:bg-rose-950/50 text-rose-600 dark:text-rose-300'
                              : 'bg-indigo-50 dark:bg-indigo-950/50 text-[#5028E0] dark:text-indigo-300'
                          }`}
                        >
                          {entry.type === 'complaint' ? 'شكوى' : 'اقتراح'}
                        </span>
                        <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                          {entry.subject}
                        </h3>
                      </div>
                      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                        <span className="font-semibold text-slate-700 dark:text-slate-200">{entry.userName}</span>
                        <span>·</span>
                        <span dir="ltr">{entry.userEmail}</span>
                        <span>·</span>
                        <span className={`font-semibold ${st.cls}`}>{st.label}</span>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => void deleteFeedbackEntryAdmin(entry.id)}
                      className="p-2 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                      title="حذف"
                      aria-label="حذف"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>

                  <p className="p-3 rounded-xl bg-white dark:bg-slate-950 border border-indigo-100/80 dark:border-slate-800 text-xs sm:text-sm text-slate-800 dark:text-slate-200 whitespace-pre-wrap">
                    {entry.details}
                  </p>

                  {entry.attachmentKind === 'image' && entry.attachmentDataUrl && (
                    <img
                      src={entry.attachmentDataUrl}
                      alt={entry.attachmentName || 'صورة مرفقة'}
                      className="max-h-48 rounded-xl border border-indigo-100 dark:border-slate-700 object-cover"
                    />
                  )}
                  {entry.attachmentKind === 'file' && entry.attachmentDataUrl && (
                    <a
                      href={entry.attachmentDataUrl}
                      download={entry.attachmentName || 'attachment'}
                      className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-white dark:bg-slate-800 border border-indigo-100 dark:border-slate-700 text-xs font-semibold text-[#5028E0] dark:text-indigo-300"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>{entry.attachmentName || 'تحميل المرفق'}</span>
                    </a>
                  )}

                  <div className="space-y-2">
                    <textarea
                      rows={2}
                      value={noteDraft}
                      onChange={(e) =>
                        setFeedbackNoteDrafts((prev) => ({ ...prev, [entry.id]: e.target.value }))
                      }
                      placeholder="أضف تعليقاً أو رداً للطالب..."
                      className="w-full px-3.5 py-2 text-xs rounded-xl bg-white dark:bg-slate-950 border border-indigo-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 resize-none"
                    />
                    <div className="flex flex-wrap justify-end gap-2 text-xs">
                      <button
                        type="button"
                        disabled={savingId === entry.id}
                        onClick={() => void handleSaveFeedbackAdmin(entry, 'reviewed')}
                        className="px-3 py-1.5 rounded-lg border border-indigo-200 dark:border-slate-700 text-[#5028E0] dark:text-indigo-300 font-semibold"
                      >
                        تحديد كـ قيد المراجعة
                      </button>
                      <button
                        type="button"
                        disabled={savingId === entry.id}
                        onClick={() => void handleSaveFeedbackAdmin(entry, 'resolved')}
                        className="px-3.5 py-1.5 rounded-lg bg-[#5028E0] text-white font-semibold"
                      >
                        حفظ وإغلاق كـ تمت المعالجة
                      </button>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      ) : adminSection === 'ratings' ? (
        <div className="flex-1 overflow-y-auto space-y-4">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            {(
              [
                {
                  id: 'pending',
                  label: `بانتظار المراجعة (${platformRatings.filter((r) => r.status === 'pending').length})`,
                },
                {
                  id: 'approved',
                  label: `معتمدة ومنشورة (${platformRatings.filter((r) => r.status === 'approved').length})`,
                },
                {
                  id: 'rejected',
                  label: `مرفوضة (${platformRatings.filter((r) => r.status === 'rejected').length})`,
                },
                { id: 'all', label: `الكل (${platformRatings.length})` },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setRatingFilter(f.id)}
                className={`px-3 py-1.5 rounded-lg border transition-colors tabular-nums ${
                  ratingFilter === f.id
                    ? 'bg-[#5028E0] border-[#5028E0] text-white font-semibold'
                    : 'border-indigo-100 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          {filteredAdminRatings.length === 0 ? (
            <div className="py-16 text-center rounded-2xl border border-dashed border-indigo-200 dark:border-slate-700 text-xs text-slate-500">
              لا توجد تقييمات في هذا القسم حالياً.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {filteredAdminRatings.map((item) => {
                const noteVal = ratingNoteDrafts[item.id] ?? item.adminNote ?? '';
                return (
                  <div
                    key={item.id}
                    className="p-4 rounded-2xl border border-indigo-100 dark:border-slate-800 bg-[#FAFBFD] dark:bg-slate-900/70 space-y-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <UserAvatar
                          src={item.userPhotoURL}
                          name={item.userName}
                          sizeClass="w-8 h-8"
                          fallbackIcon={<UserIcon className="w-4 h-4" />}
                        />
                        <span className="text-xs font-bold text-slate-900 dark:text-white truncate">
                          {item.userName}
                        </span>
                        <div className="flex items-center gap-0.5">
                          {[1, 2, 3, 4, 5].map((s) => (
                            <Star
                              key={s}
                              className={`w-3.5 h-3.5 ${
                                s <= item.rating
                                  ? 'fill-amber-400 text-amber-400'
                                  : 'text-slate-300 dark:text-slate-700'
                              }`}
                            />
                          ))}
                        </div>
                        <span
                          className={`text-[11px] font-bold ${
                            item.status === 'approved'
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : item.status === 'rejected'
                                ? 'text-rose-600 dark:text-rose-400'
                                : 'text-amber-600 dark:text-amber-400'
                          }`}
                        >
                          {item.status === 'approved'
                            ? '· معتمد'
                            : item.status === 'rejected'
                              ? '· مرفوض'
                              : '· بانتظار المراجعة'}
                        </span>
                      </div>

                      <button
                        type="button"
                        onClick={() => void deletePlatformRatingAdmin(item.id)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600"
                        title="حذف التقييم"
                        aria-label="حذف التقييم"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    {item.comment && (
                      <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed whitespace-pre-wrap p-2.5 rounded-xl bg-white dark:bg-slate-950 border border-indigo-100/70 dark:border-slate-800">
                        {item.comment}
                      </p>
                    )}

                    <input
                      type="text"
                      value={noteVal}
                      onChange={(e) =>
                        setRatingNoteDrafts((prev) => ({ ...prev, [item.id]: e.target.value }))
                      }
                      maxLength={400}
                      placeholder="ملاحظة للطالب (اختياري، مثلاً سبب الرفض)..."
                      className="w-full px-3 py-1.5 text-xs rounded-xl bg-white dark:bg-slate-950 border border-indigo-200 dark:border-slate-700 text-slate-900 dark:text-slate-100"
                    />

                    <div className="flex flex-wrap justify-end gap-2 text-xs">
                      <button
                        type="button"
                        disabled={savingId === item.id || item.status === 'rejected'}
                        onClick={() => void handleModerateRating(item, 'rejected')}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-rose-200 dark:border-rose-800 text-rose-600 dark:text-rose-300 font-semibold disabled:opacity-50"
                      >
                        <XCircle className="w-3.5 h-3.5" />
                        <span>رفض</span>
                      </button>
                      <button
                        type="button"
                        disabled={savingId === item.id || item.status === 'approved'}
                        onClick={() => void handleModerateRating(item, 'approved')}
                        className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold disabled:opacity-50"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>اعتماد ونشر</span>
                      </button>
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
