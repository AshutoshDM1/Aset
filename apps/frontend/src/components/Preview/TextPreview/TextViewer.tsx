import { useMemo } from 'react';
import { cn } from '@/lib/utils';
import { detectCodeLanguage, highlightCodeLine } from './CodeHighlighter';
import { MarkdownRenderer } from './MarkdownRenderer';

interface TextViewerProps {
  content: string;
  fileName: string;
  lineNumbers: boolean;
  wordWrap: boolean;
  fontSize: 'sm' | 'md' | 'lg';
}

export function TextViewer({
  content,
  fileName,
  lineNumbers,
  wordWrap,
  fontSize,
}: TextViewerProps) {
  const lines = useMemo(() => content.split(/\r?\n/), [content]);
  const isMd = fileName.toLowerCase().endsWith('.md');
  const lang = useMemo(() => detectCodeLanguage(fileName), [fileName]);

  const sizeClass = {
    sm: 'text-xs md:text-sm',
    md: 'text-sm md:text-base',
    lg: 'text-base md:text-lg',
  }[fontSize];

  return (
    <div className="flex-1 flex flex-col overflow-hidden w-full max-w-5xl mx-auto px-4 md:px-6 pt-24 pb-28">
      <div className="flex-1 overflow-y-auto overflow-x-hidden custom-scrollbar bg-white/5 border border-white/10 backdrop-blur-md rounded-2xl p-4 md:p-6 shadow-2xl relative">
        {isMd ? (
          <MarkdownRenderer content={content} sizeClass={sizeClass} />
        ) : (
          /* Syntax-highlighted Monospace Code / Text View */
          <div
            className={cn(
              'font-mono select-text w-full',
              !wordWrap && 'overflow-x-auto custom-scrollbar',
              sizeClass,
            )}
          >
            <div className="min-w-full w-max">
              {lines.map((line, idx) => (
                <div
                  key={idx}
                  className="flex items-start leading-6 hover:bg-white/5 transition-colors rounded-xs"
                >
                  {lineNumbers && (
                    <span className="w-11 shrink-0 text-right pr-3.5 mr-3.5 border-r border-white/10 text-white/35 select-none tabular-nums">
                      {idx + 1}
                    </span>
                  )}
                  <pre
                    className={cn(
                      'flex-1 min-w-0 text-white/90',
                      wordWrap
                        ? 'whitespace-pre-wrap break-words'
                        : 'whitespace-pre',
                    )}
                  >
                    <code>{highlightCodeLine(line, lang)}</code>
                  </pre>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
