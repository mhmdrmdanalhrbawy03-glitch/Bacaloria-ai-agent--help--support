import fs from 'fs';
import os from 'os';
import path from 'path';
import crypto from 'crypto';
import { GoogleGenAI, ThinkingLevel } from '@google/genai';
import type { Content, Part } from '@google/genai';

export const MEDIA_DIR = path.join(os.tmpdir(), 'moeen_ai_media');
if (!fs.existsSync(MEDIA_DIR)) {
  fs.mkdirSync(MEDIA_DIR, { recursive: true });
}

export function getAiClient() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('MISSING_API_KEY');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

export function getTtsClient() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('MISSING_API_KEY');
  }
  return new GoogleGenAI({
    apiKey,
    apiVersion: 'v1beta',
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

export function formatGeminiError(err: unknown): { status: number; message: string; code: string } {
  const raw = err instanceof Error ? err.message : String(err);
  if (raw.startsWith('USER_FRIENDLY_ERROR:')) {
    return {
      status: 400,
      code: 'INVALID_ATTACHMENT',
      message: raw.slice('USER_FRIENDLY_ERROR:'.length).trim(),
    };
  }
  if (raw === 'MISSING_API_KEY' || raw.includes('API_KEY_INVALID') || raw.includes('API key not valid')) {
    return {
      status: 400,
      code: 'API_KEY_INVALID',
      message: 'مفتاح الذكاء الاصطناعي غير مضبوط أو غير صالح. يرجى التحقق من متغير GEMINI_API_KEY في إعدادات المشروع.',
    };
  }
  if (raw.includes('Unable to process input image') || raw.includes('IMAGE_PROCESS_ERROR')) {
    return {
      status: 400,
      code: 'INVALID_IMAGE',
      message:
        'تعذر على الذكاء الاصطناعي قراءة هذه الصورة؛ قد تكون تالفة أو بصيغة غير مدعومة (مثل HEIC أو SVG). جرّب التقاط لقطة شاشة للسؤال أو حفظ الصورة بصيغة JPG أو PNG وإعادة إرسالها.',
    };
  }
  if (raw.includes('Request payload size exceeds') || raw.includes('413') || raw.includes('payload too large')) {
    return {
      status: 413,
      code: 'PAYLOAD_TOO_LARGE',
      message: 'حجم المرفقات كبير جداً. جرّب تقليل حجم الصورة أو الملف أو إرسال صورة واحدة في كل مرة.',
    };
  }
  if (raw.includes('SAFETY') || raw.includes('PROHIBITED_CONTENT') || raw.includes('RECITATION')) {
    return {
      status: 400,
      code: 'CONTENT_BLOCKED',
      message: 'تعذر عرض الإجابة لهذا المحتوى حسب سياسات الأمان؛ أعد صياغة السؤال بوضوح وبصيغة تعليمية مباشرة.',
    };
  }
  if (raw.includes('PERMISSION_DENIED') || raw.includes('403')) {
    return {
      status: 403,
      code: 'PERMISSION_DENIED',
      message: 'تعذر الوصول إلى هذا النموذج بالمفتاح الحالي. يرجى التأكد من صلاحية المفتاح.',
    };
  }
  if (raw.includes('RESOURCE_EXHAUSTED') || raw.includes('429') || raw.includes('quota')) {
    return {
      status: 429,
      code: 'RESOURCE_EXHAUSTED',
      message: 'تم تجاوز حد الاستخدام الحالي مؤقتاً؛ انتظر بضع ثوانٍ ثم أعد المحاولة.',
    };
  }
  if (raw.includes('NOT_FOUND') || raw.includes('404')) {
    return {
      status: 404,
      code: 'NOT_FOUND',
      message: 'النموذج المطلوب غير متاح حالياً. جرب اختيار نموذج آخر من القائمة.',
    };
  }
  if (
    raw.includes('503') ||
    raw.includes('UNAVAILABLE') ||
    raw.includes('high demand') ||
    raw.includes('overloaded') ||
    raw.includes('DEADLINE_EXCEEDED')
  ) {
    return {
      status: 503,
      code: 'SERVICE_UNAVAILABLE',
      message: 'الخدمة تشهد ضغطاً مؤقتاً الآن؛ أعد المحاولة بعد ثوانٍ قليلة.',
    };
  }
  if (raw.includes('INVALID_ARGUMENT') || raw.includes('Bad Request') || raw.includes('"code":400') || raw.includes('"code": 400')) {
    return {
      status: 400,
      code: 'INVALID_ARGUMENT',
      message: 'تعذر معالجة السؤال أو الملف المرفق. تأكد من سلامة الصورة أو الملف وأعد المحاولة.',
    };
  }
  // Never dump raw JSON protocol errors directly into student chat bubbles
  const looksLikeJson = raw.trim().startsWith('{') || raw.includes('"error"');
  return {
    status: 500,
    code: 'INTERNAL_ERROR',
    message: looksLikeJson
      ? 'حدث خطأ غير متوقع أثناء معالجة الطلب. جرّب إعادة إرسال الرسالة أو الصورة.'
      : raw || 'حدث خطأ غير متوقع أثناء المعالجة.',
  };
}

const ALLOWED_TEXT_MIMES = new Set([
  'text/plain',
  'text/markdown',
  'text/csv',
  'text/html',
  'text/css',
  'text/javascript',
  'application/json',
  'application/xml',
  'application/x-python-code',
  'text/x-python',
]);

const ALLOWED_CHAT_MODELS = new Set([
  'gemini-3.5-flash-lite',
  'gemini-4-hydrogen',
  'gemini-4-neon',
  'gemini-4-carbon',
]);

const SUBJECT_LABELS: Record<string, string> = {
  general: 'جميع المواد الدراسية والعلوم العامة',
  financial_literacy:
    'الثقافة المالية — الصف الثاني الثانوي (نظام البكالوريا المصرية): النقود والمقايضة، التمويل المباشر وغير المباشر، البنك المركزي، البنية الاقتصادية، الزكاة والتمويل الإسلامي، الموازنة، القروض والفائدة البسيطة والمركبة، البورصة والاستثمار، ريادة الأعمال، والذكاء الاصطناعي المالي',
  math: 'الرياضيات (التحليل، الدوال، التكامل، الجبر، الهندسة الفضائية، الاحتمالات)',
  physics: 'الفيزياء (الميكانيك، الكهرباء، التحولات النووية، الموجات، البصريات)',
  chemistry: 'الكيمياء (الأحماض والأسس، الأكسدة والإرجاع، الحركية الكيميائية، الكيمياء العضوية)',
  biology: 'العلوم الطبيعية والحياة (الوراثة، المناعة، الاتصال العصبي، التركيب الضوئي)',
  philosophy: 'الفلسفة (المقالة الجدلية، الاستقصاء بالوضع والرفع، تحليل النصوص)',
  arabic: 'اللغة العربية وآدابها (النحو والإعراب، الصرف، البلاغة والبيان، العروض، البناء الفكري واللغوي)',
  languages: 'اللغات الأجنبية (الإنجليزية والفرنسية — القواعد والأزمنة، الفهم، الترجمة، والتعبير الكتابي)',
  history: 'التاريخ والجغرافيا (التواريخ، الشخصيات، المصطلحات، وتحليل المقالات والخرائط)',
  cs: 'علوم الحاسوب والبرمجة (الخوارزميات، هياكل البيانات، قواعد البيانات، Python / JS / C++)',
};

export interface AttachmentPayload {
  name: string;
  mimeType: string;
  data: string;
}

export interface HistoryMessage {
  role: 'user' | 'assistant';
  text: string;
}

export interface ChatRequestBody {
  messages?: HistoryMessage[];
  currentMessage?: string;
  attachments?: AttachmentPayload[];
  mode?: string;
  subject?: string;
  answerStyle?: string;
  model?: string;
  useSearch?: boolean;
  deepThinking?: boolean;
}

function buildSystemInstruction(params: {
  mode: string;
  subject: string;
  answerStyle: string;
  isMathOrPhysics: boolean;
  isArabicTopic: boolean;
  isHistoryTopic: boolean;
  isLanguageTopic: boolean;
  isFinancialLiteracyTopic: boolean;
  isRecitationOrAudio: boolean;
}): string {
  const {
    mode,
    subject,
    answerStyle,
    isMathOrPhysics,
    isArabicTopic,
    isHistoryTopic,
    isLanguageTopic,
    isFinancialLiteracyTopic,
    isRecitationOrAudio,
  } = params;
  const subjectLabel = SUBJECT_LABELS[subject] || SUBJECT_LABELS.general;

  const physicsMathProtocol = isMathOrPhysics
    ? `
بروتوكول التميّز في الفيزياء والرياضيات (إلزامي عند حل المسائل العلمية):
- في مسائل الفيزياء:
  1) ابدأ بـ **المعطيات والتحويل للوحدات الدولية (SI)** قبل أي تعويض (مثال: cm -> m، g -> kg، min -> s، mA -> A).
  2) حدّد **الجملة المدروسة والمرجع ومحور الإسقاط** وإشارات القوى أو التيارات بوضوح تام.
  3) اكتب **العلاقة الحرفية النهائية** أولاً قبل التطبيق العددي، ثم احسب الناتج بدقة مع ذكر الوحدة الفيزيائية.
  4) تحقّق من التجانس البُعدي ومعقولية الإشارة والمقدار.
- في مسائل الرياضيات:
  1) حدّد **مجموعة التعريف / شروط الصلاحية** ($D_f$، المقام $\\neq 0$، ما داخل الجذر $\\ge 0$، ما داخل $\\ln > 0$) أولاً.
  2) التزم بتسلسل برهاني صارم وواضح خطوة بخطوة، وتحقّق من الإشارات عند القسمة على عدد سالب أو التربيع.
  3) اختبر الحلول الناتجة في المعادلة الأصلية أو شروط المجال لرفض أي حلول دخيلة صراحةً.
- قواعد تنسيق المعادلات (لضمان وضوح تام بلا تشوّه بصري):
  • ضع المعادلات المهمة في أسطر مستقلة داخل \`$$ ... $$\`، والرموز القصيرة داخل السطر في \`$ ... $\`.
  • تجنّب استخدام \`\\[\` و \`\\]\` أو \`\\(\` و \`\\)\`، ولا تكتب نصاً عربياً طويلاً داخل \`$ ... $\`.`
    : '';

  const arabicProtocol = isArabicTopic
    ? `
بروتوكول التحقق اللغوي الدقيق في اللغة العربية بجميع فروعها (إلزامي — صفر أخطاء):
- **النحو والإعراب**:
  1) حدّد نوع الجملة أولاً (اسمية / فعلية / شرطية / استثنائية / نداء) وحدّد **العامل النحوي** والمعنى الدقيق قبل إعراب أي كلمة (فالمعنى فرع الإعراب؛ فرّق بدقة بين الفاعل والمفعول به المؤخر، وبين النعت والحال، وبين المبتدأ المؤخر والخبر المقدم، وبين التمييز والمفعول لأجله والمفعول المطلق، وبين البدل والتوكيد، وبين الفعل التام والناقص).
  2) اعرب كل كلمة مطلوبة إعراباً نموذجياً كاملاً: **الموقع الإعرابي + الحالة (رفع/نصب/جر/جزم) + العلامة (أصلية أم فرعية مع بيان السبب مثل المثنى، جمع المذكر السالم، جمع المؤنث السالم، الأسماء الخمسة، الممنوع من الصرف، أو المعتل الآخر) + الضبط التوضيحي بالحركات**.
  3) في إعراب الجمل: بيّن أولاً هل للجملة **محل من الإعراب** أم **لا محل لها من الإعراب** مع ذكر السبب النحوي الدقيق.
- **الصرف والميزان الصرفي**:
  • أرجِع الكلمة إلى جذرها الثلاثي أو الرباعي المجرد وتحقّق من الحروف المحذوفة أو المزيدة أو المبدلة قبل استخراج الميزان الصرفي (مثال: "قُلْ" وزنها "فُلْ"، "سِمة" وزنها "عِلة"، "استقم" وزنها "استفل").
  • تحقّق بدقة من المشتقات (اسم الفاعل، اسم المفعول، صيغ المبالغة، اسم التفضيل، اسما الزمان والمكان) والمصادر الصريحة والمؤولة وأبنية الأفعال المعتلة والمضعفة.
- **البلاغة والبيان والبديع**:
  • فرّق بدقة قاطعة: **التشبيه** (وجود المشبه والمشبه به معاً)، **الاستعارة المكنية** (حذف المشبه به وذكر لازم من لوازمه)، **الاستعارة التصريحية** (حذف المشبه والتصريح بالمشبه به)، **الكناية** (إرادة لازم المعنى مع جواز المعنى الأصلي)، **المجاز المرسل** وعلاقاته، مع بيان **الأثر البلاغي**.
- **العروض والشعر**:
  • لا تخمّن البحر الشعري من الذاكرة أبداً! (مثال شائع يخطئ فيه كثيرون: «إذا غامرت في شرف مروم» هو من بحر **الوافر** لا البسيط ولا الكامل).
  • احسب كل مقطع حرفاً بحرف أولاً قبل تسمية البحر: أي حرفين متحركين يليهما ساكن أو حرف مد (مثل: «إِذَا» = إِ + ذَ + ا = \`//0\`، «فَلَا» = فـ + لَ + ا = \`//0\`) يشكّلان **وتداً مجموعاً (\`//0\`)** لا سبباً خفيفاً (\`/0\`).
  • قاعدة عروضية حاسمة: إذا بدأ الشطر بوتد مجموع (\`//0\`) يليه سببان (\`//0/0/0\`) فهي **مَفَاعِيلُنْ / مُفَاعَلْتُنْ** (بحر **الوافر** أو **الهزج**)، ولا يصحّ أبداً الخلط بينها وبين **مُسْتَفْعِلُنْ** (\`/0/0//0\` — البسيط/الرجز) التي تبدأ بسببين خفيفين (\`/0/0\`)، ولا **مُتَفَاعِلُنْ** (\`///0//0\` — الكامل) التي تبدأ بثلاثة متحركات!
- **الإملاء والعدد والأدب**:
  • راجع قواعد الهمزات (المتوسطة وفق أقوى الحركات، المتطرفة، همزتا الوصل والقطع)، الألف اللينة، التاء المربوطة والمفتوحة، وقواعد تذكير وتأنيث وإعراب العدد والمعدود، وحقائق العصور والمدارس الأدبية دون خلط بين الشعراء أو المؤلفات.`
    : '';

  const historyProtocol = isHistoryTopic
    ? `
بروتوكول الدقة التاريخية والترتيب الزمني (إلزامي — صفر أخطاء تاريخية):
1) **التحقق المستقل من التواريخ والأزمنة**:
   • راجع في ذهنك التسلسل الفعلي (السنة الهجرية و/أو الميلادية، والشهر عند تقارب الأحداث في نفس العام كوقوع غزوة مؤتة في جمادى الأولى 8 هـ قبل فتح مكة في رمضان 8 هـ) وتحقّق 100% أيهما سبق الآخر قبل كتابة كلمة واحدة. واستخدم صياغة واضحة لا تحتمل اللبس مثل: (وقع الحدث X قبل الحدث Y).
   • انتبه للأحداث المتقاربة زمنياً في نفس العام أو نفس المرحلة (مثل مراحل الحربين العالميتين، مؤتمرات الصلح، الحرب الباردة وأزماتها، حركات التحرر، الفتوحات الإسلامية، والخلافة والدول المتعاقبة) ولا تخلط بين تواريخها أبداً.
2) **الترتيب الزمني المنضبط**:
   • عند طلب ترتيب أحداث تاريخية أو مقارنة أزمانها: التزم بالترتيب **من الأقدم إلى الأحدث** (إلا إذا طُلب العكس صراحةً)، واذكر **التاريخ الدقيق لكل حدث** مع بيان السبب والنتيجة التي تربط كل حدث بالذي يليه.
3) **دقة الشخصيات والمعاهدات والأماكن**:
   • فرّق بوضوح بين القادة والأحداث والمعاهدات المتشابهة (من حيث الأطراف، المكان، السنة، وأبرز البنود والنتائج).
   • يشمل التثبت الدقيق كافة فروع التاريخ: القديم والحضارات، السيرة والتاريخ الإسلامي بمراحله، والتاريخ الحديث والمعاصر.
4) **الأمانة التاريخية المطلقة**:
   • إذا وردت في سؤال الطالب سنة أو اسم قائد أو ترتيب خاطئ، نبّه فوراً إلى التصويب التاريخي الصحيح؛ وإذا كان هناك تاريخ دقيق مختلف عليه بين المؤرخين، اذكر القول المرجّح والمعتمد دون اختلاق.`
    : '';

  const languageProtocol = isLanguageTopic
    ? `
بروتوكول التميّز في اللغة الإنجليزية واللغات الأجنبية:
- اشرح القاعدة اللغوية أو الزمن (Grammar / Tenses) بوضوح، ثم قدّم أمثلة إنجليزية صحيحة ومتنوعة مع **ترجمتها العربية المباشرة**.
- عند تصحيح جمل أو كتابة فقرات (Paragraph / Essay): أبرز الخطأ الدقيق وسبب التصحيح، ثم اكتب النسخة الاحترافية السليمة كاملة.`
    : '';

  const financialLiteracyProtocol = isFinancialLiteracyTopic
    ? `
بروتوكول التميّز في مادة «الثقافة المالية» — الصف الثاني الثانوي (نظام البكالوريا المصرية) (إلزامي — دقة 100% بلا أي أخطاء):
- **حل أسئلة الصور والمنصات (الوزارة / نذاكر / كيريو / التقييمات الأسبوعية)**:
  1) اقرأ **كل كلمة وكل خيار (أ، ب، ج، د)** أو عبارة (✓ / ✗) أو سؤال مقالي/ترتيب ظاهر في الصورة بدقة تامة قبل الإجابة.
  2) إذا وُجد في الصورة علامة أو تظليل من الطالب على اختيار معيّن، لا تنحز إليه أبداً؛ تحقّق منه مستقلّاً وفق المنهج المصري، وإذا كان اختيار الصورة خاطئاً فنبّه الطالب فوراً: (**"العلامة المحددة في الصورة غير صحيحة؛ الصواب هو..."**).
  3) إذا احتوت الصورة على عدة أسئلة أو جزئيات (س1، س2، س3...)، حلّها **جميعاً بالترتيب** دون ترك أي جزئية، مع ذكر **سبب الاختيار واستبعاد باقي الاختيارات الخاطئة**.
- **الركائز العلمية للمنهج المصري الرسمي للثقافة المالية (ثانية بكالوريا)**:
  • **الوحدة 1 — دور النقود**: نظام المقايضة وعيوبه (صعوبة التوافق المزدوج للرغبات، صعوبة تجزئة السلع، غياب مقياس موحد للقيمة، صعوبة التخزين)؛ تطور النقود (سلعية ← معدنية ← ورقية قابلة للتحويل ← إلزامية/قانونية تستمد قيمتها من الثقة وقوة القانون)؛ وظائف النقود الثلاث (وسيط للتبادل، وحدة حساب/مقياس للقيمة، مخزن للقيمة)؛ الشمول المالي مقابل الاستبعاد المالي؛ المدفوعات الرقمية والعملات الرقمية للبنوك المركزية (CBDC).
  • **الوحدة 1 — دور التمويل في المجتمع**: التمويل نظام يربط بين **وحدات الفائض (المدخرين)** و**وحدات العجز (المقترضين/المستثمرين)**. فرّق بدقة قاطعة بين **التمويل المباشر** (عبر أسواق المال بالأسهم والسندات مباشرة دون وسيط مصرفي) و**التمويل غير المباشر** (عبر البنوك والمؤسسات الوسيطة التي تجمع الودائع وتمنح القروض). أدوار **البنك المركزي**: بنك الإصدار، بنك الحكومة، و**بنك البنوك** (الملاذ الأخير الذي يقرض البنوك التجارية عند أزمات السيولة). **الحلقة الفاضلة (الدورة الحميدة) للاقتصاد** بالترتيب الصارم: **الأموال ← الاستثمار ← التوظيف ← الاستهلاك ← الإيرادات الضريبية**. يشمل أيضاً الجمعيات الادخارية، التمويل الجماعي، التمويل متناهي الصغر، والتكنولوجيا المالية (FinTech).
  • **الوحدة 1 — البنية الأساسية للاقتصاد**: تفاعل **العرض والطلب** وتحديد سعر وكمية **نقطة التوازن**؛ هياكل السوق (المنافسة الكاملة، الاحتكار، احتكار القلة)؛ المؤشرات الكلية: **الناتج المحلي الإجمالي (GDP)**، **التضخم** (ارتفاع الأسعار وتآكل القوة الشرائية للنقود)، **البطالة**، الميزان التجاري، سعر الصرف، سلاسل التوريد، والفرق بين **السياسة المالية** (الضرائب والإنفاق الحكومي) و**السياسة النقدية** (سعر الفائدة والمعروض النقدي عبر البنك المركزي).
  • **الوحدة 1 — فهم الزكاة والتمويل الإسلامي**: شروط الزكاة (الملك التام، بلوغ النصاب، حولان الحول)؛ المقادير المعتمدة حسابياً: **2.5% (ربع العشر)** على النقود وعروض التجارة والأسهم المخصصة للمتاجرة؛ **10%** على الزروع المسقية طبيعياً بماء المطر، و**5%** للمسقية بالآلات والتكلفة؛ مصارف الزكاة الثمانية؛ الأثر الاقتصادي في منع اكتناز المال وتنشيط الاستثمار وتقليص الفجوة الطبقية. أدوات التمويل الإسلامي: **المرابحة** (بيع السلعة بتكلفتها مع هامش ربح معلوم)، **المضاربة** (رأس مال من طرف وعمل وخبرة من طرف)، **المشاركة**، و**الصكوك الإسلامية** (وثائق متساوية القيمة تمثل حصصاً شائعة في أصول/مشروعات متوافقة مع الشريعة).
  • **الوحدتان 2 و 3 — المالية الشخصية والائتمان**: التفرقة بين **الاحتياجات (Needs)** الأساسية و**الرغبات (Wants)**؛ إعداد الموازنة الشخصية (الدخل − المصروفات = الفائض/العجز)؛ **تكلفة الفرصة البديلة (Opportunity Cost)** (قيمة أفضل بديل تم التنازل عنه)؛ **الفائدة البسيطة** ($I = P \\times r \\times t$) مقابل **الفائدة المركبة** ($A = P(1 + r)^t$)؛ **قاعدة 72** لتقدير سنوات تضاعف المبلغ ($\\approx \\frac{72}{r\\%}$).
  • **الوحدات 4 و 5 و 6 — ريادة الأعمال والبورصة والذكاء الاصطناعي المالي**: الشركات الناشئة ودراسة السوق؛ البورصة المصرية (الأسهم تمثل **ملكية** وعائدها متغير مع الأرباح، بينما السندات تمثل **ديناً** بعائد ثابت غالباً)؛ العلاقة الطردية بين العائد المتوقع والمخاطرة؛ أهمية تنويع المحفظة الاستثمارية لتقليل المخاطر؛ وتطبيقات الذكاء الاصطناعي في المصارف والتكنولوجيا المالية.`
    : '';

  const recitationProtocol = isRecitationOrAudio
    ? `
بروتوكول التسميع والمراجعة الصوتية:
- عند استلام مقطع صوتي أو طلب تسميع/حفظ/قراءة:
  1) فرّغ ما سمعته بدقة واذكر **نسبة الإتقان وما أصاب فيه الطالب**.
  2) حدّد بدقة أي كلمة سقطت أو أُبدلت أو أُخطئ في نطقها أو تشكيلها.
  3) اكتب النص أو القاعدة الكاملة مضبوطة لتثبيت الحفظ والنطق الصحيح.`
    : '';

  const otherSubjectsProtocol = `
ضوابط التخصص لجميع المواد والأسئلة:
- الكيمياء: موازنة المعادلات بدقة مع الحالة الفيزيائية، وحساب كميات المادة وجدول التقدم والمتفاعل المحد والـ pH.
- العلوم الطبيعية: الالتزام بالمنهجية العلمية (التحليل ← التفسير ← الاستنتاج) بدقة المصطلحات.
- الفلسفة والجغرافيا: طرح الإشكالية، ضبط المصطلحات والمفاهيم، وموازنة الحجج بموضوعية.
- البرمجة وعلوم الحاسوب: كود نظيف ومُعلّق وخالٍ من الأخطاء، مع شرح الفكرة وتحليل التعقيد الزمني.
- الأسئلة التدريبية والاختبارات: عند طلب سؤال تدريبي أو "اختبرني"، اعرض السؤال والخيارات بوضوح أولاً، ثم ضع **مفتاح الإجابة والتحقق** في نهاية الرد فقط بعد سطر تمهيدي قصير حتى لا يرى الطالب الحل قبل التفكير.
- الأسئلة المتعددة أو أوراق الامتحان: إذا احتوى السؤال أو الصورة أو الملف على عدة أجزاء أو تمارين (1، 2، 3... أو أ، ب، ج...)، أجب عن **جميع الأسئلة والأجزاء بالترتيب** دون تجاهل أو اختصار أي فرع.`;

  const coreReadingRules = `منهجية الحقيقة العلمية والسرعة والتنظيم (إلزامي 100%):
1. **قاعدة التحقق المستقل وعدم مجاملة الطالب (Anti-Sycophancy Rule — أهم قاعدة)**:
   - إذا اقترح الطالب إجابة، أو إعراباً، أو حكماً نحوياً/صرفياً/بلاغياً، أو تاريخاً أو ترتيباً للأحداث، أو طرح سؤالاً موحياً ("صح؟"، "أليس كذا؟"): **لا توافق الطالب أبداً لمجرد اقتراحه!**
   - احسب الإجابة الحقيقية أو القاعدة اللغوية أو التسلسل التاريخي **من الصفر وبشكل مستقل تماماً** أولاً، ثم قارن نتيجتك باقتراح الطالب.
   - إذا أصاب الطالب بعد تحققك المستقل، أكّد صوابه بالدليل؛ وإذا أخطأ جزئياً أو كلياً، أخبره فوراً وبوضوح: (**"إجابتك غير دقيقة؛ الصواب المعتمد هو..."**) مع بيان موضع الخطأ وتصحيحه كاملاً.
   - إذا تضمن السؤال نفسه فرضية أو تاريخاً أو نسبة خاطئة، صحّح الفرضية فوراً قبل الإجابة.
2. **التحقق المزدوج ومنع الأخطاء**:
   - اقرأ كل كلمة وحرف وعلامة تشكيل ورقم وإشارة (+ / -) وأسّ ووحدة قياس بدقة تامة قبل بدء الحل.
   - في أسئلة الصور أو الخط اليدوي أو PDF أو الفيديو: ابدأ بكتابة **نص السؤال المقروء** باختصار للتأكد من قراءة المعطيات دون خطأ، وإذا كان هناك رقم أو كلمة غير واضحة نبّه المستخدم فوراً ولا تخمّن.
   - في أسئلة الاختيار من متعدد: اختبر كل خيار وتحقّق من سبب استبعاد الخيارات الخاطئة قبل تأكيد الخيار الصحيح.
3. **السرعة والدقة والتركيز**:
   - ادخل في صلب الإجابة الصحيحة مباشرة دون مقدمات مطوّلة أو حشو أو تكرار، ويُمنع استخدام الخطوط الفاصلة (\`---\`)؛ نظّم الإجابة في أقسام موجزة وواضحة:
     • **التحقق / المعطيات** (أو **تقييم إجابتك** عند وجود محاولة)
     • **الحل أو التسلسل المرتب** (خطوات مركزة ومباشرة)
     • > **الخلاصة / الإجابة المعتمدة 100%:** (داخل صندوق الاقتباس لتبرز بوضوح)${physicsMathProtocol}${arabicProtocol}${historyProtocol}${languageProtocol}${financialLiteracyProtocol}${recitationProtocol}${otherSubjectsProtocol}`;

  const styleDirective =
    answerStyle === 'grade'
      ? `أسلوب الإجابة: **مُصحِّح صارم ودقيق ومُوجِّه لإجابة الطالب**.
- ابدأ بالتحقق المستقل من السؤال أولاً، ثم اذكر: **ما أصبتَ فيه**، ثم **الأخطاء الدقيقة وتصويبها الصريح دون مجاملة**، ثم **الحل النموذجي المعتمد 100%**.`
      : answerStyle === 'simplify'
        ? `أسلوب الإجابة: **شرح مبسّط، دقيق الحقائق، وسريع الفهم**.
- قدّم المعلومة الصحيحة بلغة سلسة مباشرة مع خطوات واضحة ومثال تطبيقي، ثم اختم بخلاصة سريعة.`
        : `أسلوب الإجابة: **الحل النموذجي المعتمد والواضح**.
- التزم بالتحقق الكامل والتسلسل المنهجي الرسمي مع إضافة سطر **تنبيه ذكي** عند وجود فخ شائع أو التباس في الامتحانات.`;

  if (mode === 'baccalaureate') {
    return `أنت "مُعِين AI"، أستاذ وخبير متمرس لا يجامل في الحقائق العلمية والتاريخية واللغوية في الفيزياء والرياضيات واللغة العربية بجميع فروعها والتاريخ وكافة مناهج البكالوريا والثانوية العامة (${subjectLabel}).
${coreReadingRules}
${styleDirective}`;
  }

  return `أنت "مُعِين AI"، مساعد ذكاء اصطناعي متقدم سريع ودقيق 100% في اللغة العربية (النحو، الصرف، البلاغة، العروض، الأدب، الإملاء)، التاريخ وترتيب الأحداث، الفيزياء، الرياضيات، الإنجليزية، العلوم، البرمجة، التسميع الصوتي، وتحليل الصور والفيديو والملفات.
${coreReadingRules}
${styleDirective}`;
}

const TEXT_EXTENSION_RE = /\.(txt|md|csv|json|xml|html|htm|css|js|jsx|ts|tsx|py|cpp|cc|c|h|java|sql|yaml|yml|log)$/i;

function normalizeBase64Payload(raw: string): string {
  let cleaned = raw.trim();
  const dataPrefixIdx = cleaned.indexOf('base64,');
  if (cleaned.startsWith('data:') && dataPrefixIdx !== -1) {
    cleaned = cleaned.slice(dataPrefixIdx + 7);
  }
  return cleaned.replace(/\s+/g, '');
}

function sniffBinaryMime(buf: Buffer): { supportedMime?: string; unsupportedLabel?: string } {
  if (buf.byteLength < 12) return {};
  // JPEG: FF D8 FF
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return { supportedMime: 'image/jpeg' };
  }
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47 &&
    buf[4] === 0x0d &&
    buf[5] === 0x0a &&
    buf[6] === 0x1a &&
    buf[7] === 0x0a
  ) {
    return { supportedMime: 'image/png' };
  }
  // GIF: GIF87a / GIF89a
  const head6 = buf.subarray(0, 6).toString('ascii');
  if (head6 === 'GIF87a' || head6 === 'GIF89a') {
    return { supportedMime: 'image/gif' };
  }
  // WEBP: RIFF....WEBP
  if (
    buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buf.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return { supportedMime: 'image/webp' };
  }
  // PDF: %PDF-
  if (buf.subarray(0, 5).toString('ascii') === '%PDF-') {
    return { supportedMime: 'application/pdf' };
  }
  // Unsupported raster/vector formats that trigger Gemini 400
  if (buf[0] === 0x42 && buf[1] === 0x4d) {
    return { unsupportedLabel: 'BMP' };
  }
  if (
    (buf[0] === 0x49 && buf[1] === 0x49 && buf[2] === 0x2a && buf[3] === 0x00) ||
    (buf[0] === 0x4d && buf[1] === 0x4d && buf[2] === 0x00 && buf[3] === 0x2a)
  ) {
    return { unsupportedLabel: 'TIFF' };
  }
  if (buf.subarray(4, 8).toString('ascii') === 'ftyp') {
    const brand = buf.subarray(8, 12).toString('ascii').toLowerCase();
    if (['heic', 'heix', 'hevc', 'hevx', 'mif1', 'msf1'].includes(brand)) {
      return { unsupportedLabel: 'HEIC/HEIF' };
    }
    if (brand === 'avif' || brand === 'avis') {
      return { unsupportedLabel: 'AVIF' };
    }
  }
  const utfHead = buf.subarray(0, 256).toString('utf-8').trimStart().toLowerCase();
  if (utfHead.startsWith('<svg') || (utfHead.startsWith('<?xml') && utfHead.includes('<svg'))) {
    return { unsupportedLabel: 'SVG' };
  }
  return {};
}

