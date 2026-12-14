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
  'process',
  'console',
]);

export type HighlightTone = 'dark' | 'auto';

const TONE_CLASSES: Record<
  HighlightTone,
  {
    comment: string;
    key: string;
    jsonKey: string;
    string: string;
    number: string;
    constant: string;
    keyword: string;
    fn: string;
    type: string;
    property: string;
    operator: string;
    punctuation: string;
  }
> = {
  dark: {
    comment: 'text-zinc-500 italic',
    key: 'text-sky-300',
    jsonKey: 'text-sky-400',
    string: 'text-emerald-400',
    number: 'text-amber-300',
    constant: 'text-orange-400',
    keyword: 'text-violet-400',
    fn: 'text-blue-400',
    type: 'text-amber-300',
    property: 'text-indigo-300',
    operator: 'text-rose-400',
    punctuation: 'text-white/55',
  },
  auto: {
    comment: 'text-zinc-400 dark:text-zinc-500 italic',
    key: 'text-sky-600 dark:text-sky-400',
    jsonKey: 'text-sky-600 dark:text-sky-400',
    string: 'text-emerald-600 dark:text-emerald-400',
    number: 'text-amber-600 dark:text-amber-300',
    constant: 'text-orange-600 dark:text-orange-400',
    keyword: 'text-violet-600 dark:text-violet-400',
    fn: 'text-blue-600 dark:text-blue-400',
    type: 'text-amber-600 dark:text-amber-300',
    property: 'text-indigo-600 dark:text-indigo-300',
    operator: 'text-rose-500 dark:text-rose-400',
    punctuation: 'text-zinc-400 dark:text-zinc-500',
  },
};

export function detectCodeLanguage(fileName: string): string {
  const lower = fileName.toLowerCase();
  if (lower === '.env' || lower.endsWith('.env')) return 'env';
  const ext = lower.includes('.')
    ? lower.slice(lower.lastIndexOf('.') + 1)
    : '';
  if (ext === 'json' || ext === 'jsonc') return 'json';
  if (['ts', 'tsx', 'js', 'jsx', 'mjs', 'cjs'].includes(ext)) return 'ts';
  if (['css', 'scss', 'less'].includes(ext)) return 'css';
  if (['html', 'htm', 'xml', 'svg'].includes(ext)) return 'html';
  if (['yml', 'yaml', 'toml', 'ini', 'sh', 'bash', 'py'].includes(ext))
    return 'hash';
  return ext;
}

/** Highlights a single line of source/config text into colored React spans. */
export function highlightCodeLine(
  line: string,
  lang: string,
  tone: HighlightTone = 'dark',
): ReactNode {
  if (!line) return ' ';

  const colors = TONE_CLASSES[tone];

  // Special-case .env KEY=VALUE lines
  if (lang === 'env') {
    const trimmed = line.trim();
    if (trimmed.startsWith('#')) {
      return <span className={colors.comment}>{line}</span>;
    }
    const eqIdx = line.indexOf('=');
    if (eqIdx > 0) {
      const envKey = line.slice(0, eqIdx);
      const envVal = line.slice(eqIdx + 1);
      return (
        <>
          <span className={colors.key}>{envKey}</span>
          <span className={colors.operator}>=</span>
          <span className={colors.string}>{envVal}</span>
        </>
      );
    }
  }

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
  const tokenRegex = isHashComment
    ? /(#.*$)|("(?:\\.|[^"\\])*")|('(?:\\.|[^'\\])*')|(`(?:\\.|[^`\\])*`)|\b(\d+(?:\.\d+)?)\b|\b([A-Za-z_$][\w$-]*)\b|([=+-/*<>!&|?]+)|([{}[\](),.:;]+)/g
    : /(\/\/.*$|\/\*.*?\*\/)|("(?:\\.|[^"\\])*")(?=\s*:)|("(?:\\.|[^"\\])*")|('(?:\\.|[^'\\])*')|(`(?:\\.|[^`\\])*`)|\b(\d+(?:\.\d+)?)\b|\b([A-Za-z_$][\w$]*)(?=\s*:)|\b([A-Za-z_$][\w$]*)(?=\s*\()|\b([A-Za-z_$][\w$]*)\b|(=>|===|!==|==|!=|<=|>=|[=+\-*/<>!&|?]+)|([{}[\](),.:;]+)/g;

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
          <span key={key} className={colors.comment}>
            {match[1]}
          </span>,
        );
      } else if (match[2] || match[3] || match[4]) {
        nodes.push(
          <span key={key} className={colors.string}>
            {match[0]}
          </span>,
        );
      } else if (match[5]) {
        nodes.push(
          <span key={key} className={colors.number}>
            {match[5]}
          </span>,
        );
      } else if (match[6]) {
        const word = match[6];
        if (CONSTANTS.has(word)) {
          nodes.push(
            <span key={key} className={colors.constant}>
              {word}
            </span>,
          );
        } else if (KEYWORDS.has(word)) {
          nodes.push(
            <span key={key} className={colors.keyword}>
              {word}
            </span>,
          );
        } else {
          nodes.push(word);
        }
      } else if (match[7]) {
        nodes.push(
          <span key={key} className={colors.operator}>
            {match[7]}
          </span>,
        );
      } else if (match[8]) {
        nodes.push(
          <span key={key} className={colors.punctuation}>
            {match[8]}
          </span>,
        );
      }
    } else {
      const prevChar = match.index > 0 ? line[match.index - 1] : '';
      if (match[1]) {
        nodes.push(
          <span key={key} className={colors.comment}>
            {match[1]}
          </span>,
        );
      } else if (match[2]) {
        nodes.push(
          <span key={key} className={isJson ? colors.jsonKey : colors.key}>
            {match[2]}
          </span>,
        );
      } else if (match[3] || match[4] || match[5]) {
        nodes.push(
          <span key={key} className={colors.string}>
            {match[0]}
          </span>,
        );
      } else if (match[6]) {
        nodes.push(
          <span key={key} className={colors.number}>
            {match[6]}
          </span>,
        );
      } else if (match[7]) {
        // Object key before ':'
        nodes.push(
          <span key={key} className={colors.key}>
            {match[7]}
          </span>,
        );
      } else if (match[8]) {
        // Function or method call before '('
        const fnName = match[8];
        nodes.push(
          <span
            key={key}
            className={KEYWORDS.has(fnName) ? colors.keyword : colors.fn}
          >
            {fnName}
          </span>,
        );
      } else if (match[9]) {
        const word = match[9];
        if (CONSTANTS.has(word)) {
          nodes.push(
            <span key={key} className={colors.constant}>
              {word}
            </span>,
          );
        } else if (KEYWORDS.has(word)) {
          nodes.push(
            <span key={key} className={colors.keyword}>
              {word}
            </span>,
          );
        } else if (/^[A-Z][A-Za-z0-9_]*$/.test(word) && prevChar !== '.') {
          nodes.push(
            <span key={key} className={colors.type}>
              {word}
            </span>,
          );
        } else if (prevChar === '.') {
          nodes.push(
            <span key={key} className={colors.property}>
              {word}
            </span>,
          );
        } else {
          nodes.push(word);
        }
      } else if (match[10]) {
        nodes.push(
          <span key={key} className={colors.operator}>
            {match[10]}
          </span>,
        );
      } else if (match[11]) {
        nodes.push(
          <span key={key} className={colors.punctuation}>
            {match[11]}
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
