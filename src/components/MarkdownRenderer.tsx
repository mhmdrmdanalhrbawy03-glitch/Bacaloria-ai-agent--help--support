import { useState, type ComponentPropsWithoutRef } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import { Check, Copy } from 'lucide-react';

interface MarkdownRendererProps {
  content: string;
}

function CodeBlock({
  className,
  children,
}: {
  className?: string;
  children?: React.ReactNode;
}) {
  const [copied, setCopied] = useState(false);
  const raw = String(children ?? '').replace(/\n$/, '');
  const match = /language-(\w+)/.exec(className || '');
  const lang = match ? match[1] : 'code';

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(raw);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard failure
    }
  };

  return (
    <div className="my-3 rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-950 text-slate-100" dir="ltr">
      <div className="flex items-center justify-between px-4 py-2 bg-slate-900 border-b border-slate-800 text-xs text-slate-400">
        <span className="font-mono">{lang}</span>
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center gap-1.5 text-slate-300 hover:text-white transition-colors"
        >
          {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
          <span>{copied ? 'تم النسخ' : 'نسخ'}</span>
        </button>
      </div>
      <pre className="p-4 overflow-x-auto text-sm leading-relaxed font-mono">
        <code>{raw}</code>
      </pre>
    </div>
  );
}

function normalizeMathDelimiters(raw: string): string {
  // Split around fenced code blocks so code examples remain untouched
  const segments = raw.split(/(```[\s\S]*?```)/g);
  return segments
    .map((seg, i) => {
      if (i % 2 === 1) return seg;
      return seg
        .replace(/\\\[([\s\S]*?)\\\]/g, (_m, inner) => `\n$$\n${String(inner).trim()}\n$$\n`)
        .replace(/\\\(([\s\S]*?)\\\)/g, (_m, inner) => `$${String(inner).trim()}$`)
        .replace(/\\begin\{align\*?\}([\s\S]*?)\\end\{align\*?\}/g, (_m, inner) => `\n$$\n\\begin{aligned}${String(inner).trim()}\\end{aligned}\n$$\n`)
        .replace(/\$\$([\s\S]*?)\$\$/g, (_m, inner) => `\n$$\n${String(inner).trim()}\n$$\n`)
        .replace(/\$\s+([^$\n]*?[=+\-*/^\\_{}][^$\n]*?)\s+\$/g, (_m, inner) => `$${String(inner).trim()}$`);
    })
    .join('');
}

export function MarkdownRenderer({ content }: MarkdownRendererProps) {
  const prepared = normalizeMathDelimiters(content);

  return (
    <div className="markdown-prose text-slate-900 dark:text-slate-100">
      <ReactMarkdown
        remarkPlugins={[remarkGfm, remarkMath]}
        rehypePlugins={[rehypeKatex]}
        components={{
          table({ children }) {
            return (
              <div className="my-3 w-full overflow-x-auto rounded-xl border border-indigo-100 dark:border-slate-800">
                <table>{children}</table>
              </div>
            );
          },
          code({ className, children, ...props }: ComponentPropsWithoutRef<'code'>) {
            const isBlock = Boolean(className?.includes('language-')) || String(children).includes('\n');
            if (isBlock) {
              return <CodeBlock className={className}>{children}</CodeBlock>;
            }
            return (
              <code
                className="px-1.5 py-0.5 rounded-md bg-indigo-50 dark:bg-indigo-950/80 text-[#4722D6] dark:text-indigo-300 text-[0.88em] font-mono border border-indigo-100/80 dark:border-indigo-800/50"
                dir="ltr"
                {...props}
              >
                {children}
              </code>
            );
          },
          a({ href, children }) {
            const safeHref =
              typeof href === 'string' && (href.startsWith('https://') || href.startsWith('http://'))
                ? href
                : undefined;
            if (!safeHref) {
              return <span>{children}</span>;
            }
            return (
              <a
                href={safeHref}
                target="_blank"
                rel="noopener noreferrer"
                className="text-[#5028E0] dark:text-indigo-400 underline underline-offset-4 hover:text-[#3D1CC4] dark:hover:text-indigo-300"
              >
                {children}
              </a>
            );
          },
        }}
      >
        {prepared}
      </ReactMarkdown>
    </div>
  );
}
