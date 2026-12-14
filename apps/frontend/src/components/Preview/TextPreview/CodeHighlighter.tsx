import type { ReactNode } from 'react';

const KEYWORDS = new Set([
  'import',
  'export',
  'from',
  'default',
  'as',
  'const',
  'let',
  'var',
  'function',
  'return',
  'async',
  'await',
  'if',
  'else',
  'for',
  'while',
  'do',
  'switch',
  'case',
  'break',
  'continue',
  'try',
  'catch',
  'finally',
  'throw',
  'new',
  'class',
  'extends',
  'implements',
  'interface',
  'type',
  'enum',
  'public',
  'private',
  'protected',
  'readonly',
  'in',
  'of',
  'typeof',
  'keyof',
  'void',
  'def',
  'elif',
  'pass',
  'with',
  'yield',
  'lambda',
  'func',
  'package',
  'struct',
  'go',
  'defer',
  'chan',
  'select',
  'fn',
  'pub',
  'use',
  'mod',
  'impl',
  'trait',
  'match',
  'mut',
]);

const CONSTANTS = new Set([
  'true',
  'false',
  'null',
  'undefined',
  'NaN',
  'Infinity',
  'True',
  'False',
  'None',
  'nil',
  'self',
  'this',
]);

export function detectCodeLanguage(fileName: string): string {
  const lower = fileName.toLowerCase();
  const ext = lower.includes('.')
    ? lower.slice(lower.lastIndexOf('.') + 1)
    : '';
  if (ext === 'json' || ext === 'jsonc') return 'json';
  if (['ts', 'tsx', 'js', 'jsx', 'mjs', 'cjs'].includes(ext)) return 'ts';
  if (['css', 'scss', 'less'].includes(ext)) return 'css';
  if (['html', 'htm', 'xml', 'svg'].includes(ext)) return 'html';
  if (['yml', 'yaml', 'toml', 'env', 'ini', 'sh', 'bash', 'py'].includes(ext))
    return 'hash';
  return ext;
}

/** Highlights a single line of source/config text into colored React spans. */
export function highlightCodeLine(line: string, lang: string): ReactNode {
  if (!line) return ' ';

  const isJson = lang === 'json';
  const isHashComment =
    lang === 'hash' ||
    lang === 'yaml' ||
    lang === 'yml' ||
    lang === 'toml' ||
    lang === 'py' ||
    lang === 'sh' ||
    lang === 'bash' ||
    lang === 'env';

  const nodes: ReactNode[] = [];
  // Order matters: comments -> double-quoted (with optional JSON colon lookahead) ->
  // single/backtick strings -> numbers -> identifiers -> punctuation
  const tokenRegex = isHashComment
    ? /(#.*$)|("(?:\\.|[^"\\])*")|('(?:\\.|[^'\\])*')|(`(?:\\.|[^`\\])*`)|\b(\d+(?:\.\d+)?)\b|\b([A-Za-z_$][\w$-]*)\b|([{}[\](),.:;=+-/*<>!&|?]+)/g
    : /(\/\/.*$|\/\*.*?\*\/)|("(?:\\.|[^"\\])*")(?=\s*:)|("(?:\\.|[^"\\])*")|('(?:\\.|[^'\\])*')|(`(?:\\.|[^`\\])*`)|\b(\d+(?:\.\d+)?)\b|\b([A-Za-z_$][\w$]*)\b|([{}[\](),.:;=+-/*<>!&|?]+)/g;

  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let keyIdx = 0;

  while ((match = tokenRegex.exec(line)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(line.slice(lastIndex, match.index));
    }

    const key = keyIdx++;

    if (isHashComment) {
      if (match[1]) {
        nodes.push(
          <span key={key} className="text-zinc-500 italic">
            {match[1]}
          </span>,
        );
      } else if (match[2] || match[3] || match[4]) {
        nodes.push(
          <span key={key} className="text-emerald-400">
            {match[0]}
          </span>,
        );
      } else if (match[5]) {
        nodes.push(
          <span key={key} className="text-amber-300">
            {match[5]}
          </span>,
        );
      } else if (match[6]) {
        const word = match[6];
        if (CONSTANTS.has(word)) {
          nodes.push(
            <span key={key} className="text-orange-400">
              {word}
            </span>,
          );
        } else if (KEYWORDS.has(word)) {
          nodes.push(
            <span key={key} className="text-violet-400">
              {word}
            </span>,
          );
        } else {
          nodes.push(word);
        }
      } else if (match[7]) {
        nodes.push(
          <span key={key} className="text-white/55">
            {match[7]}
          </span>,
        );
      }
    } else {
      if (match[1]) {
        nodes.push(
          <span key={key} className="text-zinc-500 italic">
            {match[1]}
          </span>,
        );
      } else if (match[2]) {
        // Property key (e.g. JSON key)
        nodes.push(
          <span key={key} className={isJson ? 'text-sky-400' : 'text-sky-300'}>
            {match[2]}
          </span>,
        );
      } else if (match[3] || match[4] || match[5]) {
        nodes.push(
          <span key={key} className="text-emerald-400">
            {match[0]}
          </span>,
        );
      } else if (match[6]) {
        nodes.push(
          <span key={key} className="text-amber-300">
            {match[6]}
          </span>,
        );
      } else if (match[7]) {
        const word = match[7];
        if (CONSTANTS.has(word)) {
          nodes.push(
            <span key={key} className="text-orange-400">
              {word}
            </span>,
          );
        } else if (KEYWORDS.has(word)) {
          nodes.push(
            <span key={key} className="text-violet-400">
              {word}
            </span>,
          );
        } else {
          nodes.push(word);
        }
      } else if (match[8]) {
        nodes.push(
          <span key={key} className="text-white/55">
            {match[8]}
          </span>,
        );
      }
    }

    lastIndex = tokenRegex.lastIndex;
  }

  if (lastIndex < line.length) {
    nodes.push(line.slice(lastIndex));
  }

  return nodes;
}
