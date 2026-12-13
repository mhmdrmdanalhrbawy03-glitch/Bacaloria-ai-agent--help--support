import express from 'express';
import dotenv from 'dotenv';
import fs from 'fs';
import os from 'os';
import path from 'path';
import crypto from 'crypto';
import { GoogleGenAI, ThinkingLevel } from '@google/genai';
import type { Content, Part } from '@google/genai';

dotenv.config();

const app = express();
const PORT = Number(process.env.PORT) || 3000;

app.use(express.json({ limit: '80mb' }));

const MEDIA_DIR = path.join(os.tmpdir(), 'moeen_ai_media');
if (!fs.existsSync(MEDIA_DIR)) {
  fs.mkdirSync(MEDIA_DIR, { recursive: true });
}

function getAiClient() {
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

function getTtsClient() {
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

function formatGeminiError(err: unknown): { status: number; message: string; code: string } {
  const raw = err instanceof Error ? err.message : String(err);
  if (raw === 'MISSING_API_KEY' || raw.includes('API_KEY_INVALID') || raw.includes('API key not valid')) {
    return {
      status: 400,
      code: 'API_KEY_INVALID',
      message: 'مفتاح API غير مضبوط أو غير صالح. يرجى التحقق من GEMINI_API_KEY في إعدادات الأسرار (Settings > Secrets).',
    };
  }
  if (raw.includes('PERMISSION_DENIED') || raw.includes('403')) {
    return {
      status: 403,
      code: 'PERMISSION_DENIED',
      message: 'تعذر الوصول إلى هذا النموذج بالمفتاح الحالي. يرجى التأكد من صلاحية المفتاح في Settings > Secrets.',
    };
  }
  if (raw.includes('RESOURCE_EXHAUSTED') || raw.includes('429') || raw.includes('quota')) {
    return {
      status: 429,
      code: 'RESOURCE_EXHAUSTED',
      message: 'تم تجاوز حد الاستخدام الحالي أو أن النموذج يتطلب مفتاحاً مدفوعاً في Settings > Secrets.',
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
  general: 'جميع المواد الدراسية',
  math: 'الرياضيات (التحليل، الجبر، الهندسة، الاحتمالات)',
  physics: 'الفيزياء (الميكانيك، الكهرباء، النووي، الموجات)',
  chemistry: 'الكيمياء (الأحماض والأسس، الأكسدة والإرجاع، العضوية)',
  biology: 'العلوم الطبيعية والحياة',
  philosophy: 'الفلسفة ومنهجية المقالات',
  arabic: 'اللغة العربية وآدابها والبلاغة والنحو',
  languages: 'اللغات الأجنبية (الإنجليزية والفرنسية)',
  cs: 'علوم الحاسوب والبرمجة والخوارزميات',
};

interface AttachmentPayload {
  name: string;
  mimeType: string;
  data: string; // base64
}

interface HistoryMessage {
  role: 'user' | 'assistant';
  text: string;
}

const SYSTEM_INSTRUCTION_GENERAL = `أنت "مُعِين AI"، مساعد ذكاء اصطناعي متقدم وخبير شامل يجيب بدقة عالية ووضوح بالغ باللغة العربية (أو لغة المستخدم).
قواعد العمل الأساسية:
1. حل جميع الأسئلة بأقصى درجات الدقة العلمية والمنطقية، وتأكد من صحة كل خطوة حسابية أو برمجية أو معرفية قبل كتابة الإجابة النهائية.
2. في المسائل الرياضية والفيزيائية والكيميائية، استخدم تنسيق LaTeX الواضح للمعادلات ($...$ للمعادلات المضمنة و $$...$$ للمعادلات المستقلة)، واعرض الخطوات منظمة ومرقمة وصولاً إلى النتيجة النهائية الدقيقة.
3. عند تحليل الصور أو الفيديوهات أو المستندات (PDF / نصوص / أكواد) أو المقاطع الصوتية المرفقة، افحص كل التفاصيل المرئية والمسموعة والمكتوبة بدقة، واشرح المحتوى أو حل السؤال المطروح فيها مباشرة دون تخمين.
4. في البرمجة، قدم أكواداً نظيفة وكاملة ومشروحة.
5. حافظ على تنسيق Markdown منظم بعناوين واضحة ونقاط مرتبة تسهّل القراءة والفهم.`;

function buildBaccalaureateInstruction(subject: string): string {
  const subjectLabel = SUBJECT_LABELS[subject] || SUBJECT_LABELS.general;
  return `أنت "مُعِين البكالوريا"، أستاذ وخبير أكاديمي متخصص في مناهج البكالوريا والثانوية العامة، والتركيز الحالي على: ${subjectLabel}.
منهجية الحل الإلزامية:
1. افحص نص السؤال أو الصورة أو مقطع الفيديو أو ملف الـ PDF أو التسجيل الصوتي المرفق بدقة متناهية، واستخرج المعطيات والمطلوب بوضوح.
2. تحقق من الحل ذهنياً مرتين للتأكد من خلوه من أي أخطاء حسابية أو مفاهيمية قبل كتابته.
3. قدم الحل النموذجي وفق منهجية التصحيح الوزاري للبكالوريا:
   - تحديد المعطيات والقانون أو المبرهنة المستخدمة.
   - التطبيق العددي أو البرهان خطوة بخطوة باستخدام معادلات LaTeX ($...$ و $$...$$).
   - إبراز النتيجة النهائية بالوحدة الصحيحة.
   - إضافة "تذكير سريع" أو "فخ شائع يجب تجنبه" عند الحاجة.
4. إذا كان السؤال اختياراً من متعدد، اشرح لماذا الإجابة الصحيحة هي الأدق ولماذا الخيارات الأخرى غير صحيحة.
5. إذا أرفق الطالب فيديو يشرح فيه سؤاله أو يصور مسألة، استمع/شاهد الفيديو بعناية وأجب على ما ورد فيه بالتحديد.`;
}

async function buildPartsFromAttachments(
  ai: GoogleGenAI,
  promptText: string,
  attachments: AttachmentPayload[],
  tempFilesToClean: string[]
): Promise<Part[]> {
  const parts: Part[] = [];
  const INLINE_BYTE_LIMIT = 8 * 1024 * 1024; // 8 MB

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
    parts.push({ text: 'افحص المرفقات (صور، فيديو، مستندات، أو تسجيل صوتي) بدقة، وأجب عن السؤال أو اشرح المحتوى بالتفصيل.' });
  }

  return parts;
}

app.get('/api/health', (_req, res) => {
  res.json({ ok: true });
});

app.post('/api/chat', async (req, res) => {
  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');

  const sendEvent = (payload: Record<string, unknown>) => {
    res.write(`data: ${JSON.stringify(payload)}\n\n`);
  };

  const tempFilesToClean: string[] = [];

  try {
    const body = req.body as {
      messages?: HistoryMessage[];
      currentMessage?: string;
      attachments?: AttachmentPayload[];
      mode?: string;
      subject?: string;
      model?: string;
      useSearch?: boolean;
      deepThinking?: boolean;
    };

    const currentMessage = typeof body.currentMessage === 'string' ? body.currentMessage : '';
    const attachments = Array.isArray(body.attachments) ? body.attachments : [];
    const history = Array.isArray(body.messages) ? body.messages.slice(-16) : [];
    const mode = body.mode === 'baccalaureate' ? 'baccalaureate' : 'chat';
    const subject = typeof body.subject === 'string' ? body.subject : 'general';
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
        parts: [{ text: msg.text.slice(0, 16000) }],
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

    const systemInstruction = mode === 'baccalaureate'
      ? buildBaccalaureateInstruction(subject)
      : SYSTEM_INSTRUCTION_GENERAL;

    const thinkingLevel = deepThinking
      ? (requestedModel === 'gemini-4-carbon' ? ThinkingLevel.HIGH : ThinkingLevel.XHIGH)
      : (mode === 'baccalaureate' ? ThinkingLevel.HIGH : ThinkingLevel.MEDIUM);

    const stream = await ai.models.generateContentStream({
      model: requestedModel,
      contents,
      config: {
        systemInstruction,
        thinkingConfig: { thinkingLevel },
        ...(useSearch ? { tools: [{ googleSearch: {} }] } : {}),
      },
    });

    const sourceUrls = new Map<string, string>();

    for await (const chunk of stream) {
      if (chunk.text) {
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

    const sources = Array.from(sourceUrls.entries())
      .slice(0, 8)
      .map(([uri, title]) => `${title} | ${uri}`);

    sendEvent({
      type: 'done',
      model: requestedModel,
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
});

app.post('/api/transcribe', async (req, res) => {
  try {
    const body = req.body as { audioBase64?: string; mimeType?: string };
    const audioBase64 = typeof body.audioBase64 === 'string' ? body.audioBase64 : '';
    const mimeType = typeof body.mimeType === 'string' && body.mimeType.startsWith('audio/')
      ? body.mimeType
      : 'audio/webm';

    if (!audioBase64) {
      res.status(400).json({ error: 'لم يتم استلام بيانات صوتية.' });
      return;
    }

    const ai = getAiClient();
    const response = await ai.models.generateContent({
      model: 'gemini-3.5-transcribe',
      contents: {
        parts: [
          {
            inlineData: {
              mimeType,
              data: audioBase64,
            },
          },
          {
            text: 'انسخ هذا التسجيل الصوتي بدقة تامة بلغته الأصلية (العربية أو الإنجليزية أو الفرنسية) دون إضافة تعليقات.',
          },
        ],
      },
    });

    res.json({ text: (response.text || '').trim() });
  } catch (err) {
    const formatted = formatGeminiError(err);
    res.status(formatted.status).json({ error: formatted.message, code: formatted.code });
  }
});

app.post('/api/tts', async (req, res) => {
  try {
    const body = req.body as { text?: string; voiceName?: string };
    const rawText = typeof body.text === 'string' ? body.text.trim() : '';
    if (!rawText) {
      res.status(400).json({ error: 'النص مطلوب لتحويله إلى صوت.' });
      return;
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
      res.status(500).json({ error: 'تعذر توليد الصوت حالياً.' });
      return;
    }

    res.json({ audioDataUrl: `data:audio/wav;base64,${base64Audio}` });
  } catch (err) {
    const formatted = formatGeminiError(err);
    res.status(formatted.status).json({ error: formatted.message, code: formatted.code });
  }
});

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
