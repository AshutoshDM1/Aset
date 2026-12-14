import { useMemo, useState } from 'react';
import { Check, Copy } from 'lucide-react';
import {
  detectCodeLanguage,
  highlightCodeLine,
} from '@/components/Preview/TextPreview/CodeHighlighter';
import { cn } from '@/lib/utils';

interface CodeBlockProps {
  code: string;
  label?: string;
  language?: string;
  className?: string;
}

/**
 * Syntax-highlighted code block with a light/dark adaptive surface and copy button.
 */
export function CodeBlock({
  code,
  label,
  language,
  className,
}: CodeBlockProps) {
  const [copied, setCopied] = useState(false);

  const lang = useMemo(
    () => language ?? detectCodeLanguage(label ?? 'ts'),
    [language, label],
  );
  const lines = useMemo(() => code.split(/\r?\n/), [code]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard API may be unavailable in restricted contexts
    }
  };

  return (
    <div
      className={cn(
        'rounded-xl border border-border/60 bg-zinc-50 dark:bg-zinc-950/80 text-zinc-900 dark:text-zinc-100 overflow-hidden',
        className,
      )}
    >
      {label && (
        <div className="flex items-center justify-between px-4 py-2 border-b border-border/50 bg-zinc-100/70 dark:bg-zinc-900/60">
          <span className="text-xs font-mono text-zinc-600 dark:text-zinc-400">
            {label}
          </span>
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 text-xs text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100 transition-colors cursor-pointer"
            aria-label="Copy code"
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                <span className="text-emerald-600 dark:text-emerald-400">
                  Copied
                </span>
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" />
                <span>Copy</span>
              </>
            )}
          </button>
        </div>
      )}
      <div className="relative">
        {!label && (
          <button
            type="button"
            onClick={handleCopy}
            className="absolute top-2.5 right-2.5 inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100 hover:bg-zinc-200/70 dark:hover:bg-zinc-800/80 transition-colors cursor-pointer"
            aria-label="Copy code"
          >
            {copied ? (
              <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
            ) : (
              <Copy className="h-3.5 w-3.5" />
            )}
          </button>
        )}
        <pre className="p-4 overflow-x-auto text-xs sm:text-sm font-mono leading-relaxed">
          <code>
            {lines.map((line, idx) => (
              <div key={idx}>{highlightCodeLine(line, lang, 'auto')}</div>
            ))}
          </code>
        </pre>
      </div>
    </div>
  );
}
