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
  'return',
  'break',
  'continue',
  'true',
  'false',
  'int',
  'double',
  'string',
  'bool',
  'cout',
  'endl',
  'do',
  'switch',
  'case',
  'default',
  'struct',
  'class',
  'enum',
  'this',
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

    // String literal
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

    // Number literal
    if (/[0-9]/.test(ch) || (ch === '.' && /[0-9]/.test(line[i + 1] || ''))) {
      let j = i;
      while (j < line.length && /[0-9.]/.test(line[j])) j += 1;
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
      two === '<<'
    ) {
      segments.push({ kind: 'operator', text: two });
      i += 2;
      continue;
    }

    // Single-character operators
    if ('+-*/%=<>!&|?:'.includes(ch)) {
      segments.push({ kind: 'operator', text: ch });
      i += 1;
      continue;
    }

    // Brackets, braces, parentheses, punctuation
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
      !'0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ_+-*/%=<>!&|?:.(){}[]'.includes(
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