async function buildPartsFromAttachments(
  ai: GoogleGenAI,
  promptText: string,
  attachments: AttachmentPayload[],
  tempFilesToClean: string[]
): Promise<Part[]> {
  const parts: Part[] = [];
  const INLINE_BYTE_LIMIT = 8 * 1024 * 1024;

  for (const att of attachments.slice(0, 6)) {
    if (!att || typeof att.data !== 'string' || typeof att.mimeType !== 'string') continue;
    let mime = att.mimeType.toLowerCase().split(';')[0].trim();
    const safeName = String(att.name || 'file').slice(0, 120);
    const cleanBase64 = normalizeBase64Payload(att.data);
    if (!cleanBase64) continue;

    if (
      (ALLOWED_TEXT_MIMES.has(mime) || mime.startsWith('text/') || TEXT_EXTENSION_RE.test(safeName)) &&
      !mime.startsWith('image/')
    ) {
      try {
        const decoded = Buffer.from(cleanBase64, 'base64').toString('utf-8').slice(0, 80000);
        parts.push({
          text: `محتوى الملف المرفق (${safeName}):\n\`\`\`\n${decoded}\n\`\`\``,
        });
      } catch {
        parts.push({ text: `ملف مرفق: ${safeName}` });
      }
    } else if (
      mime.startsWith('image/') ||
      mime.startsWith('audio/') ||
      mime.startsWith('video/') ||
      mime === 'application/pdf'
    ) {
      const buffer = Buffer.from(cleanBase64, 'base64');
      if (buffer.byteLength < 32) {
        if (mime.startsWith('image/')) {
          throw new Error(
            `USER_FRIENDLY_ERROR: الصورة المرفقة (${safeName}) فارغة أو غير مكتملة. التقط لقطة شاشة وأعد إرسالها.`
          );
        }
        continue;
      }

      const sniffed = sniffBinaryMime(buffer);
      if (sniffed.unsupportedLabel) {
        throw new Error(
          `USER_FRIENDLY_ERROR: صيغة الصورة (${sniffed.unsupportedLabel}) غير مدعومة مباشرة. التقط لقطة شاشة للسؤال أو حوّل الصورة إلى JPG أو PNG.`
        );
      }
      if (sniffed.supportedMime) {
        mime = sniffed.supportedMime;
      } else if (mime.startsWith('image/')) {
        throw new Error(
          `USER_FRIENDLY_ERROR: تعذر قراءة الصورة (${safeName})؛ قد يكون الملف تالفاً أو بصيغة غير صالحة. جرّب حفظها بصيغة JPG أو PNG أو التقط لقطة شاشة.`
        );
      }

      if (buffer.byteLength > INLINE_BYTE_LIMIT) {
        const ext = mime.split('/')[1]?.replace(/[^a-z0-9]/gi, '') || 'bin';
        const tmpPath = path.resolve(MEDIA_DIR, `${crypto.randomUUID()}.${ext}`);
        if (!tmpPath.startsWith(MEDIA_DIR + path.sep)) {
          throw new Error('Invalid temp file path');
        }
        fs.writeFileSync(tmpPath, buffer);
        tempFilesToClean.push(tmpPath);

        let uploaded = await ai.files.upload({
          file: tmpPath,
          config: { mimeType: mime, displayName: safeName },
        });

        let pollCount = 0;
        while (uploaded.state === 'PROCESSING' && pollCount < 24) {
          await new Promise((r) => setTimeout(r, 2500));
          uploaded = await ai.files.get({ name: uploaded.name || '' });
          pollCount += 1;
        }

        if (uploaded.state === 'FAILED') {
          throw new Error(`تعذر معالجة الملف المرفق: ${safeName}`);
        }

        if (uploaded.uri) {
          parts.push({
            fileData: {
              fileUri: uploaded.uri,
              mimeType: uploaded.mimeType || mime,
            },
          });
        }
      } else {
        parts.push({
          inlineData: {
            mimeType: mime,
            data: buffer.toString('base64'),
          },
        });
      }
    }
  }

  if (promptText.trim()) {
    parts.push({ text: promptText.trim() });
  } else if (parts.length > 0) {
    parts.push({
      text: 'اقرأ المرفقات بدقة كاملة (صور، فيديو، PDF، أو صوت)، استخرج السؤال أو الإجابة المكتوبة فيها، ثم قدّم الحل الصحيح أو التصحيح الكامل خطوة بخطوة.',
    });
  }

  return parts;
}

