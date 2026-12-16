import { useMemo, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  FileCode2,
  FileSpreadsheet,
  FileText,
  Image as ImageIcon,
  Layers,
  Loader2,
  MessageSquare,
  Printer,
  Sparkles,
  Wand2,
} from 'lucide-react';
import type { BaccalaureateSubject, LocalAttachment } from '../types/chat';
import { MarkdownRenderer } from './MarkdownRenderer';

type StudioTab = 'images' | 'files';
type AspectRatio = '16:9' | '1:1' | '4:3' | '3:4';
type ImageMode = 'auto' | 'diagram' | 'raster';
type ImageStyle = 'realistic' | '3d' | 'cinematic' | 'artistic';
type FileFormat = 'doc' | 'pdf' | 'csv' | 'md' | 'html' | 'txt';
type DocType = 'summary' | 'exam' | 'worksheet' | 'schedule' | 'flashcards';

interface GeneratedImageItem {
  id: string;
  prompt: string;
  kind: 'raster' | 'svg';
  mimeType: string;
  dataUrl: string;
  width: number;
  height: number;
  modelUsed: string;
  provider: string;
  createdAtMs: number;
}

interface GeneratedFileItem {
  id: string;
  title: string;
  content: string;
  suggestedFilename: string;
  fileFormat: FileFormat;
  docType: DocType;
  subject: BaccalaureateSubject;
  provider: string;
  modelUsed: string;
  wordCount: number;
  readingMinutes: number;
  createdAtMs: number;
}

interface CreativeStudioPageProps {
  initialSubject?: BaccalaureateSubject;
  onAttachAndChat: (attachment: LocalAttachment, suggestedPrompt: string) => void;
  onSaveToLibrary?: (attachment: LocalAttachment) => void;
  onOpenChat: () => void;
}

const IMAGE_PRESETS: { label: string; prompt: string; mode: ImageMode; style: ImageStyle }[] = [
  {
    label: 'مكتبة عربية حديثة ليلاً (واقعي)',
    prompt:
      'صورة واقعية فائقة الدقة لمكتبة دراسية عربية حديثة هادئة ليلاً، مكتب خشبي أنيق عليه كتب مفتوحة ومصباح ذهبي دافئ ونافذة تطل على أفق المدينة',
    mode: 'raster',
    style: 'realistic',
  },
  {
    label: 'غلاف مذكرة بكالوريا 3D',
    prompt:
      'تصميم 3D عصري فخم باللون الأزرق الملكي والذهبي لكتب متوهجة وهندسة رياضية وأقلام أنيقة يصلح غلافاً لمذكرة بكالوريا احترافية',
    mode: 'raster',
    style: '3d',
  },
  {
    label: 'مخطط الحلقة الفاضلة (مالية)',
    prompt:
      'مخطط بصري تعليمي منسّق يشرح الدورة الحميدة (الحلقة الفاضلة) في الثقافة المالية: الأموال ← الاستثمار ← التوظيف ← الاستهلاك ← الإيرادات الضريبية مع شرح مختصر لكل مرحلة.',
    mode: 'diagram',
    style: 'artistic',
  },
  {
    label: 'الفرق بين الأسهم والسندات',
    prompt:
      'إنفوجرافيك مقارنة بين الأسهم والسندات لطلاب البكالوريا: الملكية مقابل المديونية، العائد (أرباح أم فائدة ثابتة)، والمخاطر.',
    mode: 'diagram',
    style: 'artistic',
  },
  {
    label: 'قوانين الفيزياء — الميكانيك',
    prompt:
      'بطاقة مراجعة بصرية لقوانين نيوتن الثلاثة والسقوط الشاقولي مع وحدات القياس الدولية SI.',
    mode: 'diagram',
    style: 'artistic',
  },
];

const FILE_PRESETS: {
  label: string;
  prompt: string;
  subject: BaccalaureateSubject;
  docType: DocType;
  format: FileFormat;
}[] = [
  {
    label: 'مذكرة شاملة: الثقافة المالية (و1-و6)',
    prompt:
      'أعد مذكرة مراجعة مركزة وشاملة لمنهج الثقافة المالية الصف الثاني الثانوي (المقايضة والنقود، التمويل المباشر وغير المباشر، البنك المركزي، الزكاة والتمويل الإسلامي، الموازنة 50/30/20، قاعدة 72، البورصة والأسهم والسندات).',
    subject: 'financial_literacy',
    docType: 'summary',
    format: 'doc',
  },
  {
    label: 'امتحان تجريبي ثقافة مالية (10 أسئلة)',
    prompt:
      'اختبار متدرج من 10 أسئلة (اختيار من متعدد + صح وخطأ مع التصويب + مسألتين حسابيتين على الزكاة وقاعدة 72) مع نموذج الإجابة الكامل في النهاية.',
    subject: 'financial_literacy',
    docType: 'exam',
    format: 'pdf',
  },
  {
    label: 'جدول قوانين ومقارنات (Excel / CSV)',
    prompt:
      'جدول مقارنة منظم لقوانين ومفاهيم الثقافة المالية (المفهوم، القانون أو النسبة، مثال تطبيقي، ملاحظة امتحانية).',
    subject: 'financial_literacy',
    docType: 'schedule',
    format: 'csv',
  },
  {
    label: 'قواعد الإعراب والبلاغة العربية',
    prompt:
      'مذكرة لغوية فصيحة منظمة لأهم قواعد الإعراب والتوابع والصور البيانية للبكالوريا مع أمثلة معربة ومقارنات واضحة.',
    subject: 'arabic',
    docType: 'summary',
    format: 'doc',
  },
];

const SUBJECT_LIST: { id: BaccalaureateSubject; label: string }[] = [
  { id: 'financial_literacy', label: 'الثقافة المالية (2 بكالوريا)' },
  { id: 'general', label: 'جميع المواد / عام' },
  { id: 'math', label: 'الرياضيات' },
  { id: 'physics', label: 'الفيزياء' },
  { id: 'chemistry', label: 'الكيمياء' },
  { id: 'biology', label: 'العلوم الطبيعية' },
  { id: 'arabic', label: 'اللغة العربية' },
  { id: 'languages', label: 'اللغات الأجنبية' },
  { id: 'philosophy', label: 'الفلسفة' },
  { id: 'history', label: 'التاريخ والجغرافيا' },
  { id: 'cs', label: 'علوم الحاسوب' },
];

