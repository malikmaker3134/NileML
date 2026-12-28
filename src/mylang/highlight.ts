export type HighlightKind =
  | 'plain'
  | 'comment'
  | 'keyword'
  | 'string'
  | 'number'
  | 'operator'
  | 'identifier'
  | 'paren';

export interface HighlightSegment {
  kind: HighlightKind;
  text: string;
}

const KEYWORDS = new Set([
  // Classic NileML
  'let',
  'const',
  'say',
  'repeat',
  'times',
  'while',
  'for',
  'if',
  'then',
  'else',
  'end',
  'fn',
  'def',
  'elif',
  'in',
  'pass',
  'print',
  'return',
  'break',
  'continue',
  'true',
  'false',
  'clear',
  'assert',
  'swap',
  'stop',
  'exit',
  // C++ Core keywords & types
  'int',
  'double',
  'float',
  'char',
  'string',
  'bool',
  'long',
  'short',
  'unsigned',
  'signed',
  'void',
  'auto',
  'size_t',
  'static',
  'constexpr',
  'inline',
  'extern',
  'mutable',
  'volatile',
  'register',
  'virtual',
  'override',
  'final',
  'explicit',
  'friend',
  'cout',
  'cerr',
  'clog',
  'cin',
  'endl',
  'do',
  'switch',
  'case',
  'default',
  'struct',
  'class',
  'enum',
  'this',
  'public',
  'private',
  'protected',
  'namespace',
  'using',
  'typedef',
  'try',
  'catch',
  'throw',
  'new',
  'delete',
  'nullptr',
  'NULL',
  'sizeof',
  'static_cast',
  'dynamic_cast',
  'const_cast',
  'reinterpret_cast',
  'template',
  'typename',
  'and',
  'or',
  'not',
]);

/**
 * Splits a single line of NileML code into syntax-highlighting segments.
 * Preserves every character verbatim so it aligns pixel-for-pixel with the textarea.
 */
export function highlightLine(line: string): HighlightSegment[] {
  const segments: HighlightSegment[] = [];
  let i = 0;

  while (i < line.length) {
    const ch = line[i];

    // Preprocessor directive (#include, #define, #pragma) or Python # comment
    if (ch === '#' && line.slice(0, i).trim() === '') {
      const isDirective = /^#\s*(include|define|undef|ifdef|ifndef|if|elif|else|endif|pragma)\b/.test(line.slice(i));
      segments.push({ kind: isDirective ? 'keyword' : 'comment', text: line.slice(i) });
      break;
    }

    // Single-line comment
    if (ch === '/' && line[i + 1] === '/') {
      segments.push({ kind: 'comment', text: line.slice(i) });
      break;
    }

    // Inline block comment /* ... */
    if (ch === '/' && line[i + 1] === '*') {
      const endIdx = line.indexOf('*/', i + 2);
      const sliceEnd = endIdx === -1 ? line.length : endIdx + 2;
      segments.push({ kind: 'comment', text: line.slice(i, sliceEnd) });
      i = sliceEnd;
      continue;
    }

    // String or char literal
    if (ch === '"' || ch === "'") {
      const quote = ch;
      let j = i + 1;
      while (j < line.length) {
        if (line[j] === '\\' && j + 1 < line.length) {
          j += 2;
          continue;
        }
        if (line[j] === quote) {
          j += 1;
          break;
        }
        j += 1;
      }
      segments.push({ kind: 'string', text: line.slice(i, j) });
      i = j;
      continue;
    }

    // Number literal (decimal, hex 0x, binary 0b, octal 0o, suffixes, scientific)
    if (/[0-9]/.test(ch) || (ch === '.' && /[0-9]/.test(line[i + 1] || ''))) {
      let j = i;
      if (ch === '0' && /[xXbBoO]/.test(line[i + 1] || '')) {
        j += 2;
        while (j < line.length && /[0-9a-fA-F'uUlL]/.test(line[j])) j += 1;
      } else {
        while (j < line.length && /[0-9.'eE'uUlLfF]/.test(line[j])) {
          if ((line[j] === 'e' || line[j] === 'E') && (line[j + 1] === '+' || line[j + 1] === '-')) {
            j += 2;
            continue;
          }
          j += 1;
        }
      }
      segments.push({ kind: 'number', text: line.slice(i, j) });
      i = j;
      continue;
    }

    // Identifier / keyword
    if (/[a-zA-Z_]/.test(ch)) {
      let j = i;
      while (j < line.length && /[a-zA-Z0-9_]/.test(line[j])) j += 1;
      const word = line.slice(i, j);
      segments.push({
        kind: KEYWORDS.has(word) ? 'keyword' : 'identifier',
        text: word,
      });
      i = j;
      continue;
    }

    // Three-character operators
    const three = line.slice(i, i + 3);
    if (three === '<<=' || three === '>>=' || three === '...') {
      segments.push({ kind: 'operator', text: three });
      i += 3;
      continue;
    }

    // Two-character operators
    const two = line.slice(i, i + 2);
    if (
      two === '==' ||
      two === '!=' ||
      two === '>=' ||
      two === '<=' ||
      two === '&&' ||
      two === '||' ||
      two === '++' ||
      two === '--' ||
      two === '+=' ||
      two === '-=' ||
      two === '*=' ||
      two === '/=' ||
      two === '%=' ||
      two === '&=' ||
      two === '|=' ||
      two === '^=' ||
      two === '<<' ||
      two === '>>' ||
      two === '::' ||
      two === '->'
    ) {
      segments.push({ kind: 'operator', text: two });
      i += 2;
      continue;
    }

    // Single-character operators
    if ('+-*/%=<>!&|^~?:'.includes(ch)) {
      segments.push({ kind: 'operator', text: ch });
      i += 1;
      continue;
    }

    // Brackets, braces, parentheses
    if ('(){}[]'.includes(ch)) {
      segments.push({ kind: 'paren', text: ch });
      i += 1;
      continue;
    }

    let j = i + 1;
    while (
      j < line.length &&
      line[j] !== '"' &&
      line[j] !== "'" &&
      line[j] !== '/' &&
      line[j] !== '#' &&
      !'0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ_+-*/%=<>!&|^~?:.(){}[]'.includes(
        line[j],
      )
    ) {
      j += 1;
    }
    segments.push({ kind: 'plain', text: line.slice(i, j) });
    i = j;
  }

  return segments;
}