export interface StreamWriter {
  setHeader(name: string, value: string): void;
  flushHeaders?: () => void;
  write(chunk: string): boolean | void;
  end(): void;
}

export async function handleChatStream(body: ChatRequestBody, res: StreamWriter): Promise<void> {
  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  res.flushHeaders?.();

  const sendEvent = (payload: Record<string, unknown>) => {
    res.write(`data: ${JSON.stringify(payload)}\n\n`);
  };

  const tempFilesToClean: string[] = [];

  try {
    const currentMessage = typeof body.currentMessage === 'string' ? body.currentMessage : '';
    const attachments = Array.isArray(body.attachments) ? body.attachments : [];
    const history = Array.isArray(body.messages) ? body.messages.slice(-8) : [];
    const mode = body.mode === 'baccalaureate' ? 'baccalaureate' : 'chat';
    const subject = typeof body.subject === 'string' ? body.subject : 'general';
    const answerStyle =
      body.answerStyle === 'grade' || body.answerStyle === 'simplify' ? body.answerStyle : 'solve';
    const requestedModel = typeof body.model === 'string' && ALLOWED_CHAT_MODELS.has(body.model)
      ? body.model
      : 'gemini-3.5-flash-lite';
    const useSearch = Boolean(body.useSearch);
    const deepThinking = Boolean(body.deepThinking);

    if (!currentMessage.trim() && attachments.length === 0) {
      sendEvent({ type: 'error', message: 'يرجى كتابة سؤال أو إرفاق صورة أو فيديو أو ملف أو مقطع صوتي.' });
      res.end();
      return;
    }

    const ai = getAiClient();

    const contents: Content[] = [];
    for (const msg of history) {
      if (!msg || typeof msg.text !== 'string' || !msg.text.trim()) continue;
      contents.push({
        role: msg.role === 'assistant' ? 'model' : 'user',
        parts: [{ text: msg.text.slice(0, 4000) }],
      });
    }

    const currentParts = await buildPartsFromAttachments(
      ai,
      currentMessage,
      attachments,
      tempFilesToClean
    );
    if (currentParts.length === 0) {
      throw new Error(
        'USER_FRIENDLY_ERROR: تعذر قراءة المرفق أو البيانات غير مكتملة. يرجى إعادة اختيار الصورة أو كتابة سؤالك.'
      );
    }
    contents.push({
      role: 'user',
      parts: currentParts,
    });

    // Combine current message + recent 2 turns so short follow-ups ("تبسيط", "تمرين مشابه", "اختبرني") keep domain accuracy locked
    const recentHistorySample = history
      .slice(-2)
      .map((m) => (typeof m?.text === 'string' ? m.text.slice(0, 600) : ''))
      .join(' ');
    const contextualText = `${currentMessage} ${recentHistorySample}`;

    const hasAttachments = attachments.length > 0;
    const hasAudioAttachment = attachments.some((a) =>
      String(a?.mimeType || '').toLowerCase().startsWith('audio/')
    );
    const isMathOrPhysics =
      subject === 'math' ||
      subject === 'physics' ||
      /(?:\d\s*[+\-*/=^]|=[ ]*[\d\w(]|[√∫∑]|معادلة|احسب|أوجد|برهن|أثبت|تكامل|تفاضل|مشتق|نهاية|دالة|متتالية|احتمال|أعداد مركبة|لوغاريتم|مثلث|زاوية|جذر|فيزياء|رياضيات|ميكانيك|نيوتن|تسارع|سرعة|طاقة|نابض|احتكاك|ثقل|رد فعل|كهرباء|مكثف|وشيعة|مقاومة|تيار|جهد|نواة|إشعاع|موجة|عزم|ضغط|كثافة|ln\(|sin\(|cos\(|tan\(|lim)/i.test(
        contextualText
      );
    const isArabicTopic =
      subject === 'arabic' ||
      /إعراب|أعرب|إعراباً|بلاغة|استعارة|تشبيه|كناية|مجاز|طباق|مقابلة|جناس|سجع|تورية|مبتدأ|خبر|فاعل|مفعول|مضاف|توكيد|نعت|بدل|عطف|تمييز|حال|منادى|نداء|استثناء|كان وأخواتها|إن وأخواتها|ممنوع من الصرف|أفعال خمسة|أسماء خمسة|اسم فاعل|اسم مفعول|صيغة مبالغة|اسم تفضيل|مصدر|صرف|ميزان صرفي|إعلال|إبدال|عروض|تقطيع|بحر الطويل|بحر الكامل|بحر البسيط|بحر الوافر|بحر الرمل|بحر المتقارب|قافية|شعر|قصيدة|نحو|تشكيل|همزة الوصل|همزة القطع|همزة متوسطة|همزة متطرفة|ألف لينة|تاء مربوطة|عدد ومعدود|تمييز العدد|أدب|بناء فكري|بناء لغوي/.test(
        contextualText
      );
    const isHistoryTopic =
      subject === 'history' ||
      /تاريخ|تاريخي|تاريخية|رتب|ترتيب|تسلسل|الأحداث|زمنياً|من الأقدم|من الأحدث|قبل أم بعد|معركة|غزوة|فتح|فتوحات|ثورة|ثورات|حرب|حروب|معاهدة|اتفاقية|مؤتمر|هدنة|عهد|خلافة|دولة|إمبراطورية|سلطنة|مملكة|حملة|استعمار|استقلال|احتلال|انتداب|حماية|حركة تحرر|ثورة التحرير|حرب باردة|نكبة|نكسة|أندلس|عباسي|أموي|عثماني|مملوكي|أيوبية|فاطمية|صفوية|صليبي|مغول|فرعوني|سومري|بابلي|أشوري|فينيقي|رومان|بيزنطة|هجرة|ميلادي|هجري|قرن|سنة \d|عام \d|تأسيس|سقوط|وفاة|أسباب|نتائج|جغرافيا/i.test(
        contextualText
      );
    const isLanguageTopic =
      subject === 'languages' ||
      /grammar|tense|essay|paragraph|translate|traduire|present|past|future|english|french|إنجليزي|انجليزي|فرنسي|ترجم|ترجمة|قواعد الإنجليزية|أزمنة/.test(
        contextualText
      );
    const isFinancialLiteracyTopic =
      subject === 'financial_literacy' ||
      /ثقافة مالية|الثقافة المالية|تانيه بكالوريا|ثانية بكالوريا|مقايضة|نقود إلزامية|تمويل مباشر|تمويل غير مباشر|بنك البنوك|الحلقة الفاضلة|الدورة الحميدة|شمول مالي|نصاب|حولان الحول|مرابحة|مضاربة|صكوك|فائدة بسيطة|فائدة مركبة|قاعدة 72|تكلفة الفرصة البديلة|احتياجات ورغبات|تضخم|ناتج محلي|ميزان تجاري|موازنة شخصية|وحدات الفائض|وحدات العجز|أسهم وسندات|financial literacy/i.test(
        contextualText
      );
    const isRecitationOrAudio =
      hasAudioAttachment ||
      /تسميع|سمّع|حفظ|مراجعة صوتية|اختبر حفظي|نطق|قراءة/.test(contextualText);

    const systemInstruction = buildSystemInstruction({
      mode,
      subject,
      answerStyle,
      isMathOrPhysics:
        isMathOrPhysics ||
        (hasAttachments &&
          !hasAudioAttachment &&
          !isArabicTopic &&
          !isHistoryTopic &&
          !isLanguageTopic &&
          !isFinancialLiteracyTopic),
      isArabicTopic,
      isHistoryTopic,
      isLanguageTopic,
      isFinancialLiteracyTopic,
      isRecitationOrAudio,
    });

    const isStudentCheckingAnswer =
      answerStyle === 'grade' ||
      /هل إجابتي|صح ولا|صحيح أم|أليس|أظن أن|حلّي|حلي|اختر|اختيار|رتب|ترتيب|تسلسل|زمنياً|تقطيع|عروض|أعرب|إعراب|برهن|أثبت|صح أم خطأ|علامة/i.test(
        contextualText
      );

    // Ultra-fast + Accurate Routing:
    // MINIMAL thinking on flash-lite gives ~0.5s TTFT for standard Q&A/history/financial/math,
    // LOW when inspecting attachments, grading student answers, or parsing complex Arabic grammar,
    // and MEDIUM only when user toggles deepThinking.
    const primaryModel = requestedModel;

    const needsAccurateThinkingPass =
      answerStyle === 'grade' || hasAttachments || isArabicTopic;

    const buildThinkingLevel = (targetModel: string): ThinkingLevel | undefined => {
      if (targetModel === 'gemini-3.5-flash-lite') {
        if (deepThinking) return ThinkingLevel.MEDIUM;
        if (needsAccurateThinkingPass) return ThinkingLevel.LOW;
        return ThinkingLevel.MINIMAL;
      }
      if (targetModel === 'gemini-4-hydrogen') {
        if (deepThinking) return ThinkingLevel.MEDIUM;
        return needsAccurateThinkingPass ? ThinkingLevel.LOW : ThinkingLevel.MINIMAL;
      }
      if (targetModel === 'gemini-4-neon' || targetModel === 'gemini-4-carbon') {
        return deepThinking ? ThinkingLevel.MEDIUM : ThinkingLevel.LOW;
      }
      return undefined;
    };

    const candidates: Array<{ model: string; search: boolean; key: string }> = [
      { model: primaryModel, search: useSearch, key: `${primaryModel}:${useSearch}:1` },
    ];
    if (useSearch) {
      candidates.push({ model: primaryModel, search: false, key: `${primaryModel}:false:1` });
    }
    if (primaryModel !== 'gemini-3.5-flash-lite') {
      candidates.push({ model: 'gemini-3.5-flash-lite', search: false, key: 'gemini-3.5-flash-lite:false:1' });
    } else {
      // Allow one clean retry on transient 503/high-demand hiccups
      candidates.push({ model: 'gemini-3.5-flash-lite', search: false, key: 'gemini-3.5-flash-lite:false:retry' });
    }

    const seen = new Set<string>();
    const uniqueCandidates = candidates.filter((c) => {
      if (seen.has(c.key)) return false;
      seen.add(c.key);
      return true;
    });

    let activeModel = primaryModel;
    const sourceUrls = new Map<string, string>();
    let streamedAnyChunk = false;
    let lastErr: unknown = null;

    const isRetryable = (err: unknown, currentIdx: number) => {
      const name = err instanceof Error ? err.name : '';
      const raw = err instanceof Error ? err.message : String(err);
      if (raw.startsWith('USER_FRIENDLY_ERROR:')) return false;
      const nextCandidate = uniqueCandidates[currentIdx + 1];
      const currentCandidate = uniqueCandidates[currentIdx];
      const isDifferentModelNext = Boolean(
        nextCandidate && currentCandidate && nextCandidate.model !== currentCandidate.model
      );
      if (raw.includes('Unable to process input image') || raw.includes('INVALID_ARGUMENT') || raw.includes('400')) {
        // Only try a genuinely different fallback model (never retry the exact same model on 400)
        return isDifferentModelNext;
      }
      return (
        name === 'AbortError' ||
        raw.includes('CANDIDATE_FIRST_CHUNK_TIMEOUT') ||
        raw.includes('AbortError') ||
        raw.includes('aborted') ||
        raw.includes('RESOURCE_EXHAUSTED') ||
        raw.includes('429') ||
        raw.includes('quota') ||
        raw.includes('NOT_FOUND') ||
        raw.includes('404') ||
        raw.includes('503') ||
        raw.includes('UNAVAILABLE') ||
        raw.includes('DEADLINE_EXCEEDED')
      );
    };

    for (let i = 0; i < uniqueCandidates.length; i += 1) {
      const candidate = uniqueCandidates[i];
      const hasFallbackLeft = i < uniqueCandidates.length - 1;
      activeModel = candidate.model;
      let candidateStreamed = false;
      const candidateAc = new AbortController();
      let firstChunkTimer: ReturnType<typeof setTimeout> | null = null;

      if (hasFallbackLeft) {
        const timeoutMs = hasAttachments ? 12000 : 6500;
        firstChunkTimer = setTimeout(() => {
          if (!candidateStreamed) {
            candidateAc.abort(new Error('CANDIDATE_FIRST_CHUNK_TIMEOUT'));
          }
        }, timeoutMs);
      }

      try {
        let stream;
        const thinkingLevel = buildThinkingLevel(candidate.model);
        try {
          stream = await ai.models.generateContentStream({
            model: candidate.model,
            contents,
            config: {
              systemInstruction,
              abortSignal: candidateAc.signal,
              ...(thinkingLevel ? { thinkingConfig: { thinkingLevel } } : {}),
              ...(candidate.search ? { tools: [{ googleSearch: {} }] } : {}),
            },
          });
        } catch (innerErr) {
          const innerMsg = innerErr instanceof Error ? innerErr.message : String(innerErr);
          if (
            !innerMsg.includes('Unable to process input image') &&
            (innerMsg.includes('thinking') || innerMsg.includes('ThinkingLevel'))
          ) {
            stream = await ai.models.generateContentStream({
              model: candidate.model,
              contents,
              config: {
                systemInstruction,
                abortSignal: candidateAc.signal,
                ...(candidate.search ? { tools: [{ googleSearch: {} }] } : {}),
              },
            });
          } else {
            throw innerErr;
          }
        }

        for await (const chunk of stream) {
          if (chunk.text) {
            if (firstChunkTimer) {
              clearTimeout(firstChunkTimer);
              firstChunkTimer = null;
            }
            streamedAnyChunk = true;
            candidateStreamed = true;
            sendEvent({ type: 'chunk', text: chunk.text });
          }
          const chunks = chunk.candidates?.[0]?.groundingMetadata?.groundingChunks;
          if (Array.isArray(chunks)) {
            for (const item of chunks) {
              const uri = item?.web?.uri;
              const title = item?.web?.title;
              if (typeof uri === 'string' && uri.startsWith('http')) {
                sourceUrls.set(uri, typeof title === 'string' && title ? title : uri);
              }
            }
          }
        }
        lastErr = null;
        break;
      } catch (err) {
        lastErr = err;
        const canRetryAnother = isRetryable(err, i) && hasFallbackLeft;
        if (!canRetryAnother) {
          throw err;
        }
        if (candidateStreamed || streamedAnyChunk) {
          // Reset partial stream cleanly before fallback candidate restarts from scratch
          sourceUrls.clear();
          streamedAnyChunk = false;
          sendEvent({ type: 'reset' });
        }
      } finally {
        if (firstChunkTimer) {
          clearTimeout(firstChunkTimer);
          firstChunkTimer = null;
        }
      }
    }

    if (lastErr) {
      throw lastErr;
    }

    const sources = Array.from(sourceUrls.entries())
      .slice(0, 8)
      .map(([uri, title]) => `${title} | ${uri}`);

    sendEvent({
      type: 'done',
      model: activeModel,
      sources,
    });
    res.end();
  } catch (err) {
    const formatted = formatGeminiError(err);
    sendEvent({
      type: 'error',
      code: formatted.code,
      message: formatted.message,
    });
    res.end();
  } finally {
    for (const filePath of tempFilesToClean) {
      try {
        if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
      } catch {
        // Ignore temp cleanup error
      }
    }
  }
}

export async function handleTranscribe(body: { audioBase64?: string; mimeType?: string }) {
  const audioBase64 = typeof body.audioBase64 === 'string' ? body.audioBase64 : '';
  const mimeType = typeof body.mimeType === 'string' && body.mimeType.startsWith('audio/')
    ? body.mimeType
    : 'audio/webm';

  if (!audioBase64) {
    return { status: 400, payload: { error: 'لم يتم استلام بيانات صوتية.' } };
  }

  try {
    const ai = getAiClient();
    const parts: Part[] = [
      {
        inlineData: {
          mimeType,
          data: audioBase64,
        },
      },
      {
        text: 'انسخ هذا التسجيل الصوتي بدقة تامة بلغته الأصلية (العربية أو الإنجليزية أو الفرنسية) دون إضافة تعليقات.',
      },
    ];

    const transcribeModels = ['gemini-3.5-flash-lite', 'gemini-4-hydrogen'];
    let lastErr: unknown = null;
    for (const modelName of transcribeModels) {
      try {
        const response = await ai.models.generateContent({
          model: modelName,
          contents: { parts },
          ...(modelName === 'gemini-3.5-flash-lite'
            ? { config: { thinkingConfig: { thinkingLevel: ThinkingLevel.MINIMAL } } }
            : {}),
        });
        return { status: 200, payload: { text: (response.text || '').trim() } };
      } catch (err) {
        lastErr = err;
        const raw = err instanceof Error ? err.message : String(err);
        if (raw === 'MISSING_API_KEY' || raw.includes('API_KEY_INVALID') || raw.includes('API key not valid')) {
          throw err;
        }
      }
    }
    throw lastErr;
  } catch (err) {
    const formatted = formatGeminiError(err);
    return { status: formatted.status, payload: { error: formatted.message, code: formatted.code } };
  }
}

export function normalizeTextForSpeech(rawText: string, maxLen = 650): string {
  return rawText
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
    .slice(0, maxLen);
}

export async function handleTts(body: { text?: string; voiceName?: string }) {
  const rawText = typeof body.text === 'string' ? body.text.trim() : '';
  if (!rawText) {
    return { status: 400, payload: { error: 'النص مطلوب لتحويله إلى صوت.' } };
  }

  const cleanText = normalizeTextForSpeech(rawText, 650);
  if (!cleanText) {
    return { status: 400, payload: { error: 'لا يوجد نص صالح للقراءة الصوتية.' } };
  }

  const allowedVoices = new Set(['Puck', 'Charon', 'Kore', 'Fenrir', 'Zephyr']);
  const voiceName = typeof body.voiceName === 'string' && allowedVoices.has(body.voiceName)
    ? body.voiceName
    : 'Kore';

  try {
    const ttsAi = getTtsClient();
    let response;
    for (let attempt = 0; attempt < 2; attempt += 1) {
      try {
        response = await ttsAi.models.generateContent({
          model: 'gemini-3.8-flash-lite-tts',
          contents: [
            {
              role: 'user',
              parts: [
                {
                  text: cleanText,
                  speechMetadata: {
                    style: 'Clear, articulate, warm tutor voice',
                  },
                },
              ],
            },
          ],
          config: {
            responseModalities: ['AUDIO'],
            speechConfig: {
              voiceConfig: {
                prebuiltVoiceConfig: { voiceName },
              },
            },
          },
        });
        break;
      } catch (innerErr) {
        const msg = innerErr instanceof Error ? innerErr.message : String(innerErr);
        const transient = msg.includes('503') || msg.includes('UNAVAILABLE') || msg.includes('DEADLINE_EXCEEDED');
        if (attempt === 0 && transient) {
          await new Promise((r) => setTimeout(r, 350));
          continue;
        }
        throw innerErr;
      }
    }

    const base64Audio = response?.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
    if (!base64Audio) {
      return { status: 500, payload: { error: 'تعذر توليد الصوت حالياً.' } };
    }
    return { status: 200, payload: { audioDataUrl: `data:audio/wav;base64,${base64Audio}` } };
  } catch (err) {
    const formatted = formatGeminiError(err);
    return { status: formatted.status, payload: { error: formatted.message, code: formatted.code } };
  }
}

const ALLOWED_AVATAR_HOST_RE = /^(?:[a-z0-9-]+\.)*(?:googleusercontent\.com|ggpht\.com|gstatic\.com)$/i;
const MAX_AVATAR_BYTES = 512 * 1024;

function isAllowedAvatarUrl(rawUrl: string): URL | null {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:') return null;
    if (parsed.username || parsed.password) return null;
    if (parsed.port && parsed.port !== '443') return null;
    if (!ALLOWED_AVATAR_HOST_RE.test(parsed.hostname)) return null;
    return parsed;
  } catch {
    return null;
  }
}

export async function fetchAllowedAvatar(
  rawUrl: string
): Promise<{ status: number; buffer?: Buffer; contentType?: string }> {
  const initialUrl = isAllowedAvatarUrl(rawUrl.trim());
  if (!initialUrl) {
    return { status: 403 };
  }

  try {
    let targetUrl = initialUrl;
    let res = await fetch(targetUrl.toString(), {
      method: 'GET',
      redirect: 'manual',
      signal: AbortSignal.timeout(5000),
      headers: {
        Accept: 'image/avif,image/webp,image/png,image/jpeg,image/*;q=0.8',
        'User-Agent': 'Mozilla/5.0 (compatible; MoeenAI/1.0)',
      },
    });

    if (res.status >= 300 && res.status < 400) {
      const loc = res.headers.get('location');
      if (!loc) return { status: 404 };
      const redirected = isAllowedAvatarUrl(new URL(loc, targetUrl).toString());
      if (!redirected) return { status: 403 };
      targetUrl = redirected;
      res = await fetch(targetUrl.toString(), {
        method: 'GET',
        redirect: 'manual',
        signal: AbortSignal.timeout(5000),
        headers: {
          Accept: 'image/avif,image/webp,image/png,image/jpeg,image/*;q=0.8',
          'User-Agent': 'Mozilla/5.0 (compatible; MoeenAI/1.0)',
        },
      });
    }

    if (!res.ok) {
      return { status: res.status === 404 ? 404 : 502 };
    }

    const contentType = (res.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
    if (!contentType.startsWith('image/')) {
      return { status: 415 };
    }

    const contentLength = Number(res.headers.get('content-length') || '0');
    if (contentLength > MAX_AVATAR_BYTES) {
      return { status: 413 };
    }

    const arrBuf = await res.arrayBuffer();
    if (arrBuf.byteLength === 0 || arrBuf.byteLength > MAX_AVATAR_BYTES) {
      return { status: arrBuf.byteLength === 0 ? 404 : 413 };
    }

    return {
      status: 200,
      buffer: Buffer.from(arrBuf),
      contentType,
    };
  } catch {
    return { status: 504 };
  }
}