const DOC_TYPE_LABELS: Record<DocType, string> = {
  summary: 'مذكرة شرح ومراجعة',
  exam: 'نموذج امتحان مع الحل',
  worksheet: 'ورقة عمل وتمارين',
  schedule: 'جدول مقارنات ومذاكرة',
  flashcards: 'بطاقات سؤال وجواب',
};

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatInlineSafe(raw: string): string {
  let out = escapeHtml(raw);
  out = out.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  out = out.replace(/`([^`]+)`/g, '<code dir="ltr">$1</code>');
  return out;
}

function parseCsvRows(csvText: string): string[][] {
  const rows: string[][] = [];
  const lines = csvText.replace(/\r\n/g, '\n').split('\n').filter((l) => l.trim().length > 0);
  for (const line of lines) {
    const cells: string[] = [];
    let current = '';
    let inQuotes = false;
    for (let i = 0; i < line.length; i += 1) {
      const ch = line[i];
      if (ch === '"') {
        if (inQuotes && line[i + 1] === '"') {
          current += '"';
          i += 1;
        } else {
          inQuotes = !inQuotes;
        }
      } else if (ch === ',' && !inQuotes) {
        cells.push(current.trim());
        current = '';
      } else {
        current += ch;
      }
    }
    cells.push(current.trim());
    rows.push(cells);
  }
  return rows;
}

function markdownToSafeRtlDocument(
  title: string,
  markdown: string,
  forWord: boolean,
  meta?: { subjectLabel?: string; docTypeLabel?: string }
): string {
  const lines = markdown.replace(/\r\n/g, '\n').split('\n');
  const htmlParts: string[] = [];
  let inUl = false;
  let inOl = false;
  let blockquoteLines: string[] = [];
  let tableRows: string[][] = [];

  const closeLists = () => {
    if (inUl) {
      htmlParts.push('</ul>');
      inUl = false;
    }
    if (inOl) {
      htmlParts.push('</ol>');
      inOl = false;
    }
  };

  const flushBlockquote = () => {
    if (blockquoteLines.length === 0) return;
    const inner = blockquoteLines.map((l) => formatInlineSafe(l)).join('<br />');
    htmlParts.push(`<div class="callout-box">${inner}</div>`);
    blockquoteLines = [];
  };

  const flushTable = () => {
    if (tableRows.length === 0) return;
    htmlParts.push('<table dir="rtl" border="1" cellspacing="0" cellpadding="8">');
    tableRows.forEach((cols, rowIdx) => {
      if (rowIdx === 1 && cols.every((c) => /^[-:\s]+$/.test(c))) return;
      const tag = rowIdx === 0 ? 'th' : 'td';
      htmlParts.push(
        `<tr>${cols.map((c) => `<${tag}>${formatInlineSafe(c.trim())}</${tag}>`).join('')}</tr>`
      );
    });
    htmlParts.push('</table>');
    tableRows = [];
  };

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    if (!trimmed) {
      closeLists();
      flushBlockquote();
      flushTable();
      continue;
    }

    if (trimmed.startsWith('>')) {
      closeLists();
      flushTable();
      blockquoteLines.push(trimmed.replace(/^>\s*/, ''));
      continue;
    } else {
      flushBlockquote();
    }

    if (trimmed.startsWith('|') && trimmed.endsWith('|')) {
      closeLists();
      const cells = trimmed.slice(1, -1).split('|');
      tableRows.push(cells);
      continue;
    } else {
      flushTable();
    }

    if (/^---+$/.test(trimmed)) {
      closeLists();
      htmlParts.push('<hr />');
    } else if (trimmed.startsWith('### ')) {
      closeLists();
      htmlParts.push(`<h3>${formatInlineSafe(trimmed.slice(4))}</h3>`);
    } else if (trimmed.startsWith('## ')) {
      closeLists();
      htmlParts.push(`<h2>${formatInlineSafe(trimmed.slice(3))}</h2>`);
    } else if (trimmed.startsWith('# ')) {
      closeLists();
      htmlParts.push(`<h1 class="doc-h1">${formatInlineSafe(trimmed.slice(2))}</h1>`);
    } else if (/^[-*•]\s+/.test(trimmed)) {
      if (inOl) {
        htmlParts.push('</ol>');
        inOl = false;
      }
      if (!inUl) {
        htmlParts.push('<ul>');
        inUl = true;
      }
      htmlParts.push(`<li>${formatInlineSafe(trimmed.replace(/^[-*•]\s+/, ''))}</li>`);
    } else if (/^\d+[.)]\s+/.test(trimmed)) {
      if (inUl) {
        htmlParts.push('</ul>');
        inUl = false;
      }
      if (!inOl) {
        htmlParts.push('<ol>');
        inOl = true;
      }
      htmlParts.push(`<li>${formatInlineSafe(trimmed.replace(/^\d+[.)]\s+/, ''))}</li>`);
    } else {
      closeLists();
      htmlParts.push(`<p>${formatInlineSafe(trimmed)}</p>`);
    }
  }
  closeLists();
  flushBlockquote();
  flushTable();

  const bodyHtml = htmlParts.join('\n');
  const wordAttr = forWord
    ? ' xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word"'
    : '';
  const dateStr = new Date().toLocaleDateString('ar-EG', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
  const subjectPart = meta?.subjectLabel ? escapeHtml(meta.subjectLabel) : 'مستند تعليمي';
  const docTypePart = meta?.docTypeLabel ? escapeHtml(meta.docTypeLabel) : 'ملف مُعِين AI';

  return `<!DOCTYPE html>
<html lang="ar" dir="rtl"${wordAttr}>
<head>
<meta charset="UTF-8" />
<meta http-equiv="Content-Type" content="text/html; charset=utf-8" />
<title>${escapeHtml(title)}</title>
${
  forWord
    ? ''
    : '<link rel="preconnect" href="https://fonts.googleapis.com" /><link href="https://fonts.googleapis.com/css2?family=IBM+Plex+Sans+Arabic:wght@400;600;700&display=swap" rel="stylesheet" />'
}
<style>
  @page { size: A4; margin: 16mm 15mm; }
  body {
    font-family: 'IBM Plex Sans Arabic', 'Segoe UI', Tahoma, Arial, sans-serif;
    mso-bidi-font-family: 'Tahoma', 'Arial';
    direction: rtl;
    text-align: right;
    color: #0f172a;
    background: #ffffff;
    line-height: 1.9;
    font-size: 14.5px;
    max-width: 820px;
    margin: 0 auto;
    padding: 20px 24px;
  }
  .doc-banner {
    background-color: #1e135e;
    color: #ffffff;
    padding: 16px 20px;
    border-radius: 12px;
    margin-bottom: 20px;
  }
  .doc-banner-top {
    font-size: 12px;
    color: #c7d2fe;
    margin-bottom: 6px;
  }
  .doc-banner-title {
    font-size: 20px;
    font-weight: 700;
    color: #ffffff;
    margin: 0;
  }
  .doc-h1 {
    color: #2e1065;
    border-bottom: 2px solid #e0e7ff;
    padding-bottom: 8px;
    margin-top: 20px;
    font-size: 20px;
    font-weight: 700;
  }
  h2 {
    color: #3d1cc4;
    margin-top: 22px;
    margin-bottom: 8px;
    font-size: 17px;
    font-weight: 700;
    page-break-after: avoid;
  }
  h3 {
    color: #0f766e;
    margin-top: 15px;
    margin-bottom: 6px;
    font-size: 15px;
    font-weight: 700;
    page-break-after: avoid;
  }
  p { margin: 8px 0; }
  .callout-box {
    background-color: #f4f6ff;
    border: 1px solid #c7d2fe;
    border-radius: 10px;
    padding: 12px 16px;
    margin: 14px 0;
    color: #1e1b4b;
    font-size: 14px;
  }
  table {
    width: 100%;
    border-collapse: collapse;
    margin: 16px 0;
    font-size: 13.5px;
    page-break-inside: avoid;
  }
  th, td {
    border: 1px solid #cbd5e1;
    padding: 9px 11px;
    text-align: right;
    vertical-align: top;
  }
  th {
    background-color: #eef2ff;
    color: #1e1b4b;
    font-weight: 700;
  }
  tr:nth-child(even) td {
    background-color: #fafbfe;
  }
  ul, ol {
    padding-right: 24px;
    margin: 8px 0 12px;
  }
  li { margin-bottom: 6px; }
  code {
    background: #f1f5f9;
    padding: 2px 6px;
    border-radius: 4px;
    font-family: Consolas, monospace;
    font-size: 13px;
  }
  hr {
    border: none;
    border-top: 1px solid #e2e8f0;
    margin: 18px 0;
  }
  .brand-footer {
    margin-top: 32px;
    padding-top: 12px;
    border-top: 1px solid #e2e8f0;
    color: #475569;
    font-size: 12px;
    text-align: center;
  }
