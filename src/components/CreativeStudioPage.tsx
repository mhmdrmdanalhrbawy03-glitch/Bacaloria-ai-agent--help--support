import { useRef, useState } from 'react';
import {
  Check,
  Coins,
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
  orcaCreditsNeeded?: boolean;
  edenCreditsNeeded?: boolean;
  createdAtMs: number;
}

interface GeneratedFileItem {
  id: string;
  title: string;
  content: string;
  suggestedFilename: string;
  fileFormat: FileFormat;
  docType: DocType;
  provider: string;
  modelUsed: string;
  createdAtMs: number;
}

interface CreativeStudioPageProps {
  initialSubject?: BaccalaureateSubject;
  onAttachAndChat: (attachment: LocalAttachment, suggestedPrompt: string) => void;
  onSaveToLibrary?: (attachment: LocalAttachment) => void;
  onOpenChat: () => void;
}

const IMAGE_PRESETS = [
  {
    label: 'مخطط الحلقة الفاضلة (مالية)',
    prompt:
      'مخطط بصري تعليمي منسّق يشرح الدورة الحميدة (الحلقة الفاضلة) في الثقافة المالية: الأموال ← الاستثمار ← التوظيف ← الاستهلاك ← الإيرادات الضريبية مع شرح مختصر لكل مرحلة.',
  },
  {
    label: 'الفرق بين الأسهم والسندات',
    prompt:
      'إنفوجرافيك مقارنة بين الأسهم والسندات لطلاب البكالوريا: الملكية مقابل المديونية، العائد (أرباح أم فائدة ثابتة)، والمخاطر.',
  },
  {
    label: 'قوانين الفيزياء — الميكانيك',
    prompt:
      'بطاقة مراجعة بصرية لقوانين نيوتن الثلاثة والسقوط الشاقولي مع وحدات القياس الدولية SI.',
  },
  {
    label: 'غلاف مذكرة بكالوريا إبداعي',
    prompt:
      'Modern cosmic royal blue and violet 3D illustration of glowing books, mathematical geometry, and AI light beams for a high school study notebook cover, clean composition',
  },
];

