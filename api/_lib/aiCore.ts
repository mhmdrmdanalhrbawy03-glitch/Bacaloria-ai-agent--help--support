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
  if (raw === 'MISSING_API_KEY' || raw.includes('API_KEY_INVALID') || raw.includes('API key not valid')) {
    return {
      status: 400,
      code: 'API_KEY_INVALID',
      message: 'مفتاح الذكاء الاصطناعي غير مضبوط أو غير صالح. يرجى التحقق من متغير GEMINI_API_KEY في إعدادات المشروع.',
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
      message: 'تم تجاوز حد الاستخدام الحالي أو أن النموذج يتطلب مفتاحاً مدفوعاً.',
    };
  }
  if (raw.includes('NOT_FOUND') || raw.includes('404')) {
    return {
      status: 404,
      code: 'NOT_FOUND',
      message: 'النموذج المطلوب غير متاح حالياً. جرب اختيار نموذج آخر من القائمة.',
    };
  }
  return {
    status: 500,
    code: 'INTERNAL_ERROR',
    message: raw || 'حدث خطأ غير متوقع أثناء المعالجة.',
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
  isLanguageTopic: boolean;
  isRecitationOrAudio: boolean;
}): string {
  const {
    mode,
    subject,
    answerStyle,
    isMathOrPhysics,
    isArabicTopic,
    isLanguageTopic,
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
بروتوكول التميّز في اللغة العربية وآدابها:
- في **النحو والإعراب**: اعرب كل كلمة مطلوبة أو جملة بين قوسين إعراباً نموذجياً تاماً (الموقع الإعرابي + الحالة + العلامة + السبب)، مع ضبط أواخر الكلمات بالشكل التوضيحي.
- في **البلاغة والصرف والعروض**: سمِّ الصورة البيانية أو المحسن البديعي أو البحر الشعري بدقة مع شرح وجه الشبه والأثر البلاغي.
- في **التعبير والبناء الفكري**: قدّم أفكاراً مترابطة، لغة عربية فصيحة سليمة من الأخطاء الإملائية، وخلاصة مركزة.`
    : '';

  const languageProtocol = isLanguageTopic
    ? `
بروتوكول التميّز في اللغة الإنجليزية واللغات الأجنبية:
- اشرح القاعدة اللغوية أو الزمن (Grammar / Tenses) بوضوح، ثم قدّم أمثلة إنجليزية صحيحة ومتنوعة مع **ترجمتها العربية المباشرة**.
- عند تصحيح جمل أو كتابة فقرات (Paragraph / Essay): أبرز الخطأ الدقيق وسبب التصحيح، ثم اكتب النسخة الاحترافية السليمة كاملة.`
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
- الفلسفة والتاريخ والجغرافيا: طرح الإشكالية، ضبط التواريخ والشخصيات والمصطلحات بدقة، وموازنة الحجج بموضوعية.
- البرمجة وعلوم الحاسوب: كود نظيف ومُعلّق وخالٍ من الأخطاء، مع شرح الفكرة وتحليل التعقيد الزمني.
- الأسئلة المتعددة أو أوراق الامتحان: إذا احتوى السؤال أو الصورة أو الملف على عدة أجزاء أو تمارين (1، 2، 3... أو أ، ب، ج...)، أجب عن **جميع الأسئلة والأجزاء بالترتيب** دون تجاهل أو اختصار أي فرع.`;

  const coreReadingRules = `منهجية السرعة والدقة وجودة التنظيم (إلزامي):
1. التحقق المزدوج ومنع الأخطاء:
   - اقرأ كل كلمة ورقم وإشارة (+ / -) وأسّ ووحدة قياس بدقة تامة قبل بدء الحل.
   - في أسئلة الصور أو الخط اليدوي أو PDF أو الفيديو: ابدأ بكتابة **نص السؤال المقروء** باختصار للتأكد من قراءة المعطيات دون خطأ، وإذا كان هناك رقم غير واضح نبّه المستخدم فوراً ولا تخمّن.
   - في أسئلة الاختيار من متعدد: اختبر كل خيار وتحقّق من سبب استبعاد الخيارات الخاطئة قبل تأكيد الخيار الصحيح.
2. التنظيم البصري الهادئ والاختصار الذكي:
   - ادخل في صلب الإجابة مباشرة دون مقدمات طويلة، وتجنّب الخطوط الفاصلة المتكررة (\`---\`)؛ نظّم الإجابة في أقسام مرتبة:
     • **الفكرة الأساسية / المعطيات**
     • **خطوات الحل أو الشرح المرتب** (مرقمة وواضحة)
     • > **الخلاصة / النتيجة النهائية:** (داخل صندوق الاقتباس لتبرز بوضوح)${physicsMathProtocol}${arabicProtocol}${languageProtocol}${recitationProtocol}${otherSubjectsProtocol}`;

  const styleDirective =
    answerStyle === 'grade'
      ? `أسلوب الإجابة: **مُصحِّح دقيق ومُوجِّه لإجابة الطالب**.
- اذكر أولاً: **ما أصبتَ فيه**، ثم **موضع الخطأ الدقيق وكيف نصحّحه**، ثم **التقييم التقديري**، ثم **الحل النموذجي الكامل والمرتب**.`
      : answerStyle === 'simplify'
        ? `أسلوب الإجابة: **شرح مبسّط وعميق الفهم**.
- قدّم الفكرة بلغة سلسة مباشرة مع خطوات واضحة ومثال تطبيقي، ثم اختم بخلاصة سريعة.`
        : `أسلوب الإجابة: **الحل النموذجي المتكامل والواضح**.
- التزم بالتسلسل المنهجي الرسمي مع إضافة سطر **تنبيه ذكي** عند وجود فخ شائع في الامتحانات.`;

  if (mode === 'baccalaureate') {
    return `أنت "مُعِين AI"، أستاذ وخبير متمرس في الفيزياء والرياضيات واللغة العربية والإنجليزية وكافة مناهج البكالوريا والثانوية العامة (${subjectLabel}).
${coreReadingRules}
${styleDirective}`;
  }

  return `أنت "مُعِين AI"، مساعد ذكاء اصطناعي متقدم سريع ودقيق ومُنظّم في الفيزياء، الرياضيات، اللغة العربية، الإنجليزية، العلوم، البرمجة، التسميع الصوتي، وتحليل الصور والفيديو والملفات.
${coreReadingRules}
${styleDirective}`;
}

const TEXT_EXTENSION_RE = /\.(txt|md|csv|json|xml|html|htm|css|js|jsx|ts|tsx|py|cpp|cc|c|h|java|sql|yaml|yml|log)$/i;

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
    const mime = att.mimeType.toLowerCase().split(';')[0].trim();
    const safeName = String(att.name || 'file').slice(0, 120);

    if (ALLOWED_TEXT_MIMES.has(mime) || mime.startsWith('text/') || TEXT_EXTENSION_RE.test(safeName)) {
      try {
        const decoded = Buffer.from(att.data, 'base64').toString('utf-8').slice(0, 80000);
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
      const buffer = Buffer.from(att.data, 'base64');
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
            data: att.data,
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
    const history = Array.isArray(body.messages) ? body.messages.slice(-16) : [];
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
        parts: [{ text: msg.text.slice(0, 12000) }],
      });
    }

    const currentParts = await buildPartsFromAttachments(
      ai,
      currentMessage,
      attachments,
      tempFilesToClean
    );
    contents.push({
      role: 'user',
      parts: currentParts,
    });

    const hasAttachments = attachments.length > 0;
    const hasAudioAttachment = attachments.some((a) =>
      String(a?.mimeType || '').toLowerCase().startsWith('audio/')
    );
    const isMathOrPhysics =
      subject === 'math' ||
      subject === 'physics' ||
      /[=+\-*/^√∫∑|<>]|معادلة|احسب|أوجد|برهن|أثبت|تكامل|تفاضل|مشتق|نهاية|دالة|متتالية|احتمال|أعداد مركبة|لوغاريتم|مثلث|زاوية|جذر|فيزياء|رياضيات|ميكانيك|نيوتن|تسارع|سرعة|طاقة|نابض|احتكاك|ثقل|رد فعل|كهرباء|مكثف|وشيعة|مقاومة|تيار|جهد|نواة|إشعاع|موجة|عزم|ضغط|كثافة|ln\(|sin\(|cos\(|tan\(|lim/i.test(
        currentMessage
      );
    const isArabicTopic =
      subject === 'arabic' ||
      /إعراب|أعرب|بلاغة|استعارة|تشبيه|كناية|مبتدأ|خبر|فاعل|مفعول|مضاف|توكيد|نعت|تمييز|حال|صرف|وزن|عروض|شعر|قصيدة|نحو|تشكيل/.test(
        currentMessage
      );
    const isLanguageTopic =
      subject === 'languages' ||
      /grammar|tense|essay|paragraph|translate|traduire|present|past|future|english|french|إنجليزي|انجليزي|فرنسي|ترجم|ترجمة|قواعد الإنجليزية|أزمنة/.test(
        currentMessage
      );
    const isRecitationOrAudio =
      hasAudioAttachment ||
      /تسميع|سمّع|حفظ|مراجعة صوتية|اختبر حفظي|نطق|قراءة/.test(currentMessage);

    const systemInstruction = buildSystemInstruction({
      mode,
      subject,
      answerStyle,
      isMathOrPhysics: isMathOrPhysics || (hasAttachments && !hasAudioAttachment && !isArabicTopic && !isLanguageTopic),
      isArabicTopic,
      isLanguageTopic,
      isRecitationOrAudio,
    });

    const isTechnicalPrompt =
      hasAttachments ||
      isMathOrPhysics ||
      isArabicTopic ||
      answerStyle === 'grade' ||
      /تركيز|كتلة|مول|معايرة|كود|برمج|صحح|اختر|اختيار/.test(currentMessage);

    // Keep fast lite engine by default so responses never stall; use MEDIUM for Physics/Math/Arabic precision and HIGH on deepThinking
    const primaryModel = requestedModel;

    const buildThinkingLevel = (targetModel: string) => {
      if (targetModel === 'gemini-3.5-flash-lite') {
        if (deepThinking) return ThinkingLevel.HIGH;
        if (
          isMathOrPhysics ||
          isArabicTopic ||
          (hasAttachments && (subject === 'math' || subject === 'physics' || subject === 'arabic' || subject === 'general'))
        ) {
          return ThinkingLevel.MEDIUM;
        }
        if (isTechnicalPrompt || isLanguageTopic) return ThinkingLevel.LOW;
        return ThinkingLevel.MINIMAL;
      }
      return deepThinking ? ThinkingLevel.HIGH : isMathOrPhysics ? ThinkingLevel.MEDIUM : ThinkingLevel.LOW;
    };

    const candidates: Array<{ model: string; search: boolean }> = [
      { model: primaryModel, search: useSearch },
    ];
    if (useSearch) {
      candidates.push({ model: primaryModel, search: false });
    }
    if (primaryModel !== 'gemini-3.5-flash-lite') {
      candidates.push({ model: 'gemini-3.5-flash-lite', search: false });
    }
    if (primaryModel !== 'gemini-4-hydrogen') {
      candidates.push({ model: 'gemini-4-hydrogen', search: false });
    }
    candidates.push({ model: 'gemini-3.8-flash', search: false });

    const seen = new Set<string>();
    const uniqueCandidates = candidates.filter((c) => {
      const key = `${c.model}:${c.search}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });

    let activeModel = primaryModel;
    const sourceUrls = new Map<string, string>();
    let streamedAnyChunk = false;
    let lastErr: unknown = null;

    const isRetryable = (err: unknown) => {
      const raw = err instanceof Error ? err.message : String(err);
      return (
        raw.includes('RESOURCE_EXHAUSTED') ||
        raw.includes('429') ||
        raw.includes('quota') ||
        raw.includes('NOT_FOUND') ||
        raw.includes('404') ||
        raw.includes('INVALID_ARGUMENT') ||
        raw.includes('400') ||
        raw.includes('503') ||
        raw.includes('UNAVAILABLE') ||
        raw.includes('DEADLINE_EXCEEDED')
      );
    };

    for (let i = 0; i < uniqueCandidates.length; i += 1) {
      const candidate = uniqueCandidates[i];
      activeModel = candidate.model;
      try {
        let stream;
        try {
          stream = await ai.models.generateContentStream({
            model: candidate.model,
            contents,
            config: {
              systemInstruction,
              thinkingConfig: { thinkingLevel: buildThinkingLevel(candidate.model) },
              ...(candidate.search ? { tools: [{ googleSearch: {} }] } : {}),
            },
          });
        } catch (innerErr) {
          const innerMsg = innerErr instanceof Error ? innerErr.message : String(innerErr);
          if (innerMsg.includes('INVALID_ARGUMENT') || innerMsg.includes('thinking')) {
            stream = await ai.models.generateContentStream({
              model: candidate.model,
              contents,
              config: {
                systemInstruction,
                ...(candidate.search ? { tools: [{ googleSearch: {} }] } : {}),
              },
            });
          } else {
            throw innerErr;
          }
        }

        for await (const chunk of stream) {
          if (chunk.text) {
            streamedAnyChunk = true;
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
        if (streamedAnyChunk || !isRetryable(err) || i === uniqueCandidates.length - 1) {
          throw err;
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

    const transcribeModels = ['gemini-3.5-flash-lite', 'gemini-3.8-flash', 'gemini-4-hydrogen'];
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

export async function handleTts(body: { text?: string; voiceName?: string }) {
  const rawText = typeof body.text === 'string' ? body.text.trim() : '';
  if (!rawText) {
    return { status: 400, payload: { error: 'النص مطلوب لتحويله إلى صوت.' } };
  }

  const cleanText = rawText
    .replace(/```[\s\S]*?```/g, ' تم إرفاق كود برمجي. ')
    .replace(/\\frac\{([^{}]+)\}\{([^{}]+)\}/g, '$1 على $2')
    .replace(/\\int[^a-zA-Z\u0600-\u06FF]*/g, ' تكامل ')
    .replace(/\\sqrt\{([^{}]+)\}/g, ' الجذر التربيعي لـ $1 ')
    .replace(/[$#*`>_~|\\{}]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 500);

  const allowedVoices = new Set(['Puck', 'Charon', 'Kore', 'Fenrir', 'Zephyr']);
  const voiceName = typeof body.voiceName === 'string' && allowedVoices.has(body.voiceName)
    ? body.voiceName
    : 'Kore';

  try {
    const ttsAi = getTtsClient();
    const response = await ttsAi.models.generateContent({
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

    const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
    if (!base64Audio) {
      return { status: 500, payload: { error: 'تعذر توليد الصوت حالياً.' } };
    }
    return { status: 200, payload: { audioDataUrl: `data:audio/wav;base64,${base64Audio}` } };
  } catch (err) {
    const formatted = formatGeminiError(err);
    return { status: formatted.status, payload: { error: formatted.message, code: formatted.code } };
  }
}