</style>
</head>
<body>
${
  forWord
    ? `<table width="100%" bgcolor="#1e135e" cellpadding="14" cellspacing="0" dir="rtl" style="margin-bottom:16px;"><tr><td style="color:#c7d2fe;font-size:12px;">مُعِين AI · ${subjectPart} · ${docTypePart} · ${escapeHtml(dateStr)}<div style="color:#ffffff;font-size:18px;font-weight:bold;margin-top:4px;">${escapeHtml(title)}</div></td></tr></table>`
    : `<div class="doc-banner"><div class="doc-banner-top">مُعِين AI · ${subjectPart} · ${docTypePart} · ${escapeHtml(dateStr)}</div><div class="doc-banner-title">${escapeHtml(title)}</div></div>`
}
${bodyHtml}
<div class="brand-footer">تم الإنشاء بواسطة منصة مُعِين AI — تصميم وتطوير :- محمد رمضان الحرباوي</div>
</body>
</html>`;
}

function triggerBlobDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}

async function svgDataUrlToPngDataUrl(svgDataUrl: string, width: number, height: number): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        reject(new Error('Canvas unavailable'));
        return;
      }
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, width, height);
      ctx.drawImage(img, 0, 0, width, height);
      resolve(canvas.toDataURL('image/png'));
    };
    img.onerror = () => reject(new Error('SVG render failed'));
    img.src = svgDataUrl;
  });
}

async function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '');
    reader.onerror = () => reject(new Error('FileReader error'));
    reader.readAsDataURL(blob);
  });
}

export function CreativeStudioPage({
  initialSubject = 'financial_literacy',
  onAttachAndChat,
  onSaveToLibrary,
  onOpenChat,
}: CreativeStudioPageProps) {
  const [studioTab, setStudioTab] = useState<StudioTab>('images');
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  // Image Generator State
  const [imgPrompt, setImgPrompt] = useState('');
  const [aspectRatio, setAspectRatio] = useState<AspectRatio>('16:9');
  const [imgModel, setImgModel] = useState('auto');
  const [imgMode, setImgMode] = useState<ImageMode>('auto');
  const [imgStyle, setImgStyle] = useState<ImageStyle>('realistic');
  const [imgLoading, setImgLoading] = useState(false);
  const [imgError, setImgError] = useState<string | null>(null);
  const [generatedImages, setGeneratedImages] = useState<GeneratedImageItem[]>([]);

  // File Generator State
  const [filePrompt, setFilePrompt] = useState('');
  const [fileSubject, setFileSubject] = useState<BaccalaureateSubject>(initialSubject);
  const [docType, setDocType] = useState<DocType>('summary');
  const [fileFormat, setFileFormat] = useState<FileFormat>('doc');
  const [fileLoading, setFileLoading] = useState(false);
  const [fileError, setFileError] = useState<string | null>(null);
  const [generatedFiles, setGeneratedFiles] = useState<GeneratedFileItem[]>([]);
  const [copiedFile, setCopiedFile] = useState(false);

  const printableRef = useRef<HTMLDivElement | null>(null);
  const generatedFile = generatedFiles[0] || null;

  const flashSavedNotice = (label: string) => {
    setSavedNotice(label);
    window.setTimeout(() => setSavedNotice(null), 2600);
  };

  const saveImageToSessionAndLibrary = async (item: GeneratedImageItem) => {
    setGeneratedImages((prev) => [item, ...prev].slice(0, 8));
    if (!onSaveToLibrary) return;

    let saveDataUrl = item.dataUrl;
    let saveMime = item.mimeType;
    if (item.kind === 'svg') {
      try {
        saveDataUrl = await svgDataUrlToPngDataUrl(item.dataUrl, item.width, item.height);
        saveMime = 'image/png';
      } catch {
        // Keep SVG dataUrl fallback
      }
    }
    const base64 = saveDataUrl.includes('base64,') ? saveDataUrl.split('base64,')[1] : '';
    if (base64) {
      onSaveToLibrary({
        id: item.id,
        name: `صورة_${item.id.slice(-5)}.${saveMime === 'image/png' ? 'png' : 'jpg'}`,
        mimeType: saveMime,
        sizeBytes: Math.round(base64.length * 0.75),
        data: base64,
        previewUrl: saveDataUrl,
        kind: 'image',
      });
      flashSavedNotice('تم حفظ الصورة تلقائياً في مكتبة «ملفاتي والوسائط»');
    }
  };

  const handleGenerateImage = async (
    customPrompt?: string,
    overrideMode?: ImageMode,
    overrideStyle?: ImageStyle
  ) => {
    const targetPrompt = (customPrompt ?? imgPrompt).trim();
    if (!targetPrompt || imgLoading) return;
    const effectiveMode = overrideMode ?? imgMode;
    const effectiveStyle = overrideStyle ?? imgStyle;

    setImgLoading(true);
    setImgError(null);
    try {
      const res = await fetch('/api/generate-image', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: targetPrompt,
          aspectRatio,
          model: imgModel,
          mode: effectiveMode,
          style: effectiveStyle,
          allowDiagramFallback: true,
        }),
      });
      const json = (await res.json()) as {
        error?: string;
        kind?: 'raster' | 'svg' | 'client_raster';
        mimeType?: string;
        dataUrl?: string;
        directUrl?: string;
        width?: number;
        height?: number;
        modelUsed?: string;
        provider?: string;
      };

      // If server IP hit Pollinations per-IP rate window, fetch directly from user's browser IP (CORS *)
      if (res.ok && json.kind === 'client_raster' && json.directUrl) {
        let fetchedClientImage = false;
        try {
          const clientRes = await fetch(json.directUrl, {
            signal: AbortSignal.timeout(25000),
          });
          const ct = (clientRes.headers.get('content-type') || '').split(';')[0].trim();
          if (clientRes.ok && ct.startsWith('image/')) {
            const blob = await clientRes.blob();
            const dataUrl = await blobToDataUrl(blob);
            if (dataUrl) {
              fetchedClientImage = true;
              await saveImageToSessionAndLibrary({
                id: `genimg_${Date.now()}`,
                prompt: targetPrompt,
                kind: 'raster',
                mimeType: ct,
                dataUrl,
                width: json.width || 1280,
                height: json.height || 720,
                modelUsed: json.modelUsed || 'Flux Realism Free',
                provider: 'pollinations-free',
                createdAtMs: Date.now(),
              });
              return;
            }
          }
        } catch {
          // Fall through to diagram fallback
        }

        if (!fetchedClientImage) {
          const fallbackRes = await fetch('/api/generate-image', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              prompt: targetPrompt,
              aspectRatio,
              model: 'gemini-diagram',
              mode: 'diagram',
              allowDiagramFallback: true,
            }),
          });
          const fallbackJson = (await fallbackRes.json()) as {
            error?: string;
            kind?: 'raster' | 'svg';
            mimeType?: string;
            dataUrl?: string;
            width?: number;
            height?: number;
            modelUsed?: string;
            provider?: string;
          };
          if (fallbackRes.ok && fallbackJson.dataUrl) {
            await saveImageToSessionAndLibrary({
              id: `genimg_${Date.now()}`,
              prompt: targetPrompt,
              kind: fallbackJson.kind || 'svg',
              mimeType: fallbackJson.mimeType || 'image/svg+xml',
              dataUrl: fallbackJson.dataUrl,
              width: fallbackJson.width || 1280,
              height: fallbackJson.height || 720,
              modelUsed: fallbackJson.modelUsed || 'diagram-studio',
              provider: fallbackJson.provider || 'diagram-studio',
              createdAtMs: Date.now(),
            });
            flashSavedNotice('محرك الصور الواقعية ينشط مجدداً كل 45 ثانية — تم توليد مخطط بصري بديل جاهز الآن');
            return;
          }
        }
      }

      if (!res.ok || !json.dataUrl) {
        setImgError(json.error || 'تعذر إنشاء الصورة حالياً.');
        return;
      }

      await saveImageToSessionAndLibrary({
        id: `genimg_${Date.now()}`,
        prompt: targetPrompt,
        kind: json.kind === 'raster' ? 'raster' : 'svg',
        mimeType: json.mimeType || 'image/png',
        dataUrl: json.dataUrl,
        width: json.width || 1280,
        height: json.height || 720,
        modelUsed: json.modelUsed || 'ai',
        provider: json.provider || 'free-studio',
        createdAtMs: Date.now(),
      });
    } catch {
      setImgError('تعذر الاتصال بخادم توليد الصور. تأكد من اتصالك وأعد المحاولة.');
    } finally {
      setImgLoading(false);
    }
  };

  const handleDownloadImageAsPng = async (item: GeneratedImageItem) => {
    try {
      const pngDataUrl =
        item.kind === 'svg'
          ? await svgDataUrlToPngDataUrl(item.dataUrl, item.width, item.height)
          : item.dataUrl;
      const res = await fetch(pngDataUrl);
      const blob = await res.blob();
      triggerBlobDownload(blob, `moeen_image_${item.id.slice(-6)}.png`);
    } catch {
      const res = await fetch(item.dataUrl);
      const blob = await res.blob();
      triggerBlobDownload(
        blob,
        `moeen_image_${item.id.slice(-6)}.${item.kind === 'svg' ? 'svg' : 'png'}`
      );
    }
  };

  const handleSendImageToChat = async (item: GeneratedImageItem) => {
    try {
      const dataUrl =
        item.kind === 'svg'
          ? await svgDataUrlToPngDataUrl(item.dataUrl, item.width, item.height)
          : item.dataUrl;
      const base64 = dataUrl.includes('base64,') ? dataUrl.split('base64,')[1] : '';
      const att: LocalAttachment = {
        id: item.id,
        name: `moeen_${item.id.slice(-5)}.png`,
        mimeType: 'image/png',
        sizeBytes: Math.round(base64.length * 0.75),
        data: base64,
        previewUrl: dataUrl,
        kind: 'image',
      };
      onAttachAndChat(att, `اشرح هذا المخطط/الصورة بالتفصيل مع أسئلة مراجعة: ${item.prompt}`);
    } catch {
      onOpenChat();
    }
  };

  const handleGenerateFile = async (override?: {
    prompt: string;
    subject: BaccalaureateSubject;
    docType: DocType;
    format: FileFormat;
  }) => {
    const p = (override?.prompt ?? filePrompt).trim();
    if (!p || fileLoading) return;
    if (override) {
      setFilePrompt(override.prompt);
      setFileSubject(override.subject);
      setDocType(override.docType);
      setFileFormat(override.format);
    }
    const targetSubject = override?.subject ?? fileSubject;
    const targetDocType = override?.docType ?? docType;
    const targetFormat = override?.format ?? fileFormat;

    setFileLoading(true);
    setFileError(null);
    try {
      const res = await fetch('/api/generate-file', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: p,
          subject: targetSubject,
          docType: targetDocType,
          fileFormat: targetFormat,
        }),
      });
      const json = (await res.json()) as {
        error?: string;
        title?: string;
        content?: string;
        suggestedFilename?: string;
        fileFormat?: FileFormat;
        docType?: DocType;
        provider?: string;
        modelUsed?: string;
        wordCount?: number;
        readingMinutes?: number;
      };
      if (!res.ok || !json.content) {
        setFileError(json.error || 'تعذر إنشاء الملف حالياً.');
        return;
      }
      const fallbackWordCount = json.content.split(/\s+/).filter(Boolean).length;
      const newFile: GeneratedFileItem = {
        id: `file_${Date.now()}`,
        title: json.title || 'مستند مُعِين AI',
        content: json.content,
        suggestedFilename: json.suggestedFilename || `moeen_doc.${targetFormat}`,
        fileFormat: json.fileFormat || targetFormat,
        docType: json.docType || targetDocType,
        subject: targetSubject,
        provider: json.provider || 'gemini-free',
        modelUsed: json.modelUsed || 'ai',
        wordCount: json.wordCount || fallbackWordCount,
        readingMinutes: json.readingMinutes || Math.max(1, Math.ceil(fallbackWordCount / 160)),
        createdAtMs: Date.now(),
      };
      setGeneratedFiles((prev) => [newFile, ...prev].slice(0, 6));

      if (onSaveToLibrary) {
        const textBytes = new TextEncoder().encode(newFile.content);
        let bin = '';
        for (let i = 0; i < textBytes.length; i += 1) {
          bin += String.fromCharCode(textBytes[i]);
        }
        onSaveToLibrary({
          id: newFile.id,
          name: `${newFile.title.slice(0, 34)}.${newFile.fileFormat === 'csv' ? 'csv' : 'md'}`,
          mimeType: newFile.fileFormat === 'csv' ? 'text/csv' : 'text/markdown',
          sizeBytes: textBytes.byteLength,
          data: btoa(bin),
          kind: 'document',
        });
        flashSavedNotice('تم حفظ الملف تلقائياً في مكتبة «ملفاتي والوسائط»');
      }
    } catch {
      setFileError('تعذر الاتصال بخادم إنشاء الملفات.');
    } finally {
      setFileLoading(false);
    }
  };

  const printSafeDocumentInHiddenFrame = (htmlDoc: string) => {
    const iframe = document.createElement('iframe');
    iframe.style.position = 'fixed';
    iframe.style.right = '0';
    iframe.style.bottom = '0';
    iframe.style.width = '0';
    iframe.style.height = '0';
    iframe.style.border = '0';
    iframe.setAttribute('aria-hidden', 'true');
    iframe.srcdoc = htmlDoc;
    iframe.onload = () => {
      window.setTimeout(() => {
        try {
          iframe.contentWindow?.focus();
          iframe.contentWindow?.print();
        } finally {
          window.setTimeout(() => {
            if (iframe.parentNode) {
              iframe.parentNode.removeChild(iframe);
            }
          }, 1500);
        }
      }, 250);
    };
    document.body.appendChild(iframe);
  };

  const handleDownloadGeneratedFile = (overrideFormat?: FileFormat) => {
    if (!generatedFile) return;
    const fmt = overrideFormat ?? generatedFile.fileFormat;
    const baseName = generatedFile.suggestedFilename.replace(/\.[^.]+$/, '');
    const subjectLabel =
      SUBJECT_LIST.find((s) => s.id === generatedFile.subject)?.label || 'مادة دراسية';
    const docTypeLabel = DOC_TYPE_LABELS[generatedFile.docType] || 'مستند تعليمي';

    if (fmt === 'pdf') {
      const printableHtml = markdownToSafeRtlDocument(
        generatedFile.title,
        generatedFile.content,
        false,
        { subjectLabel, docTypeLabel }
      );
      printSafeDocumentInHiddenFrame(printableHtml);
      return;
    }
    if (fmt === 'csv') {
      const blob = new Blob([`\uFEFF${generatedFile.content}`], {
        type: 'text/csv;charset=utf-8',
      });
      triggerBlobDownload(blob, `${baseName}.csv`);
      return;
    }
    if (fmt === 'doc') {
      const html = markdownToSafeRtlDocument(generatedFile.title, generatedFile.content, true, {
        subjectLabel,
        docTypeLabel,
      });
      const blob = new Blob([`\uFEFF${html}`], {
        type: 'application/msword;charset=utf-8',
      });
      triggerBlobDownload(blob, `${baseName}.doc`);
      return;
    }
    if (fmt === 'html') {
      const html = markdownToSafeRtlDocument(generatedFile.title, generatedFile.content, false, {
        subjectLabel,
        docTypeLabel,
      });
      const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
      triggerBlobDownload(blob, `${baseName}.html`);
      return;
    }
    const blob = new Blob([generatedFile.content], {
      type: fmt === 'md' ? 'text/markdown;charset=utf-8' : 'text/plain;charset=utf-8',
    });
    triggerBlobDownload(blob, `${baseName}.${fmt === 'md' ? 'md' : 'txt'}`);
  };

  const handleSendFileToChat = () => {
    if (!generatedFile) return;
    const textBytes = new TextEncoder().encode(generatedFile.content);
    let bin = '';
    for (let i = 0; i < textBytes.length; i += 1) {
      bin += String.fromCharCode(textBytes[i]);
    }
    const base64 = btoa(bin);
    const att: LocalAttachment = {
      id: generatedFile.id,
      name: `${generatedFile.title.slice(0, 30)}.md`,
      mimeType: 'text/markdown',
      sizeBytes: textBytes.byteLength,
      data: base64,
      kind: 'document',
    };
    onAttachAndChat(att, `راجع هذا الملف واختبرني في أهم نقاطه:\n${generatedFile.title}`);
  };

  const activeImage = generatedImages[0] || null;
  const csvPreviewRows = useMemo(() => {
    if (!generatedFile || generatedFile.fileFormat !== 'csv') return [];
    return parseCsvRows(generatedFile.content);
  }, [generatedFile]);

  return (
    <div className="flex-1 overflow-y-auto bg-white dark:bg-[#11162A] rounded-2xl border border-indigo-100 dark:border-slate-800 p-4 sm:p-6 space-y-6">
      {/* Studio Header Banner */}
      <div className="rounded-2xl bg-gradient-to-l from-[#120A3A] via-[#241670] to-[#3B21B5] text-white p-5 sm:p-6 flex flex-wrap items-center justify-between gap-4 shadow-md print:hidden">
        <div className="space-y-1.5 max-w-2xl">
          <div className="text-[11px] font-semibold text-sky-200 flex items-center gap-1.5">
            <Wand2 className="w-3.5 h-3.5" />
            <span>استوديو مُعِين الإبداعي · مجاني 100% للصور الواقعية والملفات العربية</span>
          </div>
          <h2 className="text-lg sm:text-2xl font-extrabold leading-tight text-balance">
            توليد الصور الواقعية والمخططات وإنشاء الملفات العربية الاحترافية
          </h2>
          <p className="text-xs sm:text-sm text-indigo-100/90 leading-relaxed">
            أنشئ صوراً واقعية وفنية ومخططات تعليمية مجاناً بصيغة PNG/SVG، أو صمّم مذكرات Word وملفات PDF وجداول Excel باللغة العربية الفصحى السليمة.
          </p>
        </div>

        {/* Mode Switcher */}
        <div className="flex items-center gap-1.5 p-1.5 rounded-2xl bg-white/10 border border-white/15 shrink-0">
          <button
            type="button"
            onClick={() => setStudioTab('images')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition-all whitespace-nowrap shrink-0 ${
              studioTab === 'images'
                ? 'bg-white text-[#3E1EC4] shadow-sm'
                : 'text-indigo-100 hover:bg-white/10'
            }`}
          >
            <ImageIcon className="w-4 h-4" />
            <span>توليد الصور والمخططات</span>
          </button>
          <button
            type="button"
            onClick={() => setStudioTab('files')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition-all whitespace-nowrap shrink-0 ${
              studioTab === 'files'
                ? 'bg-white text-[#3E1EC4] shadow-sm'
                : 'text-indigo-100 hover:bg-white/10'
            }`}
          >
            <FileText className="w-4 h-4" />
            <span>صانع الملفات والملخصات</span>
          </button>
        </div>
      </div>

      {savedNotice && (
        <div className="rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/60 px-4 py-2 text-xs font-bold text-emerald-700 dark:text-emerald-300 flex items-center gap-2 print:hidden">
          <Check className="w-4 h-4 shrink-0" />
          <span>{savedNotice}</span>
        </div>
      )}

      {studioTab === 'images' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Controls Column */}
          <div className="lg:col-span-5 space-y-4 p-4 rounded-2xl bg-[#FAFBFD] dark:bg-slate-900/70 border border-indigo-100 dark:border-slate-800">
            <div className="space-y-1.5">
              <label className="text-xs font-extrabold text-slate-800 dark:text-slate-100 flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 text-[#5028E0] dark:text-indigo-300" />
                <span>وصف الصورة الواقعية أو المخطط المطلوب</span>
              </label>
              <textarea
                rows={4}
                value={imgPrompt}
                onChange={(e) => setImgPrompt(e.target.value)}
                placeholder="مثال: صورة واقعية لمكتبة هادئة ليلاً بإضاءة ذهبية، أو مخطط يشرح الفرق بين التمويل المباشر وغير المباشر..."
                className="w-full p-3 rounded-xl bg-white dark:bg-slate-950 border border-indigo-200 dark:border-slate-700 text-xs sm:text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/30 resize-none"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="space-y-1">
                <label className="font-bold text-slate-700 dark:text-slate-300 block">
                  محرك التوليد المجاني
                </label>
                <select
                  value={imgModel}
                  onChange={(e) => setImgModel(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-white dark:bg-slate-950 border border-indigo-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 font-semibold"
                >
                  <option value="auto">تلقائي ذكي (صور واقعية + مخطط بصري)</option>
                  <option value="pollinations-flux">Flux Realism (صور واقعية مجانية)</option>
                  <option value="pollinations-sana">Sana Art (صور فنية سريعة مجانية)</option>
                  <option value="gemini-diagram">مخطط تعليمي عربي (SVG/PNG مجاني)</option>
                </select>
              </div>

              <div className="space-y-1">
                <label className="font-bold text-slate-700 dark:text-slate-300 block">
                  الأسلوب والأبعاد
                </label>
                <div className="flex gap-1.5">
                  <select
                    value={imgMode === 'diagram' ? 'diagram' : imgStyle}
                    onChange={(e) => {
                      const val = e.target.value;
                      if (val === 'diagram') {
                        setImgMode('diagram');
                      } else {
                        setImgMode('auto');
                        setImgStyle(val as ImageStyle);
                      }
                    }}
                    className="flex-1 px-2.5 py-2 rounded-xl bg-white dark:bg-slate-950 border border-indigo-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 font-semibold"
                  >
                    <option value="realistic">تصوير واقعي 8K</option>
                    <option value="3d">تصميم 3D عصري</option>
                    <option value="cinematic">لقطة سينمائية</option>
                    <option value="artistic">رسم فني</option>
                    <option value="diagram">مخطط تعليمي عربي</option>
                  </select>
                  <select
                    value={aspectRatio}
                    onChange={(e) => setAspectRatio(e.target.value as AspectRatio)}
                    className="w-20 px-2 py-2 rounded-xl bg-white dark:bg-slate-950 border border-indigo-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 font-semibold"
                    dir="ltr"
                  >
                    <option value="16:9">16:9</option>
                    <option value="1:1">1:1</option>
                    <option value="4:3">4:3</option>
                    <option value="3:4">3:4</option>
                  </select>
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => void handleGenerateImage()}
              disabled={imgLoading || !imgPrompt.trim()}
              className="w-full py-3 rounded-xl bg-gradient-to-l from-[#5028E0] to-[#6B46F6] hover:from-[#4320C7] hover:to-[#5B35EB] disabled:opacity-55 text-white text-xs sm:text-sm font-extrabold flex items-center justify-center gap-2 transition-all shadow-sm whitespace-nowrap"
            >
              {imgLoading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>جاري تصميم وتوليد الصورة...</span>
                </>
              ) : (
                <>
                  <Wand2 className="w-4 h-4" />
                  <span>توليد الصورة مجاناً</span>
                </>
              )}
            </button>

            {imgError && (
              <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs text-rose-700 dark:text-rose-300">
                {imgError}
              </div>
            )}

            <div className="space-y-2 pt-2 border-t border-indigo-100 dark:border-slate-800">
              <div className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
                أفكار جاهزة بضغطة واحدة:
              </div>
              <div className="flex flex-wrap gap-1.5">
                {IMAGE_PRESETS.map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => {
                      setImgPrompt(preset.prompt);
                      setImgMode(preset.mode);
                      setImgStyle(preset.style);
                      void handleGenerateImage(preset.prompt, preset.mode, preset.style);
                    }}
                    className="px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-950 border border-indigo-200/80 dark:border-slate-700 hover:border-[#5028E0] text-[11px] font-semibold text-slate-700 dark:text-slate-200 transition-colors"
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Preview & Gallery Column */}
          <div className="lg:col-span-7 space-y-4">
            {activeImage ? (
              <div className="rounded-2xl border border-indigo-100 dark:border-slate-800 bg-[#FAFBFD] dark:bg-slate-900/70 p-4 space-y-3">
                <div className="rounded-xl overflow-hidden border border-indigo-100 dark:border-slate-800 bg-white dark:bg-slate-950 flex items-center justify-center">
                  <img
                    src={activeImage.dataUrl}
                    alt={activeImage.prompt}
                    referrerPolicy="no-referrer"
                    className="w-full max-h-[460px] object-contain"
                  />
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="text-slate-500 dark:text-slate-400">
                    المحرك: <strong className="text-slate-800 dark:text-slate-200">{activeImage.modelUsed}</strong> ·{' '}
                    <span className="tabular-nums">
                      {activeImage.width}×{activeImage.height}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void handleDownloadImageAsPng(activeImage)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#5028E0] hover:bg-[#4320C7] text-white font-bold transition-colors whitespace-nowrap"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>تحميل PNG</span>
                    </button>

                    {activeImage.kind === 'svg' && (
                      <button
                        type="button"
                        onClick={async () => {
                          const res = await fetch(activeImage.dataUrl);
                          const blob = await res.blob();
                          triggerBlobDownload(blob, `moeen_diagram_${activeImage.id.slice(-6)}.svg`);
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white dark:bg-slate-800 border border-indigo-200 dark:border-slate-700 hover:border-[#5028E0] text-slate-800 dark:text-slate-100 font-bold whitespace-nowrap"
                      >
                        <Layers className="w-3.5 h-3.5" />
                        <span>تحميل SVG</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => void handleSendImageToChat(activeImage)}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-bold transition-colors whitespace-nowrap"
                    >
                      <MessageSquare className="w-3.5 h-3.5" />
                      <span>اشرحها في الدردشة</span>
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <div className="rounded-2xl border-2 border-dashed border-indigo-200 dark:border-slate-700 bg-[#FAFBFD] dark:bg-slate-900/40 p-10 text-center space-y-3">
                <div className="w-14 h-14 mx-auto rounded-2xl bg-indigo-50 dark:bg-indigo-950/60 text-[#5028E0] dark:text-indigo-300 flex items-center justify-center">
                  <ImageIcon className="w-7 h-7" />
                </div>
                <div className="text-sm font-extrabold text-slate-900 dark:text-white">
                  معاينة الصورة الواقعية أو المخطط ستظهر هنا
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto leading-relaxed">
                  اكتب وصفاً بالعربية أو الإنجليزية ليقوم مُعِين AI بتوليد صورة واقعية أو مخطط تعليمي مجاني جاهز للتحميل بصيغة PNG.
                </p>
              </div>
            )}

            {generatedImages.length > 1 && (
              <div className="space-y-2">
                <div className="text-xs font-bold text-slate-700 dark:text-slate-300">
                  الصور المولّدة في هذه الجلسة ({generatedImages.length})
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  {generatedImages.map((imgItem) => (
                    <button
                      key={imgItem.id}
                      type="button"
                      onClick={() =>
                        setGeneratedImages((prev) => [
                          imgItem,
                          ...prev.filter((x) => x.id !== imgItem.id),
                        ])
                      }
                      className="rounded-xl overflow-hidden border border-indigo-100 dark:border-slate-800 hover:border-[#5028E0] bg-white dark:bg-slate-950 p-1.5 text-right space-y-1"
                    >
                      <img
                        src={imgItem.dataUrl}
                        alt={imgItem.prompt}
                        referrerPolicy="no-referrer"
                        className="w-full h-20 object-cover rounded-lg"
                      />
                      <div className="text-[10px] font-semibold text-slate-700 dark:text-slate-300 truncate">
                        {imgItem.prompt}
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      ) : (
        /* File Generator Studio */
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <div className="lg:col-span-5 space-y-4 p-4 rounded-2xl bg-[#FAFBFD] dark:bg-slate-900/70 border border-indigo-100 dark:border-slate-800 print:hidden">
            <div className="space-y-1.5">
              <label className="text-xs font-extrabold text-slate-800 dark:text-slate-100 flex items-center gap-1.5">
                <FileText className="w-4 h-4 text-[#5028E0] dark:text-indigo-300" />
                <span>موضوع الملف ومحتواه المطلوب</span>
              </label>
              <textarea
                rows={4}
                value={filePrompt}
                onChange={(e) => setFilePrompt(e.target.value)}
                placeholder="مثال: أنشئ مذكرة عربية منسقة عن الزكاة والتمويل الإسلامي مع أمثلة محلولة وجدول مقارنة..."
                className="w-full p-3 rounded-xl bg-white dark:bg-slate-950 border border-indigo-200 dark:border-slate-700 text-xs sm:text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/30 resize-none"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="space-y-1">
                <label className="font-bold text-slate-700 dark:text-slate-300 block">
                  المادة الدراسية
                </label>
                <select
                  value={fileSubject}
                  onChange={(e) => setFileSubject(e.target.value as BaccalaureateSubject)}
                  className="w-full px-3 py-2 rounded-xl bg-white dark:bg-slate-950 border border-indigo-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 font-semibold"
                >
                  {SUBJECT_LIST.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label className="font-bold text-slate-700 dark:text-slate-300 block">
                  نوع الملف التعليمي
                </label>
                <select
                  value={docType}
                  onChange={(e) => setDocType(e.target.value as DocType)}
                  className="w-full px-3 py-2 rounded-xl bg-white dark:bg-slate-950 border border-indigo-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 font-semibold"
                >
                  <option value="summary">مذكرة شرح ومراجعة</option>
                  <option value="exam">نموذج امتحان + الحل</option>
                  <option value="worksheet">ورقة عمل وتمارين</option>
                  <option value="schedule">جدول مقارنات ومذاكرة</option>
                  <option value="flashcards">بطاقات سؤال وجواب</option>
                </select>
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block">
                صيغة التصدير
              </label>
              <div className="grid grid-cols-3 sm:grid-cols-5 gap-1.5 text-xs">
                {(
                  [
                    { id: 'doc', label: 'Word (.doc)' },
                    { id: 'pdf', label: 'PDF احترافي' },
                    { id: 'csv', label: 'Excel (.csv)' },
                    { id: 'html', label: 'HTML' },
                    { id: 'md', label: 'Markdown' },
                  ] as { id: FileFormat; label: string }[]
                ).map((fmt) => (
                  <button
                    key={fmt.id}
                    type="button"
                    onClick={() => setFileFormat(fmt.id)}
                    className={`py-2 px-2 rounded-xl border font-bold transition-colors text-[11px] whitespace-nowrap ${
                      fileFormat === fmt.id
                        ? 'bg-[#5028E0] text-white border-[#5028E0]'
                        : 'bg-white dark:bg-slate-950 border-indigo-200 dark:border-slate-700 text-slate-700 dark:text-slate-200'
                    }`}
                  >
                    {fmt.label}
                  </button>
                ))}
              </div>
            </div>

            <button
              type="button"
              onClick={() => void handleGenerateFile()}
              disabled={fileLoading || !filePrompt.trim()}
              className="w-full py-3 rounded-xl bg-gradient-to-l from-[#5028E0] to-[#6B46F6] hover:from-[#4320C7] hover:to-[#5B35EB] disabled:opacity-55 text-white text-xs sm:text-sm font-extrabold flex items-center justify-center gap-2 transition-all shadow-sm whitespace-nowrap"
            >
              {fileLoading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>جاري تأليف وتنسيق الملف بالعربية الفصحى...</span>
                </>
              ) : (
                <>
                  <FileText className="w-4 h-4" />
                  <span>إنشاء وتجهيز الملف الآن</span>
                </>
              )}
            </button>

            {fileError && (
              <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs text-rose-700 dark:text-rose-300">
                {fileError}
              </div>
            )}

            <div className="space-y-2 pt-2 border-t border-indigo-100 dark:border-slate-800">
              <div className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
                قوالب ملفات جاهزة:
              </div>
              <div className="flex flex-wrap gap-1.5">
                {FILE_PRESETS.map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => void handleGenerateFile(preset)}
                    className="px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-950 border border-indigo-200/80 dark:border-slate-700 hover:border-[#5028E0] text-[11px] font-semibold text-slate-700 dark:text-slate-200 transition-colors"
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* File Preview & Download Actions */}
          <div className="lg:col-span-7 space-y-3">
            {generatedFile ? (
              <div className="rounded-2xl border border-indigo-100 dark:border-slate-800 bg-white dark:bg-slate-950 overflow-hidden">
                {/* Clean Arabic Editorial Document Header */}
                <div className="bg-gradient-to-l from-[#1B1254] to-[#3B21B5] text-white px-5 py-4 space-y-1">
                  <div className="flex flex-wrap items-center gap-2 text-[11px] text-indigo-200">
                    <span>{SUBJECT_LIST.find((s) => s.id === generatedFile.subject)?.label}</span>
                    <span aria-hidden="true">·</span>
                    <span>{DOC_TYPE_LABELS[generatedFile.docType]}</span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">{generatedFile.wordCount} كلمة</span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">قراءة ~{generatedFile.readingMinutes} د</span>
                  </div>
                  <h3 className="text-base sm:text-lg font-extrabold leading-snug text-balance">
                    {generatedFile.title}
                  </h3>
                </div>

                {/* Export Action Bar */}
                <div className="flex flex-wrap items-center justify-between gap-2 px-4 sm:px-5 py-3 bg-[#FAFBFD] dark:bg-slate-900/60 border-b border-indigo-100 dark:border-slate-800 text-xs print:hidden">
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate max-w-[220px]" dir="ltr">
                    {generatedFile.suggestedFilename}
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleDownloadGeneratedFile('doc')}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#5028E0] hover:bg-[#4320C7] text-white font-bold whitespace-nowrap"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Word (.doc)</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleDownloadGeneratedFile('pdf')}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-900 dark:bg-slate-800 hover:bg-slate-800 text-white font-bold whitespace-nowrap"
                    >
                      <Printer className="w-3.5 h-3.5" />
                      <span>PDF / طباعة</span>
                    </button>

                    {generatedFile.fileFormat === 'csv' && (
                      <button
                        type="button"
                        onClick={() => handleDownloadGeneratedFile('csv')}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold whitespace-nowrap"
                      >
                        <FileSpreadsheet className="w-3.5 h-3.5" />
                        <span>Excel (.csv)</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => handleDownloadGeneratedFile('html')}
                      className="inline-flex items-center gap-1.5 px-2.5 py-2 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-[#5028E0] dark:text-indigo-300 font-bold whitespace-nowrap"
                    >
                      <FileCode2 className="w-3.5 h-3.5" />
                      <span>HTML</span>
                    </button>

                    <button
                      type="button"
                      onClick={async () => {
                        await navigator.clipboard.writeText(generatedFile.content);
                        setCopiedFile(true);
                        window.setTimeout(() => setCopiedFile(false), 1800);
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-2 rounded-xl border border-indigo-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 font-semibold whitespace-nowrap"
                    >
                      {copiedFile ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copiedFile ? 'نُسخ' : 'نسخ'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleSendFileToChat}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-bold whitespace-nowrap"
                    >
                      <MessageSquare className="w-3.5 h-3.5" />
                      <span>اختبرني فيه</span>
                    </button>
                  </div>
                </div>

                {/* Clean RTL Page Preview */}
                <div ref={printableRef} className="max-h-[540px] overflow-y-auto p-5 sm:p-6">
                  {generatedFile.fileFormat === 'csv' && csvPreviewRows.length > 0 ? (
                    <div className="overflow-x-auto rounded-xl border border-indigo-100 dark:border-slate-800">
                      <table dir="rtl" className="w-full text-xs text-right border-collapse tabular-nums">
                        <thead>
                          <tr className="bg-indigo-50 dark:bg-slate-800/80 text-slate-900 dark:text-white">
                            {csvPreviewRows[0].map((col, cIdx) => (
                              <th
                                key={cIdx}
                                className="px-3 py-2.5 font-extrabold border-b border-indigo-100 dark:border-slate-700"
                              >
                                {col}
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-indigo-100/70 dark:divide-slate-800">
                          {csvPreviewRows.slice(1).map((row, rIdx) => (
                            <tr
                              key={rIdx}
                              className="odd:bg-white even:bg-[#FAFBFD] dark:odd:bg-slate-950 dark:even:bg-slate-900/50"
                            >
                              {row.map((cell, cIdx) => (
                                <td key={cIdx} className="px-3 py-2.5 text-slate-700 dark:text-slate-200 leading-relaxed">
                                  {cell}
                                </td>
                              ))}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  ) : (
                    <MarkdownRenderer content={generatedFile.content} />
                  )}
                </div>
              </div>
            ) : (
              <div className="rounded-2xl border-2 border-dashed border-indigo-200 dark:border-slate-700 bg-[#FAFBFD] dark:bg-slate-900/40 p-10 text-center space-y-3 print:hidden">
                <div className="w-14 h-14 mx-auto rounded-2xl bg-indigo-50 dark:bg-indigo-950/60 text-[#5028E0] dark:text-indigo-300 flex items-center justify-center">
                  <FileText className="w-7 h-7" />
                </div>
                <div className="text-sm font-extrabold text-slate-900 dark:text-white">
                  معاينة المستند العربي ستظهر هنا بتصميم جاهز للطباعة
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto leading-relaxed">
                  اختر نوع الملف (مذكرة، امتحان، ورقة عمل، أو جدول Excel)، واضغط «إنشاء وتجهيز الملف الآن» لتحميله بصيغة Word أو PDF أو CSV فوراً.
                </p>
              </div>
            )}

            {generatedFiles.length > 1 && (
              <div className="space-y-2 print:hidden">
                <div className="text-xs font-bold text-slate-700 dark:text-slate-300">
                  الملفات المولّدة في هذه الجلسة ({generatedFiles.length})
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {generatedFiles.map((fItem) => (
                    <button
                      key={fItem.id}
                      type="button"
                      onClick={() =>
                        setGeneratedFiles((prev) => [
                          fItem,
                          ...prev.filter((x) => x.id !== fItem.id),
                        ])
                      }
                      className={`p-3 rounded-xl border text-right transition-colors ${
                        fItem.id === generatedFile?.id
                          ? 'bg-indigo-50/70 dark:bg-indigo-950/40 border-[#5028E0]'
                          : 'bg-white dark:bg-slate-950 border-indigo-100 dark:border-slate-800 hover:border-[#5028E0]'
                      }`}
                    >
                      <div className="text-xs font-bold text-slate-900 dark:text-white truncate">
                        {fItem.title}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums mt-0.5">
                        {DOC_TYPE_LABELS[fItem.docType]} · {fItem.wordCount} كلمة
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