const FILE_PRESETS: { label: string; prompt: string; subject: BaccalaureateSubject; docType: DocType; format: FileFormat }[] = [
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
    label: 'ملخص أزمنة الإنجليزية + أمثلة',
    prompt:
      'ملخص منظم لأهم أزمنة اللغة الإنجليزية للبكالوريا (التكوين، الاستخدام، الكلمات الدالة، النفي والسؤال، وأمثلة نموذجية).',
    subject: 'languages',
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

function markdownToSafeRtlDocument(title: string, markdown: string, forWord: boolean): string {
  const lines = markdown.replace(/\r\n/g, '\n').split('\n');
  const htmlParts: string[] = [];
  let inUl = false;
  let inOl = false;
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

  const flushTable = () => {
    if (tableRows.length === 0) return;
    htmlParts.push('<table>');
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
      flushTable();
      continue;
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
      htmlParts.push(`<h1>${formatInlineSafe(trimmed.slice(2))}</h1>`);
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
  flushTable();

  const bodyHtml = htmlParts.join('\n');
  const wordAttr = forWord ? ' xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word"' : '';

  return `<!DOCTYPE html>
<html lang="ar" dir="rtl"${wordAttr}>
<head>
<meta charset="UTF-8" />
<title>${escapeHtml(title)}</title>
<style>
  body { font-family: 'Segoe UI', Tahoma, Arial, sans-serif; direction: rtl; color: #0f172a; line-height: 1.8; max-width: 820px; margin: 28px auto; padding: 0 20px; }
  h1 { color: #3d1cc4; border-bottom: 2px solid #e0e7ff; padding-bottom: 8px; font-size: 22px; }
  h2 { color: #5028e0; margin-top: 22px; font-size: 17px; }
  h3 { color: #0f766e; margin-top: 16px; font-size: 15px; }
  table { width: 100%; border-collapse: collapse; margin: 14px 0; font-size: 13px; }
  th, td { border: 1px solid #cbd5e1; padding: 8px 10px; text-align: right; }
  th { background-color: #eef2ff; color: #1e1b4b; }
  ul, ol { padding-right: 22px; }
  li { margin-bottom: 6px; }
  code { background: #f1f5f9; padding: 2px 6px; border-radius: 4px; font-family: Consolas, monospace; }
  .brand-footer { margin-top: 32px; padding-top: 12px; border-top: 1px solid #e2e8f0; color: #475569; font-size: 12px; text-align: center; }
</style>
</head>
<body>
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
  const [generatedFile, setGeneratedFile] = useState<GeneratedFileItem | null>(null);
  const [copiedFile, setCopiedFile] = useState(false);

  const printableRef = useRef<HTMLDivElement | null>(null);

  const flashSavedNotice = (label: string) => {
    setSavedNotice(label);
    window.setTimeout(() => setSavedNotice(null), 2600);
  };

  const handleGenerateImage = async (customPrompt?: string) => {
    const targetPrompt = (customPrompt ?? imgPrompt).trim();
    if (!targetPrompt || imgLoading) return;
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
          mode: imgMode,
          allowDiagramFallback: true,
        }),
      });
      const json = (await res.json()) as {
        error?: string;
        kind?: 'raster' | 'svg';
        mimeType?: string;
        dataUrl?: string;
        width?: number;
        height?: number;
        modelUsed?: string;
        provider?: string;
        orcaCreditsNeeded?: boolean;
        edenCreditsNeeded?: boolean;
      };
      if (!res.ok || !json.dataUrl) {
        setImgError(json.error || 'تعذر إنشاء الصورة حالياً.');
        return;
      }
      const item: GeneratedImageItem = {
        id: `genimg_${Date.now()}`,
        prompt: targetPrompt,
        kind: json.kind || 'svg',
        mimeType: json.mimeType || 'image/png',
        dataUrl: json.dataUrl,
        width: json.width || 1280,
        height: json.height || 720,
        modelUsed: json.modelUsed || 'ai',
        provider: json.provider || 'diagram-studio',
        orcaCreditsNeeded: Boolean(json.orcaCreditsNeeded),
        edenCreditsNeeded: Boolean(json.edenCreditsNeeded),
        createdAtMs: Date.now(),
      };
      setGeneratedImages((prev) => [item, ...prev].slice(0, 8));

      if (onSaveToLibrary) {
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
            name: `صورة_${item.id.slice(-5)}.${saveMime === 'image/png' ? 'png' : 'svg'}`,
            mimeType: saveMime,
            sizeBytes: Math.round(base64.length * 0.75),
            data: base64,
            previewUrl: saveDataUrl,
            kind: 'image',
          });
          flashSavedNotice('تم حفظ الصورة تلقائياً في مكتبة «ملفاتي والوسائط»');
        }
      }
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
      // Fallback to raw dataUrl download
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
      };
      if (!res.ok || !json.content) {
        setFileError(json.error || 'تعذر إنشاء الملف حالياً.');
        return;
      }
      const newFile: GeneratedFileItem = {
        id: `file_${Date.now()}`,
        title: json.title || 'مستند مُعِين AI',
        content: json.content,
        suggestedFilename: json.suggestedFilename || `moeen_doc.${targetFormat}`,
        fileFormat: json.fileFormat || targetFormat,
        docType: json.docType || targetDocType,
        provider: json.provider || 'gemini',
        modelUsed: json.modelUsed || 'ai',
        createdAtMs: Date.now(),
      };
      setGeneratedFile(newFile);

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

  const handleDownloadGeneratedFile = (overrideFormat?: FileFormat) => {
    if (!generatedFile) return;
    const fmt = overrideFormat ?? generatedFile.fileFormat;
    const baseName = generatedFile.suggestedFilename.replace(/\.[^.]+$/, '');

    if (fmt === 'pdf') {
      window.print();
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
      const html = markdownToSafeRtlDocument(generatedFile.title, generatedFile.content, true);
      const blob = new Blob([`\uFEFF${html}`], {
        type: 'application/msword;charset=utf-8',
      });
      triggerBlobDownload(blob, `${baseName}.doc`);
      return;
    }
    if (fmt === 'html') {
      const html = markdownToSafeRtlDocument(generatedFile.title, generatedFile.content, false);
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

  return (
    <div className="flex-1 overflow-y-auto bg-white dark:bg-[#11162A] rounded-2xl border border-indigo-100 dark:border-slate-800 p-4 sm:p-6 space-y-6">
      {/* Studio Header Banner */}
      <div className="rounded-2xl bg-gradient-to-l from-[#120A3A] via-[#241670] to-[#3B21B5] text-white p-5 sm:p-6 flex flex-wrap items-center justify-between gap-4 shadow-md print:hidden">
        <div className="space-y-1.5 max-w-2xl">
          <div className="inline-flex items-center gap-1.5 text-[11px] font-bold text-sky-200 bg-white/10 px-3 py-1 rounded-full border border-white/15">
            <Wand2 className="w-3.5 h-3.5" />
            <span>استوديو مُعِين الإبداعي — مدعوم بـ OrcaRouter و Eden AI والذكاء التوليدي</span>
          </div>
          <h2 className="text-lg sm:text-2xl font-extrabold leading-tight text-balance">
            توليد الصور والمخططات التعليمية وإنشاء الملفات الفورية
          </h2>
          <p className="text-xs sm:text-sm text-indigo-100/90 leading-relaxed">
            أنشئ صوراً ومخططات بصرية احترافية قابلة للتحميل بصيغة PNG/SVG، أو اصنع مذكرات Word وملفات PDF وجداول Excel جاهزة للمذاكرة والطباعة.
          </p>
        </div>

        {/* Mode Switcher */}
        <div className="flex items-center gap-1.5 p-1.5 rounded-2xl bg-white/10 border border-white/15 shrink-0">
          <button
            type="button"
            onClick={() => setStudioTab('images')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition-all whitespace-nowrap ${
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
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition-all whitespace-nowrap ${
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
                <span>وصف الصورة أو المخطط المطلوب</span>
              </label>
              <textarea
                rows={4}
                value={imgPrompt}
                onChange={(e) => setImgPrompt(e.target.value)}
                placeholder="مثال: صمّم مخططاً بصرياً يشرح الفرق بين التمويل المباشر وغير المباشر، أو صف صورة إبداعية..."
                className="w-full p-3 rounded-xl bg-white dark:bg-slate-950 border border-indigo-200 dark:border-slate-700 text-xs sm:text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/30 resize-none"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="space-y-1">
                <label className="font-bold text-slate-700 dark:text-slate-300 block">
                  محرك التوليد
                </label>
                <select
                  value={imgModel}
                  onChange={(e) => setImgModel(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-white dark:bg-slate-950 border border-indigo-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 font-semibold"
                >
                  <option value="auto">تلقائي ذكي (OrcaRouter + Eden AI + المخطط البصري)</option>
                  <option value="edenai">Eden AI (OpenAI / Stability AI)</option>
                  <option value="minimax/minimax-h3-image-highspeed">MiniMax H3 Image (OrcaRouter)</option>
                  <option value="google/imagen-4.0-fast-generate-001">Imagen 4 Fast (OrcaRouter)</option>
                  <option value="gpt-image-2.5-flare">GPT Image 2.5 (OrcaRouter)</option>
                </select>
              </div>

              <div className="space-y-1">
                <label className="font-bold text-slate-700 dark:text-slate-300 block">
                  نوع التصميم والأبعاد
                </label>
                <div className="flex gap-1.5">
                  <select
                    value={imgMode}
                    onChange={(e) => setImgMode(e.target.value as ImageMode)}
                    className="flex-1 px-2.5 py-2 rounded-xl bg-white dark:bg-slate-950 border border-indigo-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 font-semibold"
                  >
                    <option value="auto">تلقائي</option>
                    <option value="diagram">مخطط تعليمي</option>
                    <option value="raster">صورة فنية</option>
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
              className="w-full py-3 rounded-xl bg-gradient-to-l from-[#5028E0] to-[#6B46F6] hover:from-[#4320C7] hover:to-[#5B35EB] disabled:opacity-55 text-white text-xs sm:text-sm font-extrabold flex items-center justify-center gap-2 transition-all shadow-sm"
            >
              {imgLoading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>جاري تصميم وتوليد الصورة...</span>
                </>
              ) : (
                <>
                  <Wand2 className="w-4 h-4" />
                  <span>توليد الصورة الآن</span>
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
                      void handleGenerateImage(preset.prompt);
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
                {(activeImage.orcaCreditsNeeded || activeImage.edenCreditsNeeded) && activeImage.kind === 'svg' && (
                  <div className="px-3.5 py-2 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60 text-[11px] text-amber-800 dark:text-amber-200 flex items-center gap-2">
                    <Coins className="w-4 h-4 shrink-0" />
                    <span>
                      تم إنشاء <strong>مخطط بصري تعليمي (PNG/SVG) مجاني</strong> لأن أرصدة OrcaRouter / Eden AI للصور الواقعية تحتاج شحناً. يمكنك تحميل الصورة فوراً أو شحن الرصيد للصور الواقعية.
                    </span>
                  </div>
                )}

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
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#5028E0] hover:bg-[#4320C7] text-white font-bold transition-colors"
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
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white dark:bg-slate-800 border border-indigo-200 dark:border-slate-700 hover:border-[#5028E0] text-slate-800 dark:text-slate-100 font-bold"
                      >
                        <Layers className="w-3.5 h-3.5" />
                        <span>تحميل SVG</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => void handleSendImageToChat(activeImage)}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-bold transition-colors"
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
                  معاينة الصورة أو المخطط التعليمي ستظهر هنا
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto leading-relaxed">
                  اكتب وصفاً أو اختر فكرة جاهزة على اليمين ليقوم مُعِين AI بتوليد صورة أو مخطط بصري جاهز للتحميل بصيغة PNG.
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
                <span>محتوى وموضوع الملف المطلوب</span>
              </label>
              <textarea
                rows={4}
                value={filePrompt}
                onChange={(e) => setFilePrompt(e.target.value)}
                placeholder="مثال: أنشئ مذكرة شاملة عن الزكاة والتمويل الإسلامي في الثقافة المالية مع أمثلة محلولة وجدول مقارنة..."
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
                صيغة التحميل
              </label>
              <div className="grid grid-cols-3 sm:grid-cols-5 gap-1.5 text-xs">
                {(
                  [
                    { id: 'doc', label: 'Word (.doc)' },
                    { id: 'pdf', label: 'PDF طباعة' },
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
              className="w-full py-3 rounded-xl bg-gradient-to-l from-[#5028E0] to-[#6B46F6] hover:from-[#4320C7] hover:to-[#5B35EB] disabled:opacity-55 text-white text-xs sm:text-sm font-extrabold flex items-center justify-center gap-2 transition-all shadow-sm"
            >
              {fileLoading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>جاري تأليف وتنسيق الملف...</span>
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
              <div className="rounded-2xl border border-indigo-100 dark:border-slate-800 bg-white dark:bg-slate-950 p-4 sm:p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-indigo-100 dark:border-slate-800 print:hidden">
                  <div className="min-w-0">
                    <div className="text-sm font-extrabold text-slate-900 dark:text-white truncate">
                      {generatedFile.title}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      اسم الملف المقترح: <span dir="ltr">{generatedFile.suggestedFilename}</span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 text-xs">
                    <button
                      type="button"
                      onClick={() => handleDownloadGeneratedFile('doc')}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#5028E0] hover:bg-[#4320C7] text-white font-bold"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Word (.doc)</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleDownloadGeneratedFile('pdf')}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-900 dark:bg-slate-800 hover:bg-slate-800 text-white font-bold"
                    >
                      <Printer className="w-3.5 h-3.5" />
                      <span>طباعة / PDF</span>
                    </button>

                    {generatedFile.fileFormat === 'csv' && (
                      <button
                        type="button"
                        onClick={() => handleDownloadGeneratedFile('csv')}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold"
                      >
                        <FileSpreadsheet className="w-3.5 h-3.5" />
                        <span>تحميل Excel (.csv)</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => handleDownloadGeneratedFile('html')}
                      className="inline-flex items-center gap-1.5 px-2.5 py-2 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-[#5028E0] dark:text-indigo-300 font-bold"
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
                      className="inline-flex items-center gap-1 px-2.5 py-2 rounded-xl border border-indigo-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 font-semibold"
                    >
                      {copiedFile ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copiedFile ? 'نُسخ' : 'نسخ'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleSendFileToChat}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-bold"
                    >
                      <MessageSquare className="w-3.5 h-3.5" />
                      <span>اختبرني فيه</span>
                    </button>
                  </div>
                </div>

                <div ref={printableRef} className="max-h-[540px] overflow-y-auto px-1">
                  {generatedFile.fileFormat === 'csv' ? (
                    <pre
                      dir="rtl"
                      className="p-4 rounded-xl bg-[#FAFBFD] dark:bg-slate-900 border border-indigo-100 dark:border-slate-800 text-xs overflow-x-auto whitespace-pre-wrap leading-relaxed"
                    >
                      {generatedFile.content}
                    </pre>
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
                  معاينة الملف ستظهر هنا جاهزة للتحميل
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto leading-relaxed">
                  اختر نوع الملف (مذكرة، امتحان، ورقة عمل، أو جدول Excel)، واضغط «إنشاء وتجهيز الملف الآن» لتحميله بصيغة Word أو PDF أو CSV فوراً.
                </p>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
