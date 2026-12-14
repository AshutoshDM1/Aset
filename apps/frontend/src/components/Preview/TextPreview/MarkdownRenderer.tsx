import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';
import { highlightCodeLine } from './CodeHighlighter';

interface MarkdownRendererProps {
  content: string;
  sizeClass?: string;
}

function isSafeUrl(url: string): boolean {
  const trimmed = url.trim();
  if (trimmed.startsWith('#') || trimmed.startsWith('/')) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function parseInline(text: string, keyPrefix = 'in'): ReactNode[] {
  const nodes: ReactNode[] = [];
  // Matches: linked image [![alt](img)](href), image ![alt](src), link [label](href),
  // inline code `...`, bold+italic ***...***, bold **...**, strikethrough ~~...~~, italic *...*
  const tokenRegex =
    /(\[!\[([^\]]*)\]\(([^)\s]+(?:\s+"[^"]*")?)\)\]\(([^)\s]+)\)|!\[([^\]]*)\]\(([^)\s]+)(?:\s+"[^"]*")?\)|\[([^\]]+)\]\(([^)\s]+)(?:\s+"[^"]*")?\)|`([^`]+)`|\*\*\*([^*]+)\*\*\*|\*\*([^*]+)\*\*|~~([^~]+)~~|\*([^*]+)\*)/g;

  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let count = 0;

  while ((match = tokenRegex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(text.slice(lastIndex, match.index));
    }

    const key = `${keyPrefix}-${count++}`;

    if (match[2] !== undefined && match[3] && match[4]) {
      // Linked image (e.g., Shields.io badge)
      const alt = match[2];
      const imgSrc = match[3].split(/\s+/)[0];
      const href = match[4];
      const imgEl = isSafeUrl(imgSrc) ? (
        <img
          src={imgSrc}
          alt={alt}
          className="inline-block max-w-full h-auto align-middle rounded-sm"
          loading="lazy"
        />
      ) : (
        <span>{alt}</span>
      );

      nodes.push(
        isSafeUrl(href) ? (
          <a
            key={key}
            href={href}
            target={href.startsWith('#') ? undefined : '_blank'}
            rel={href.startsWith('#') ? undefined : 'noopener noreferrer'}
            className="inline-block align-middle mr-1.5 mb-1.5 hover:opacity-85 transition-opacity"
          >
            {imgEl}
          </a>
        ) : (
          <span key={key} className="inline-block align-middle mr-1.5 mb-1.5">
            {imgEl}
          </span>
        ),
      );
    } else if (match[5] !== undefined && match[6]) {
      // Standalone markdown image
      const alt = match[5];
      const imgSrc = match[6];
      if (isSafeUrl(imgSrc)) {
        nodes.push(
          <img
            key={key}
            src={imgSrc}
            alt={alt}
            className="inline-block max-w-full h-auto align-middle rounded-md my-1"
            loading="lazy"
          />,
        );
      } else {
        nodes.push(alt);
      }
    } else if (match[7] !== undefined && match[8]) {
      // Link
      const label = match[7];
      const href = match[8];
      if (isSafeUrl(href)) {
        nodes.push(
          <a
            key={key}
            href={href}
            target={href.startsWith('#') ? undefined : '_blank'}
            rel={href.startsWith('#') ? undefined : 'noopener noreferrer'}
            className="text-indigo-400 hover:text-indigo-300 underline underline-offset-4 decoration-indigo-400/50 transition-colors"
          >
            {parseInline(label, `${key}-a`)}
          </a>,
        );
      } else {
        nodes.push(label);
      }
    } else if (match[9] !== undefined) {
      // Inline code
      nodes.push(
        <code
          key={key}
          className="px-1.5 py-0.5 rounded-md bg-white/10 border border-white/10 font-mono text-[0.85em] text-white/95"
        >
          {match[9]}
        </code>,
      );
    } else if (match[10] !== undefined) {
      // Bold + italic
      nodes.push(
        <strong key={key} className="font-semibold italic text-white">
          {parseInline(match[10], `${key}-bi`)}
        </strong>,
      );
    } else if (match[11] !== undefined) {
      // Bold
      nodes.push(
        <strong key={key} className="font-semibold text-white">
          {parseInline(match[11], `${key}-b`)}
        </strong>,
      );
    } else if (match[12] !== undefined) {
      // Strikethrough
      nodes.push(
        <del key={key} className="line-through text-white/50">
          {parseInline(match[12], `${key}-s`)}
        </del>,
      );
    } else if (match[13] !== undefined) {
      // Italic
      nodes.push(
        <em key={key} className="italic text-white/90">
          {parseInline(match[13], `${key}-i`)}
        </em>,
      );
    }

    lastIndex = tokenRegex.lastIndex;
  }

  if (lastIndex < text.length) {
    nodes.push(text.slice(lastIndex));
  }

  return nodes;
}

function parseHtmlImgTag(trimmed: string, key: string): ReactNode | null {
  const imgMatch = trimmed.match(/^<img\s+([^>]+?)\s*\/?>$/i);
  if (!imgMatch) return null;
  const attrs = imgMatch[1];
  const srcMatch = attrs.match(/\bsrc=["']([^"']+)["']/i);
  if (!srcMatch || !isSafeUrl(srcMatch[1])) return null;
  const altMatch = attrs.match(/\balt=["']([^"']*)["']/i);
  const widthMatch = attrs.match(/\bwidth=["']?(\d+)["']?/i);
  const width = widthMatch ? Number(widthMatch[1]) : undefined;

  return (
    <div key={key} className="my-2">
      <img
        src={srcMatch[1]}
        alt={altMatch?.[1] ?? ''}
        style={width ? { width: `${width}px`, maxWidth: '100%' } : undefined}
        className="inline-block max-w-full h-auto rounded-md"
        loading="lazy"
      />
    </div>
  );
}

function isTableSeparator(line: string): boolean {
  const trimmed = line.trim();
  if (!trimmed.includes('|') && !trimmed.includes('-')) return false;
  return /^\|?(\s*:?-+:?\s*\|)+\s*:?-+:?\s*\|?$/.test(trimmed);
}

function splitTableCells(line: string): string[] {
  return line
    .trim()
    .replace(/^\|/, '')
    .replace(/\|$/, '')
    .split('|')
    .map((cell) => cell.trim());
}

/** Renders GitHub-flavored Markdown and safe README HTML blocks cleanly. */
export function MarkdownRenderer({
  content,
  sizeClass,
}: MarkdownRendererProps) {
  const lines = content.split(/\r?\n/);
  const blocks: ReactNode[] = [];
  let i = 0;
  let alignCenterDepth = 0;
  let keyCounter = 0;
  const nextKey = () => `md-${keyCounter++}`;

  const wrapAligned = (node: ReactNode, key: string) =>
    alignCenterDepth > 0 ? (
      <div key={`${key}-center`} className="text-center">
        {node}
      </div>
    ) : (
      node
    );

  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();

    if (trimmed === '') {
      i++;
      continue;
    }

    // Safe <div align="center"> / <p align="center"> wrappers used in READMEs
    if (/^<(div|p)\s+align=["']center["']\s*>$/i.test(trimmed)) {
      alignCenterDepth++;
      i++;
      continue;
    }
    if (/^<\/(div|p)\s*>$/i.test(trimmed)) {
      alignCenterDepth = Math.max(0, alignCenterDepth - 1);
      i++;
      continue;
    }
    if (/^<br\s*\/?>$/i.test(trimmed)) {
      blocks.push(<div key={nextKey()} className="h-3" />);
      i++;
      continue;
    }

    // Standalone HTML <img> tag
    const htmlImg = parseHtmlImgTag(trimmed, nextKey());
    if (htmlImg) {
      blocks.push(wrapAligned(htmlImg, `img-${keyCounter}`));
      i++;
      continue;
    }

    // Fenced code blocks
    if (trimmed.startsWith('```')) {
      const lang = trimmed.slice(3).trim();
      const codeLines: string[] = [];
      i++;
      while (i < lines.length && !lines[i].trim().startsWith('```')) {
        codeLines.push(lines[i]);
        i++;
      }
      if (i < lines.length) i++; // consume closing ```
      const k = nextKey();
      blocks.push(
        <div
          key={k}
          className="my-3 rounded-xl border border-white/10 bg-black/50 overflow-hidden"
        >
          {lang && (
            <div className="px-3.5 py-1.5 border-b border-white/10 text-[11px] font-mono text-white/50 uppercase">
              {lang}
            </div>
          )}
          <pre className="p-3.5 text-xs font-mono leading-relaxed overflow-x-auto custom-scrollbar text-white/90">
            <code>
              {codeLines.map((codeLine, idx) => (
                <div key={idx}>
                  {highlightCodeLine(codeLine, lang.toLowerCase())}
                </div>
              ))}
            </code>
          </pre>
        </div>,
      );
      continue;
    }

    // Headings (# through ######)
    const headingMatch = trimmed.match(/^(#{1,6})\s+(.+)$/);
    if (headingMatch) {
      const level = headingMatch[1].length;
      const headingText = headingMatch[2];
      const k = nextKey();
      const headingClasses: Record<number, string> = {
        1: 'text-2xl font-bold text-white mt-5 mb-3 border-b border-white/10 pb-2',
        2: 'text-xl font-semibold text-white mt-5 mb-2.5 border-b border-white/10 pb-1.5',
        3: 'text-lg font-semibold text-white/95 mt-4 mb-2',
        4: 'text-base font-semibold text-white/90 mt-3 mb-1.5',
        5: 'text-sm font-semibold text-white/85 mt-3 mb-1',
        6: 'text-xs font-semibold uppercase tracking-wider text-white/70 mt-3 mb-1',
      };
      const Tag = `h${level}` as 'h1' | 'h2' | 'h3' | 'h4' | 'h5' | 'h6';
      blocks.push(
        wrapAligned(
          <Tag key={k} className={headingClasses[level]}>
            {parseInline(headingText, k)}
          </Tag>,
          k,
        ),
      );
      i++;
      continue;
    }

    // Horizontal rule
    if (/^(-{3,}|\*{3,}|_{3,})$/.test(trimmed)) {
      blocks.push(<hr key={nextKey()} className="border-white/10 my-5" />);
      i++;
      continue;
    }

    // Blockquotes (grouped consecutive > lines)
    if (trimmed.startsWith('>')) {
      const quoteLines: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith('>')) {
        quoteLines.push(lines[i].trim().replace(/^>\s?/, ''));
        i++;
      }
      const k = nextKey();
      blocks.push(
        <blockquote
          key={k}
          className="border-l-2 border-indigo-400/70 pl-4 my-3 text-white/70 bg-white/5 py-2 pr-3 rounded-r-lg text-sm leading-relaxed"
        >
          {parseInline(quoteLines.join(' '), k)}
        </blockquote>,
      );
      continue;
    }

    // GFM Tables
    if (
      trimmed.includes('|') &&
      i + 1 < lines.length &&
      isTableSeparator(lines[i + 1])
    ) {
      const headers = splitTableCells(trimmed);
      i += 2;
      const rows: string[][] = [];
      while (
        i < lines.length &&
        lines[i].trim() !== '' &&
        lines[i].includes('|')
      ) {
        rows.push(splitTableCells(lines[i]));
        i++;
      }
      const k = nextKey();
      blocks.push(
        <div
          key={k}
          className="my-3 overflow-x-auto custom-scrollbar rounded-xl border border-white/10"
        >
          <table className="w-full text-left text-xs border-collapse">
            <thead className="bg-white/5 border-b border-white/10">
              <tr>
                {headers.map((h, hIdx) => (
                  <th
                    key={hIdx}
                    className="px-3.5 py-2 font-semibold text-white"
                  >
                    {parseInline(h, `${k}-h-${hIdx}`)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-white/10">
              {rows.map((row, rIdx) => (
                <tr key={rIdx} className="hover:bg-white/5 transition-colors">
                  {row.map((cell, cIdx) => (
                    <td key={cIdx} className="px-3.5 py-2 text-white/80">
                      {parseInline(cell, `${k}-r-${rIdx}-${cIdx}`)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>,
      );
      continue;
    }

    // Unordered list
    if (/^[-*+]\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^[-*+]\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^[-*+]\s+/, ''));
        i++;
      }
      const k = nextKey();
      blocks.push(
        <ul key={k} className="list-disc pl-6 my-2.5 space-y-1 text-white/85">
          {items.map((item, idx) => (
            <li key={idx} className="text-sm leading-relaxed">
              {parseInline(item, `${k}-${idx}`)}
            </li>
          ))}
        </ul>,
      );
      continue;
    }

    // Ordered list
    if (/^\d+\.\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^\d+\.\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^\d+\.\s+/, ''));
        i++;
      }
      const k = nextKey();
      blocks.push(
        <ol
          key={k}
          className="list-decimal pl-6 my-2.5 space-y-1 text-white/85"
        >
          {items.map((item, idx) => (
            <li key={idx} className="text-sm leading-relaxed">
              {parseInline(item, `${k}-${idx}`)}
            </li>
          ))}
        </ol>,
      );
      continue;
    }

    // Paragraph (join consecutive plain lines like GitHub README badge rows)
    const paraLines: string[] = [];
    while (i < lines.length) {
      const t = lines[i].trim();
      if (
        t === '' ||
        t.startsWith('```') ||
        t.startsWith('#') ||
        t.startsWith('>') ||
        /^[-*+]\s+/.test(t) ||
        /^\d+\.\s+/.test(t) ||
        /^(-{3,}|\*{3,}|_{3,})$/.test(t) ||
        /^<\/?(div|p|br)\b/i.test(t) ||
        /^<img\s+/i.test(t)
      ) {
        break;
      }
      paraLines.push(t);
      i++;
    }
    const k = nextKey();
    blocks.push(
      wrapAligned(
        <p key={k} className="text-white/80 text-sm leading-relaxed my-2.5">
          {parseInline(paraLines.join(' '), k)}
        </p>,
        k,
      ),
    );
  }

  return (
    <div className={cn('prose prose-invert select-text max-w-none', sizeClass)}>
      {blocks}
    </div>
  );
}
