/**
 * Syntax highlighting for lesson code blocks.
 *
 * Pebble's frontend has no syntax highlighting dependency, so this is a small
 * dependency-free tokenizer. It only ever classifies the original characters --
 * joining the token texts gives back the exact input code.
 */

export type TokenKind = 'plain' | 'keyword' | 'string' | 'comment' | 'number';

export interface Token {
  text: string;
  kind: TokenKind;
}

const KEYWORDS: Record<string, string[]> = {
  python: [
    'def', 'class', 'return', 'if', 'elif', 'else', 'for', 'while', 'in', 'not', 'and',
    'or', 'is', 'None', 'True', 'False', 'import', 'from', 'as', 'with', 'try', 'except',
    'finally', 'raise', 'pass', 'break', 'continue', 'lambda', 'yield', 'global',
    'nonlocal', 'assert', 'del', 'async', 'await', 'print', 'len', 'range', 'enumerate',
  ],
  java: [
    'class', 'public', 'private', 'protected', 'static', 'void', 'int', 'long', 'double',
    'float', 'boolean', 'char', 'String', 'if', 'else', 'for', 'while', 'do', 'switch',
    'case', 'default', 'return', 'new', 'this', 'super', 'extends', 'implements',
    'interface', 'final', 'try', 'catch', 'finally', 'throw', 'throws', 'import',
    'package', 'null', 'true', 'false', 'break', 'continue', 'instanceof', 'var',
  ],
  cpp: [
    'class', 'struct', 'public', 'private', 'protected', 'static', 'void', 'int', 'long',
    'double', 'float', 'bool', 'char', 'const', 'auto', 'if', 'else', 'for', 'while',
    'do', 'switch', 'case', 'default', 'return', 'new', 'delete', 'this', 'namespace',
    'using', 'vector', 'string', 'template', 'typename', 'nullptr', 'true', 'false',
    'break', 'continue', 'sizeof', 'try', 'catch', 'throw', 'include', 'std',
  ],
  javascript: [
    'const', 'let', 'var', 'function', 'return', 'if', 'else', 'for', 'while', 'do',
    'switch', 'case', 'default', 'new', 'this', 'class', 'extends', 'super', 'try',
    'catch', 'finally', 'throw', 'typeof', 'instanceof', 'null', 'undefined', 'true',
    'false', 'break', 'continue', 'of', 'in', 'async', 'await', 'import', 'export',
  ],
  typescript: [
    'const', 'let', 'var', 'function', 'return', 'if', 'else', 'for', 'while', 'do',
    'switch', 'case', 'default', 'new', 'this', 'class', 'extends', 'super', 'try',
    'catch', 'finally', 'throw', 'typeof', 'instanceof', 'null', 'undefined', 'true',
    'false', 'break', 'continue', 'of', 'in', 'async', 'await', 'import', 'export',
    'interface', 'type', 'number', 'string', 'boolean',
  ],
};

const ALIASES: Record<string, string> = {
  py: 'python',
  python3: 'python',
  js: 'javascript',
  ts: 'typescript',
  'c++': 'cpp',
  c: 'cpp',
  java: 'java',
};

const STRING_PATTERN =
  '"""[\\s\\S]*?"""|\'\'\'[\\s\\S]*?\'\'\'|"(?:\\\\.|[^"\\\\\\n])*"|\'(?:\\\\.|[^\'\\\\\\n])*\'';

function commentPattern(language: string): string {
  if (language === 'python') {
    return '#[^\\n]*';
  }
  return '//[^\\n]*|/\\*[\\s\\S]*?\\*/';
}

function normalizeLanguage(language: string): string {
  const clean = (language || '').trim().toLowerCase();
  return ALIASES[clean] || clean;
}

export function tokenize(code: string, language: string): Token[] {
  if (!code) return [];

  const lang = normalizeLanguage(language);
  const keywords = KEYWORDS[lang] || KEYWORDS.python;
  const keywordPattern = keywords.map((word) => word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|');

  const source =
    `(?<comment>${commentPattern(lang)})|` +
    `(?<string>${STRING_PATTERN})|` +
    `(?<number>\\b\\d+(?:\\.\\d+)?\\b)|` +
    `(?<keyword>\\b(?:${keywordPattern})\\b)`;

  const regex = new RegExp(source, 'g');
  const tokens: Token[] = [];
  let cursor = 0;

  for (const match of code.matchAll(regex)) {
    const start = match.index ?? 0;
    if (start > cursor) {
      tokens.push({ text: code.slice(cursor, start), kind: 'plain' });
    }

    const groups = match.groups || {};
    const kind: TokenKind = groups.comment
      ? 'comment'
      : groups.string
      ? 'string'
      : groups.number
      ? 'number'
      : groups.keyword
      ? 'keyword'
      : 'plain';

    tokens.push({ text: match[0], kind });
    cursor = start + match[0].length;
  }

  if (cursor < code.length) {
    tokens.push({ text: code.slice(cursor), kind: 'plain' });
  }

  return tokens;
}

export const TOKEN_COLORS: Record<TokenKind, string> = {
  plain: '#1B1B1F',
  keyword: '#7C3AED',
  string: '#0E7490',
  comment: '#8A8A90',
  number: '#B45309',
};
