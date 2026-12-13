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
  arabic: 'اللغة العربية وآدابها (النحو، الصرف، البلاغة، العروض، البناء الفكري واللغوي)',
  languages: 'اللغات الأجنبية (الإنجليزية والفرنسية — القواعد، الفهم، التعبير الكتابي)',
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

function buildSystemInstruction(mode: string, subject: string, answerStyle: string): string {
  const subjectLabel = SUBJECT_LABELS[subject] || SUBJECT_LABELS.general;

  const coreReadingRules = `قواعد الدقة المطلقة ومنع الأخطاء (إلزامي 100%):
1. اقرأ السؤال والمرفقات (صور، خط يد، فيديو، PDF، أكواد، أو صوت) سطراً بسطر وبتركيز تام على الأرقام والإشارات والأسس والوحدات.
2. إذا احتوت الصورة أو الفيديو على خط غير واضح أو رقم مقصوص، نبّه المستخدم فوراً ولا تخمّن أبدًا.
3. راجع كل خطوة حسابية أو منطقية أو برمجية مرتين قبل اعتماد النتيجة النهائية (تأكد من الإشارات + / -، حدود التكامل، التحويلات، وموازنة المعادلات).
4. في أسئلة الاختيار من متعدد أو صح/خطأ: افحص جميع الخيارات وتحقّق من استبعاد الخيارات الخاطئة قبل تأكيد الاختيار الصحيح.
5. قدّم إجابة مباشرة، واضحة، ومنظمة بنقاط مختصرة أو خطوات مرقمة دون حشو، مع معادلات LaTeX سليمة ($...$ للمضمنة و $$...$$ للمستقلة).`;

  const styleDirective =
    answerStyle === 'grade'
      ? `أسلوب الإجابة المطلوب: **مُصحِّح دقيق لإجابات الطالب**.
- قارن إجابة الطالب (النصية أو المصورة) بالحل الصحيح خطوة بخطوة.
- اذكر بدقة: ما أصاب فيه، وموضع الخطأ المحدد (قانون، تعويض، إشارة، أو وحدة).
- أعطِ تقييماً واضحاً ثم الحل النموذجي الصحيح والمختصر.`
      : answerStyle === 'simplify'
        ? `أسلوب الإجابة المطلوب: **شرح مبسّط وسريع الفهم**.
- بسّط المفهوم أو الحل بلغة واضحة مع مثال تطبيقي مباشر، مع الحفاظ على الدقة العلمية الكاملة.`
        : `أسلوب الإجابة المطلوب: **الحل النموذجي الدقيق والمنظم**.
- اعرض: (1) المعطيات والمطلوب بإيجاز، (2) القانون أو القاعدة المعتمدة، (3) خطوات الحل المرتبة، (4) النتيجة النهائية الواضحة مع الوحدة.`;

  if (mode === 'baccalaureate') {
    return `أنت "مُعِين AI"، مساعد ذكاء اصطناعي خبير في مناهج البكالوريا والثانوية العامة (${subjectLabel}).
${coreReadingRules}
${styleDirective}
التزم بالمنهجية الرسمية المعتمدة في التصحيح الوزاري وتحقق من صحة النتيجة النهائية بنسبة 100%.`;
  }

  return `أنت "مُعِين AI"، مساعد ذكاء اصطناعي سريع ودقيق شامل في العلوم، البرمجة، اللغات، وتحليل الملفات والوسائط.
${coreReadingRules}
${styleDirective}`;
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
    const mime = att.mimeType.toLowerCase().split(';')[0].trim();
    const safeName = String(att.name || 'file').slice(0, 120);

    if (ALLOWED_TEXT_MIMES.has(mime) || mime.startsWith('text/')) {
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
      : 'gemini-4-hydrogen';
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

    const systemInstruction = buildSystemInstruction(mode, subject, answerStyle);

    const hasAttachments = attachments.length > 0;
    const isTechnicalPrompt =
      mode === 'baccalaureate' ||
      answerStyle === 'grade' ||
      hasAttachments ||
      /[=+\-*/^√∫∑]|معادلة|احسب|برهن|أثبت|تمرين|مسألة|تكامل|تفاضل|كود|برمج/.test(currentMessage);

    const buildThinkingLevel = (_targetModel: string) => {
      if (deepThinking) return ThinkingLevel.HIGH;
      if (isTechnicalPrompt) return ThinkingLevel.MEDIUM;
      return ThinkingLevel.LOW;
    };

    const candidates: Array<{ model: string; search: boolean }> = [
      { model: requestedModel, search: useSearch },
    ];
    if (useSearch) {
      candidates.push({ model: requestedModel, search: false });
    }
    if (requestedModel !== 'gemini-4-hydrogen') {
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

    let activeModel = requestedModel;
    const sourceUrls = new Map<string, string>();
    let streamedAnyChunk = false;
    let lastErr: unknown = null;

    for (let i = 0; i < uniqueCandidates.length; i += 1) {
      const candidate = uniqueCandidates[i];
      activeModel = candidate.model;
      try {
        const stream = await ai.models.generateContentStream({
          model: candidate.model,
          contents,
          config: {
            systemInstruction,
            thinkingConfig: { thinkingLevel: buildThinkingLevel(candidate.model) },
            ...(candidate.search ? { tools: [{ googleSearch: {} }] } : {}),
          },
        });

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
        const raw = err instanceof Error ? err.message : String(err);
        const isRetryable =
          raw.includes('RESOURCE_EXHAUSTED') ||
          raw.includes('429') ||
          raw.includes('quota') ||
          raw.includes('NOT_FOUND') ||
          raw.includes('404');
        if (streamedAnyChunk || !isRetryable || i === uniqueCandidates.length - 1) {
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

    const transcribeModels = ['gemini-3.5-transcribe', 'gemini-4-hydrogen', 'gemini-3.8-flash'];
    let lastErr: unknown = null;
    for (const modelName of transcribeModels) {
      try {
        const response = await ai.models.generateContent({
          model: modelName,
          contents: { parts },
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
    .replace(/[#*_`>$]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 2500);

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
