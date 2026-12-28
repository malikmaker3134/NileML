/**
 * Pure tokenizer, recursive-descent parser, and tree-walking interpreter
 * for the NileML (.nml) programming language with full core C++ support.
 */

import {
  CPP_BASE_TYPES,
  CPP_CONSTANTS,
  CPP_CONTAINER_TYPES,
  CPP_EXCEPTION_TYPES,
  CPP_TYPE_MODIFIERS,
  cppGcd,
  cppLcm,
  cppTypeByteSize,
  createSeededRng,
  formatPrintf,
  normalizeCppNumber,
} from './cppCore';

export const MAX_LOOP_ITERATIONS = 10_000;
export const MAX_TOTAL_ITERATIONS = 100_000;
export const MAX_OUTPUT_LINES = 10_000;
export const MAX_STATEMENTS = 250_000;
export const MAX_CALL_DEPTH = 256;

export type TokenType =
  | 'KEYWORD'
  | 'IDENTIFIER'
  | 'NUMBER'
  | 'STRING'
  | 'OPERATOR'
  | 'COMPARE'
  | 'LOGICAL'
  | 'BITWISE'
  | 'ASSIGN'
  | 'COMPOUND_ASSIGN'
  | 'INC_DEC'
  | 'STREAM_OUT'
  | 'STREAM_IN'
  | 'DOUBLE_COLON'
  | 'ARROW'
  | 'QUESTION'
  | 'COLON'
  | 'DOT'
  | 'ELLIPSIS'
  | 'LPAREN'
  | 'RPAREN'
  | 'LBRACE'
  | 'RBRACE'
  | 'LBRACKET'
  | 'RBRACKET'
  | 'COMMA'
  | 'SEMICOLON'
  | 'NEWLINE'
  | 'EOF';

export interface Token {
  type: TokenType;
  value: string;
  line: number;
  column: number;
  indent: number;
}

export interface MyLangErrorInfo {
  phase: 'Syntax' | 'Runtime';
  message: string;
  hint: string;
  line: number;
  column: number;
  sourceLine: string;
}

export class MyLangError extends Error {
  readonly phase: 'Syntax' | 'Runtime';
  readonly hint: string;
  readonly line: number;
  readonly column: number;
  readonly sourceLine: string;

  constructor(info: MyLangErrorInfo) {
    super(info.message);
    this.name = 'MyLangError';
    this.phase = info.phase;
    this.hint = info.hint;
    this.line = info.line;
    this.column = info.column;
    this.sourceLine = info.sourceLine;
  }

  toInfo(): MyLangErrorInfo {
    return {
      phase: this.phase,
      message: this.message,
      hint: this.hint,
      line: this.line,
      column: this.column,
      sourceLine: this.sourceLine,
    };
  }
}

export interface NileObject {
  __nileType: 'object';
  typeName: string;
  fields: Map<string, Value>;
  methods?: Map<string, FnDef[]>;
  privateFields?: Set<string>;
  privateMethods?: Set<string>;
  baseClass?: string;
  isEnum?: boolean;
  isNamespace?: boolean;
  isPair?: boolean;
}

export interface NileMap {
  __nileType: 'map';
  entries: Map<string, { key: Value; value: Value }>;
}

export interface NileSet {
  __nileType: 'set';
  entries: Map<string, Value>;
}

export interface NileFunction {
  __nileType: 'function';
  name: string;
  params: ParamDef[];
  body: Statement[];
  closureScopes: Array<Map<string, EnvSlot>>;
  line: number;
  column: number;
}

export type Value = number | string | boolean | null | Value[] | NileObject | NileMap | NileSet | NileFunction;

export type VarTypeAnnotation =
  | 'int'
  | 'double'
  | 'float'
  | 'string'
  | 'bool'
  | 'char'
  | 'long'
  | 'short'
  | 'unsigned'
  | 'signed'
  | 'auto'
  | 'void'
  | 'size_t'
  | string;

export interface ParamDef {
  name: string;
  typeAnnotation?: VarTypeAnnotation;
  defaultValue?: Expr | null;
}

export interface FnDef {
  name: string;
  params: ParamDef[];
  body: Statement[];
  isConstructor?: boolean;
  initializers?: Array<{ field: string; args: Expr[] }>;
  isPrivate?: boolean;
  isStatic?: boolean;
  line: number;
  column: number;
}

export type BinaryOp =
  | '+'
  | '-'
  | '*'
  | '/'
  | '%'
  | '=='
  | '!='
  | '>'
  | '<'
  | '>='
  | '<='
  | '&&'
  | '||'
  | '&'
  | '|'
  | '^'
  | '<<'
  | '>>'
  | 'in';

export type CompoundAssignOp =
  | '='
  | '+='
  | '-='
  | '*='
  | '/='
  | '%='
  | '&='
  | '|='
  | '^='
  | '<<='
  | '>>=';

export type Expr =
  | { kind: 'NumberLiteral'; value: number; line: number; column: number }
  | { kind: 'StringLiteral'; value: string; line: number; column: number }
  | { kind: 'BoolLiteral'; value: boolean; line: number; column: number }
  | { kind: 'NullLiteral'; line: number; column: number }
  | { kind: 'ArrayLiteral'; elements: Expr[]; line: number; column: number }
  | { kind: 'BraceList'; elements: Expr[]; line: number; column: number }
  | { kind: 'Variable'; name: string; line: number; column: number }
  | { kind: 'ScopedName'; namespace: string; name: string; line: number; column: number }
  | { kind: 'This'; line: number; column: number }
  | { kind: 'Unary'; op: '+' | '-' | '!' | '~'; operand: Expr; line: number; column: number }
  | {
      kind: 'UpdateExpr';
      target: Expr;
      op: '++' | '--';
      prefix: boolean;
      line: number;
      column: number;
    }
  | {
      kind: 'Binary';
      op: BinaryOp;
      left: Expr;
      right: Expr;
      line: number;
      column: number;
    }
  | {
      kind: 'Ternary';
      condition: Expr;
      consequent: Expr;
      alternate: Expr;
      line: number;
      column: number;
    }
  | { kind: 'Call'; callee: string; namespace?: string; args: Expr[]; line: number; column: number }
  | { kind: 'Member'; target: Expr; property: string; line: number; column: number }
  | {
      kind: 'MethodCall';
      target: Expr;
      method: string;
      args: Expr[];
      line: number;
      column: number;
    }
  | { kind: 'Index'; target: Expr; index: Expr; line: number; column: number }
  | { kind: 'Cast'; targetType: string; operand: Expr; line: number; column: number }
  | { kind: 'Sizeof'; typeName?: string; operand?: Expr; line: number; column: number }
  | { kind: 'NewExpr'; className: string; args: Expr[]; line: number; column: number }
  | {
      kind: 'Lambda';
      params: ParamDef[];
      body: Statement[];
      line: number;
      column: number;
    };

export interface SwitchCase {
  match: Expr | null; // null represents default:
  body: Statement[];
  line: number;
  column: number;
}

export interface StructFieldDef {
  name: string;
  typeAnnotation?: VarTypeAnnotation;
  defaultValue: Expr | null;
  initArgs?: Expr[] | null;
  isPrivate?: boolean;
  isStatic?: boolean;
  isConst?: boolean;
}

export interface DeclaratorSpec {
  name: string;
  value: Expr | null;
  ctorArgs?: Expr[] | null;
  arraySize?: Expr | null;
  isArrayDecl?: boolean;
}

export type Statement =
  | {
      kind: 'Let';
      name: string;
      value: Expr | null;
      ctorArgs?: Expr[] | null;
      isConst: boolean;
      typeAnnotation?: VarTypeAnnotation;
      isArrayDecl?: boolean;
      line: number;
      column: number;
    }
  | {
      kind: 'Assign';
      name: string;
      op: CompoundAssignOp;
      value: Expr;
      line: number;
      column: number;
    }
  | {
      kind: 'MemberAssign';
      target: Expr;
      property: string;
      op: CompoundAssignOp;
      value: Expr;
      line: number;
      column: number;
    }
  | {
      kind: 'MemberUpdate';
      target: Expr;
      property: string;
      op: '++' | '--';
      line: number;
      column: number;
    }
  | {
      kind: 'IndexAssign';
      target: Expr;
      index: Expr;
      op: CompoundAssignOp;
      value: Expr;
      line: number;
      column: number;
    }
  | {
      kind: 'IndexUpdate';
      target: Expr;
      index: Expr;
      op: '++' | '--';
      line: number;
      column: number;
    }
  | { kind: 'Update'; name: string; op: '++' | '--'; line: number; column: number }
  | { kind: 'ExprStmt'; expression: Expr; line: number; column: number }
  | { kind: 'Say'; expressions: Expr[]; line: number; column: number }
  | { kind: 'Cout'; parts: Array<Expr | 'endl'>; isError?: boolean; line: number; column: number }
  | { kind: 'Cin'; targets: Expr[]; line: number; column: number }
  | { kind: 'Clear'; line: number; column: number }
  | { kind: 'Assert'; condition: Expr; message: Expr | null; line: number; column: number }
  | { kind: 'Swap'; left: string; right: string; line: number; column: number }
  | { kind: 'Stop'; message: Expr | null; line: number; column: number }
  | { kind: 'Delete'; target: string; line: number; column: number }
  | { kind: 'UsingNamespace'; name: string; line: number; column: number }
  | { kind: 'TypeAlias'; alias: string; target: string; line: number; column: number }
  | { kind: 'Namespace'; name: string; body: Statement[]; line: number; column: number }
  | { kind: 'Block'; body: Statement[]; line: number; column: number }
  | { kind: 'TryCatch'; tryBody: Statement[]; catchVar: string | null; catchBody: Statement[]; line: number; column: number }
  | { kind: 'Throw'; value: Expr | null; line: number; column: number }
  | { kind: 'Repeat'; count: Expr; body: Statement[]; line: number; column: number }
  | { kind: 'While'; condition: Expr; body: Statement[]; line: number; column: number }
  | { kind: 'DoWhile'; body: Statement[]; condition: Expr; line: number; column: number }
  | {
      kind: 'For';
      init: Statement | null;
      condition: Expr | null;
      update: Statement | null;
      body: Statement[];
      line: number;
      column: number;
    }
  | {
      kind: 'ForRange';
      itemName: string;
      destructured?: string[];
      iterable: Expr;
      body: Statement[];
      line: number;
      column: number;
    }
  | {
      kind: 'If';
      condition: Expr;
      consequent: Statement[];
      alternate: Statement[] | null;
      line: number;
      column: number;
    }
  | {
      kind: 'Switch';
      discriminant: Expr;
      cases: SwitchCase[];
      line: number;
      column: number;
    }
  | {
      kind: 'Struct';
      name: string;
      isClass: boolean;
      baseClass?: string;
      fields: StructFieldDef[];
      methods: FnDef[];
      line: number;
      column: number;
    }
  | {
      kind: 'Enum';
      name: string;
      members: Array<{ name: string; value: Expr | null }>;
      line: number;
      column: number;
    }
  | {
      kind: 'Function';
      name: string;
      params: ParamDef[];
      body: Statement[];
      returnType?: VarTypeAnnotation;
      line: number;
      column: number;
    }
  | { kind: 'Return'; value: Expr | null; line: number; column: number }
  | { kind: 'Break'; line: number; column: number }
  | { kind: 'Continue'; line: number; column: number };

export interface VariableEntry {
  name: string;
  value: Value;
  type: 'number' | 'string' | 'boolean' | 'null' | 'array' | 'map' | 'set' | 'object' | 'enum' | 'namespace' | 'function';
  updatedAtLine: number;
  isConst?: boolean;
}

export interface RunResult {
  ok: boolean;
  output: string[];
  error: MyLangErrorInfo | null;
  variables: VariableEntry[];
  statementsExecuted: number;
  durationMs: number;
  outputTruncated: boolean;
}

const KEYWORDS = new Set([
  // NileML
  'let',
  'const',
  'say',
  'print',
  'repeat',
  'times',
  'while',
  'do',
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
  'return',
  'break',
  'continue',
  'clear',
  'assert',
  'swap',
  'stop',
  'exit',
  'true',
  'false',
  // C++ core keywords & types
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

const STRICT_TYPE_ANNOTATIONS = new Set(['int', 'double', 'float', 'string', 'bool', 'char']);
const BUILTIN_CALL_NAMES = [
  'len',
  'push',
  'pop',
  'sort',
  'reverse',
  'contains',
  'slice',
  'insert',
  'removeAt',
  'clearList',
  'range',
  'sum',
  'avg',
  'toUpper',
  'toLower',
  'substr',
  'trim',
  'replace',
  'split',
  'join',
  'indexOf',
  'startsWith',
  'endsWith',
  'charAt',
  'repeatStr',
  'sqrt',
  'cbrt',
  'abs',
  'fabs',
  'floor',
  'ceil',
  'round',
  'trunc',
  'min',
  'max',
  'pow',
  'clamp',
  'sin',
  'cos',
  'tan',
  'asin',
  'acos',
  'atan',
  'atan2',
  'log',
  'log2',
  'log10',
  'exp',
  'hypot',
  'gcd',
  'lcm',
  'pi',
  'random',
  'rand',
  'srand',
  'randInt',
  'say',
  'print',
  'str',
  'typeOf',
  'toNumber',
  'toText',
  'to_string',
  'stoi',
  'stod',
  'stof',
  'stol',
  'atoi',
  'atof',
  'printf',
  'getline',
  'setInput',
  'make_pair',
  'find',
  'count',
  'accumulate',
  'min_element',
  'max_element',
  'fill',
  'unique',
  'isalpha',
  'isdigit',
  'isalnum',
  'isspace',
  'isupper',
  'islower',
  'toupper',
  'tolower',
];

function getSourceLine(lines: string[], lineNumber: number): string {
  if (lineNumber < 1 || lineNumber > lines.length) return '';
  return lines[lineNumber - 1];
}

function makeError(
  lines: string[],
  phase: 'Syntax' | 'Runtime',
  line: number,
  column: number,
  message: string,
  hint: string,
): MyLangError {
  return new MyLangError({
    phase,
    line,
    column: Math.max(1, column),
    message,
    hint,
    sourceLine: getSourceLine(lines, line),
  });
}

function levenshtein(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  const dp: number[] = Array.from({ length: n + 1 }, (_, i) => i);
  for (let i = 1; i <= m; i++) {
    let prev = dp[0];
    dp[0] = i;
    for (let j = 1; j <= n; j++) {
      const temp = dp[j];
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[j] = Math.min(dp[j] + 1, dp[j - 1] + 1, prev + cost);
      prev = temp;
    }
  }
  return dp[n];
}

function findClosestName(target: string, candidates: Iterable<string>): string | null {
  let best: string | null = null;
  let bestDist = Infinity;
  for (const name of candidates) {
    const dist = levenshtein(target.toLowerCase(), name.toLowerCase());
    if (dist < bestDist && dist <= Math.max(2, Math.floor(name.length / 2))) {
      best = name;
      bestDist = dist;
    }
  }
  return best;
}

export function isNileObject(val: Value): val is NileObject {
  return typeof val === 'object' && val !== null && !Array.isArray(val) && '__nileType' in val && val.__nileType === 'object';
}

export function isNileMap(val: Value): val is NileMap {
  return typeof val === 'object' && val !== null && !Array.isArray(val) && '__nileType' in val && val.__nileType === 'map';
}

export function isNileSet(val: Value): val is NileSet {
  return typeof val === 'object' && val !== null && !Array.isArray(val) && '__nileType' in val && val.__nileType === 'set';
}

export function isNileFunction(val: Value): val is NileFunction {
  return typeof val === 'object' && val !== null && !Array.isArray(val) && '__nileType' in val && val.__nileType === 'function';
}

function makeKey(val: Value): string {
  if (val === null) return 'null';
  return `${typeof val}:${formatValue(val)}`;
}

/**
 * Formats a runtime value for printing in the output console.
 */
export function formatValue(value: Value): string {
  if (value === null) return 'nullptr';
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) return String(value);
    if (Number.isInteger(value)) return String(value);
    return String(parseFloat(value.toPrecision(12)));
  }
  if (Array.isArray(value)) {
    return `[${value.map((item) => formatValue(item)).join(', ')}]`;
  }
  if (isNileMap(value)) {
    const pairs: string[] = [];
    for (const entry of value.entries.values()) {
      pairs.push(`${formatValue(entry.key)}: ${formatValue(entry.value)}`);
    }
    return `{ ${pairs.join(', ')} }`;
  }
  if (isNileSet(value)) {
    const items: string[] = [];
    for (const item of value.entries.values()) {
      items.push(formatValue(item));
    }
    return `{ ${items.join(', ')} }`;
  }
  if (isNileFunction(value)) {
    return `[lambda ${value.name}]`;
  }
  if (isNileObject(value)) {
    if (value.isPair) {
      return `(${formatValue(value.fields.get('first') ?? null)}, ${formatValue(value.fields.get('second') ?? null)})`;
    }
    const pairs: string[] = [];
    for (const [k, v] of value.fields.entries()) {
      pairs.push(`${k}: ${formatValue(v)}`);
    }
    return `${value.typeName} { ${pairs.join(', ')} }`;
  }
  return String(value);
}

/**
 * Helper: tokenize a single line segment (used for both source lines and #define macros)
 */
function tokenizeLineContent(
  rawLine: string,
  lineNum: number,
  indent: number,
  startIdx: number,
  lines: string[],
  inBlockCommentRef: { active: boolean; line: number; col: number },
  macros: Map<string, Token[]>,
  depth = 0,
): { tokens: Token[]; hasTokens: boolean } {
  const out: Token[] = [];
  let i = startIdx;
  let lineHasTokens = false;

  while (i < rawLine.length) {
    if (inBlockCommentRef.active) {
      const endIdx = rawLine.indexOf('*/', i);
      if (endIdx === -1) {
        i = rawLine.length;
        break;
      }
      inBlockCommentRef.active = false;
      i = endIdx + 2;
      continue;
    }

    const ch = rawLine[i];

    if (ch === ' ' || ch === '\t') {
      i += 1;
      continue;
    }

    if (ch === '/' && rawLine[i + 1] === '/') break;

    if (ch === '/' && rawLine[i + 1] === '*') {
      inBlockCommentRef.active = true;
      inBlockCommentRef.line = lineNum;
      inBlockCommentRef.col = i + 1;
      i += 2;
      continue;
    }

    const col = i + 1;
    lineHasTokens = true;

    // Raw/regular string & char literals
    if (ch === '"' || ch === "'") {
      const quote = ch;
      let value = '';
      i += 1;
      let closed = false;
      while (i < rawLine.length) {
        const c = rawLine[i];
        if (c === '\\' && i + 1 < rawLine.length) {
          const next = rawLine[i + 1];
          if (next === 'n') value += '\n';
          else if (next === 't') value += '\t';
          else if (next === 'r') value += '\r';
          else if (next === '0') value += '\0';
          else if (next === '\\') value += '\\';
          else if (next === '"') value += '"';
          else if (next === "'") value += "'";
          else value += next;
          i += 2;
          continue;
        }
        if (c === quote) {
          closed = true;
          i += 1;
          break;
        }
        value += c;
        i += 1;
      }
      if (!closed) {
        throw makeError(
          lines,
          'Syntax',
          lineNum,
          col,
          'This text string is missing its closing quote.',
          `Add a matching ${quote} at the end of the text on line ${lineNum}.`,
        );
      }
      out.push({ type: 'STRING', value, line: lineNum, column: col, indent });
      continue;
    }

    // Number literal (decimal, float, scientific, 0x hex, 0b bin, 0o oct, ' separators, u/l/f suffixes)
    if (/[0-9]/.test(ch) || (ch === '.' && /[0-9]/.test(rawLine[i + 1] || ''))) {
      let numStr = '';
      if (ch === '0' && /[xXbBoO]/.test(rawLine[i + 1] || '')) {
        numStr += rawLine.slice(i, i + 2);
        i += 2;
        while (i < rawLine.length && /[0-9a-fA-F']/.test(rawLine[i])) {
          if (rawLine[i] === "'" && !/[0-9a-fA-F]/.test(rawLine[i + 1] || '')) break;
          numStr += rawLine[i];
          i += 1;
        }
        while (i < rawLine.length && /[uUlL]/.test(rawLine[i])) {
          numStr += rawLine[i];
          i += 1;
        }
        out.push({ type: 'NUMBER', value: String(normalizeCppNumber(numStr)), line: lineNum, column: col, indent });
        continue;
      }

      let hasDot = false;
      let hasExp = false;
      while (i < rawLine.length) {
        const c = rawLine[i];
        if (/[0-9]/.test(c)) {
          numStr += c;
          i += 1;
        } else if (c === "'" && /[0-9]/.test(rawLine[i + 1] || '')) {
          numStr += c;
          i += 1;
        } else if (c === '.' && !hasDot && !hasExp) {
          hasDot = true;
          numStr += c;
          i += 1;
        } else if ((c === 'e' || c === 'E') && !hasExp) {
          hasExp = true;
          numStr += c;
          i += 1;
          if (rawLine[i] === '+' || rawLine[i] === '-') {
            numStr += rawLine[i];
            i += 1;
          }
        } else {
          break;
        }
      }

      if (numStr.endsWith('.') && rawLine[i] === '.') {
        // Not a decimal, handle carefully
      } else if (numStr.endsWith('.')) {
        throw makeError(
          lines,
          'Syntax',
          lineNum,
          col,
          `Incomplete decimal number "${numStr}".`,
          `Add digits after the decimal point, like ${numStr}0, or remove the dot.`,
        );
      }

      if (rawLine[i] === '.' && /[0-9]/.test(rawLine[i + 1] || '') && hasDot) {
        throw makeError(
          lines,
          'Syntax',
          lineNum,
          i + 1,
          'This number has more than one decimal point.',
          'Remove the extra "." so the number looks like 3.14.',
        );
      }

      // C++ suffixes: u, U, l, L, f, F, ll, LL, ull, ULL
      while (i < rawLine.length && /[uUlLfF]/.test(rawLine[i])) {
        numStr += rawLine[i];
        i += 1;
      }

      out.push({ type: 'NUMBER', value: String(normalizeCppNumber(numStr)), line: lineNum, column: col, indent });
      continue;
    }

    // Identifiers, keywords, and #define macros
    if (/[a-zA-Z_]/.test(ch)) {
      let ident = '';
      while (i < rawLine.length && /[a-zA-Z0-9_]/.test(rawLine[i])) {
        ident += rawLine[i];
        i += 1;
      }

      // Object-like macro expansion
      if (depth < 4 && macros.has(ident)) {
        const replacement = macros.get(ident)!;
        for (const rt of replacement) {
          out.push({ ...rt, line: lineNum, column: col, indent });
        }
        continue;
      }

      // C++ alternative logical tokens: and, or, not
      if (ident === 'and') {
        out.push({ type: 'LOGICAL', value: '&&', line: lineNum, column: col, indent });
        continue;
      }
      if (ident === 'or') {
        out.push({ type: 'LOGICAL', value: '||', line: lineNum, column: col, indent });
        continue;
      }
      if (ident === 'not') {
        out.push({ type: 'LOGICAL', value: '!', line: lineNum, column: col, indent });
        continue;
      }

      const type: TokenType = KEYWORDS.has(ident) ? 'KEYWORD' : 'IDENTIFIER';
      out.push({ type, value: ident, line: lineNum, column: col, indent });
      continue;
    }

    // Three-character operators
    const threeChar = rawLine.slice(i, i + 3);
    if (threeChar === '<<=' || threeChar === '>>=') {
      out.push({ type: 'COMPOUND_ASSIGN', value: threeChar, line: lineNum, column: col, indent });
      i += 3;
      continue;
    }
    if (threeChar === '...') {
      out.push({ type: 'ELLIPSIS', value: threeChar, line: lineNum, column: col, indent });
      i += 3;
      continue;
    }

    // Two-character operators
    const twoChar = rawLine.slice(i, i + 2);
    if (twoChar === '::') {
      out.push({ type: 'DOUBLE_COLON', value: twoChar, line: lineNum, column: col, indent });
      i += 2;
      continue;
    }
    if (twoChar === '->') {
      out.push({ type: 'ARROW', value: twoChar, line: lineNum, column: col, indent });
      i += 2;
      continue;
    }
    if (twoChar === '<<') {
      out.push({ type: 'STREAM_OUT', value: twoChar, line: lineNum, column: col, indent });
      i += 2;
      continue;
    }
    if (twoChar === '>>') {
      out.push({ type: 'STREAM_IN', value: twoChar, line: lineNum, column: col, indent });
      i += 2;
      continue;
    }
    if (twoChar === '==' || twoChar === '!=' || twoChar === '>=' || twoChar === '<=') {
      out.push({ type: 'COMPARE', value: twoChar, line: lineNum, column: col, indent });
      i += 2;
      continue;
    }
    if (twoChar === '&&' || twoChar === '||') {
      out.push({ type: 'LOGICAL', value: twoChar, line: lineNum, column: col, indent });
      i += 2;
      continue;
    }
    if (twoChar === '++' || twoChar === '--') {
      out.push({ type: 'INC_DEC', value: twoChar, line: lineNum, column: col, indent });
      i += 2;
      continue;
    }
    if (
      twoChar === '+=' ||
      twoChar === '-=' ||
      twoChar === '*=' ||
      twoChar === '/=' ||
      twoChar === '%=' ||
      twoChar === '&=' ||
      twoChar === '|=' ||
      twoChar === '^='
    ) {
      out.push({ type: 'COMPOUND_ASSIGN', value: twoChar, line: lineNum, column: col, indent });
      i += 2;
      continue;
    }

    if (ch === '=') {
      out.push({ type: 'ASSIGN', value: ch, line: lineNum, column: col, indent });
      i += 1;
      continue;
    }
    if (ch === '>' || ch === '<') {
      out.push({ type: 'COMPARE', value: ch, line: lineNum, column: col, indent });
      i += 1;
      continue;
    }
    if (ch === '!') {
      out.push({ type: 'LOGICAL', value: ch, line: lineNum, column: col, indent });
      i += 1;
      continue;
    }
    if (ch === '&' || ch === '|' || ch === '^' || ch === '~') {
      out.push({ type: 'BITWISE', value: ch, line: lineNum, column: col, indent });
      i += 1;
      continue;
    }
    if (ch === '+' || ch === '-' || ch === '*' || ch === '/' || ch === '%') {
      out.push({ type: 'OPERATOR', value: ch, line: lineNum, column: col, indent });
      i += 1;
      continue;
    }

    const singleMap: Record<string, TokenType> = {
      '?': 'QUESTION',
      ':': 'COLON',
      '.': 'DOT',
      '(': 'LPAREN',
      ')': 'RPAREN',
      '{': 'LBRACE',
      '}': 'RBRACE',
      '[': 'LBRACKET',
      ']': 'RBRACKET',
      ',': 'COMMA',
      ';': 'SEMICOLON',
    };

    if (singleMap[ch]) {
      out.push({ type: singleMap[ch], value: ch, line: lineNum, column: col, indent });
      i += 1;
      continue;
    }

    throw makeError(
      lines,
      'Syntax',
      lineNum,
      col,
      `Unexpected character "${ch}".`,
      'Check for typos or put text inside double quotes like "hello".',
    );
  }

  return { tokens: out, hasTokens: lineHasTokens };
}

/**
 * Phase 1: Tokenizer (Lexer) with C++ preprocessor handling
 */
export function tokenize(source: string): Token[] {
  const normalized = source.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  const lines = normalized.split('\n');
  const tokens: Token[] = [];
  const inBlockCommentRef = { active: false, line: 1, col: 1 };
  const macros = new Map<string, Token[]>();

  for (let lineIdx = 0; lineIdx < lines.length; lineIdx++) {
    const lineNum = lineIdx + 1;
    const rawLine = lines[lineIdx];

    let indent = 0;
    let i = 0;
    while (i < rawLine.length) {
      if (rawLine[i] === ' ') {
        indent += 1;
        i += 1;
      } else if (rawLine[i] === '\t') {
        indent += 2;
        i += 1;
      } else {
        break;
      }
    }

    if (i >= rawLine.length) continue;

    // C++ preprocessor directives (#include, #pragma, #define, #ifdef, #ifndef, #endif)
    if (!inBlockCommentRef.active && rawLine[i] === '#') {
      const rest = rawLine.slice(i + 1).trim();
      const defineMatch = rest.match(/^define\s+([a-zA-Z_][a-zA-Z0-9_]*)\s+(.+)$/);
      if (defineMatch) {
        const [, macroName, macroExpr] = defineMatch;
        const { tokens: macroTokens } = tokenizeLineContent(
          macroExpr,
          lineNum,
          indent,
          0,
          lines,
          { active: false, line: lineNum, col: 1 },
          macros,
          1,
        );
        macros.set(macroName, macroTokens);
      }
      // Skip preprocessor directive lines cleanly
      continue;
    }

    const { tokens: lineTokens, hasTokens } = tokenizeLineContent(
      rawLine,
      lineNum,
      indent,
      i,
      lines,
      inBlockCommentRef,
      macros,
    );
    tokens.push(...lineTokens);

    if (hasTokens) {
      tokens.push({ type: 'NEWLINE', value: '\n', line: lineNum, column: rawLine.length + 1, indent });
    }
  }

  if (inBlockCommentRef.active) {
    throw makeError(
      lines,
      'Syntax',
      inBlockCommentRef.line,
      inBlockCommentRef.col,
      'This block comment "/*" is missing its closing "*/".',
      'Add "*/" where the comment should end.',
    );
  }

  tokens.push({
    type: 'EOF',
    value: '',
    line: lines.length,
    column: (lines[lines.length - 1]?.length ?? 0) + 1,
    indent: 0,
  });

  return tokens;
}

/**
 * Phase 2: Recursive-Descent Parser (Classic NileML + Core C++)
 */
export function parse(tokens: Token[], source: string): Statement[] {
  const lines = source.replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n');
  let pos = 0;
  let insideCout = false;
  let insideCin = false;
  const knownTypes = new Set<string>(['string', 'vector', 'map', 'unordered_map', 'set', 'unordered_set', 'pair', 'deque', 'list', 'stack', 'queue', 'array']);

  const peek = (offset = 0): Token => tokens[Math.min(Math.max(0, pos + offset), tokens.length - 1)];
  const advance = (): Token => {
    const tok = peek();
    if (pos < tokens.length - 1) pos += 1;
    return tok;
  };
  const isAtEnd = (): boolean => peek().type === 'EOF';

  const skipSeparators = (): void => {
    while (peek().type === 'NEWLINE' || peek().type === 'SEMICOLON') {
      advance();
    }
  };

  const skipNewlines = (): void => {
    while (peek().type === 'NEWLINE') {
      advance();
    }
  };

  const expectEndOfLine = (context: string): void => {
    const tok = peek();
    if (tok.type === 'SEMICOLON') {
      advance();
      if (peek().type === 'NEWLINE') advance();
      return;
    }
    if (tok.type === 'NEWLINE') {
      advance();
      return;
    }
    if (
      tok.type === 'EOF' ||
      tok.type === 'RBRACE' ||
      (tok.type === 'KEYWORD' &&
        (tok.value === 'end' ||
          tok.value === 'else' ||
          tok.value === 'case' ||
          tok.value === 'default'))
    ) {
      return;
    }
    throw makeError(
      lines,
      'Syntax',
      tok.line,
      tok.column,
      `Unexpected "${tok.value}" at the end of ${context}.`,
      'Put each new command on its own line or separate commands with ";".',
    );
  };

  const isTypeStartToken = (tok: Token): boolean => {
    if (tok.type === 'KEYWORD') {
      return (
        tok.value === 'const' ||
        CPP_TYPE_MODIFIERS.has(tok.value) ||
        CPP_BASE_TYPES.has(tok.value)
      );
    }
    if (tok.type === 'IDENTIFIER') {
      if (CPP_CONTAINER_TYPES.has(tok.value)) return true;
      if (tok.value === 'std' && peek(1).type === 'DOUBLE_COLON') return true;
      if (knownTypes.has(tok.value)) return true;
    }
    return false;
  };

  const skipTemplateArgs = (): string => {
    if (peek().type !== 'COMPARE' || peek().value !== '<') return '';
    let depth = 0;
    let raw = '';
    while (!isAtEnd()) {
      const t = advance();
      raw += t.value;
      if (t.type === 'COMPARE' && t.value === '<') depth += 1;
      else if (t.type === 'COMPARE' && t.value === '>') {
        depth -= 1;
        if (depth <= 0) break;
      } else if (t.type === 'STREAM_IN') {
        depth -= 2;
        if (depth <= 0) break;
      }
    }
    return raw;
  };

  const tryReadCppType = (): {
    baseType: string;
    fullType: string;
    isConst: boolean;
    isStatic: boolean;
    isVirtual: boolean;
    hadTemplate: boolean;
  } | null => {
    const startPos = pos;
    let isConst = false;
    let isStatic = false;
    let isVirtual = false;
    let baseType = '';
    let hadTemplate = false;
    let sawModifier = false;
    let sawTypeWord = false;

    while (!isAtEnd()) {
      const tok = peek();
      if (tok.type === 'KEYWORD' && tok.value === 'const') {
        isConst = true;
        sawModifier = true;
        advance();
        continue;
      }
      if (tok.type === 'KEYWORD' && tok.value === 'static') {
        isStatic = true;
        sawModifier = true;
        advance();
        continue;
      }
      if (tok.type === 'KEYWORD' && tok.value === 'virtual') {
        isVirtual = true;
        sawModifier = true;
        advance();
        continue;
      }
      if (tok.type === 'KEYWORD' && CPP_TYPE_MODIFIERS.has(tok.value)) {
        if (tok.value === 'unsigned' || tok.value === 'signed' || tok.value === 'long' || tok.value === 'short') {
          baseType = tok.value;
          sawTypeWord = true;
        }
        sawModifier = true;
        advance();
        continue;
      }
      break;
    }

    // Handle optional std:: or Namespace:: qualifier
    if (peek().type === 'IDENTIFIER' && peek(1).type === 'DOUBLE_COLON') {
      const ns = peek().value;
      if (ns === 'std' || knownTypes.has(peek(2).value) || CPP_CONTAINER_TYPES.has(peek(2).value) || peek(2).value === 'string') {
        advance();
        advance();
      }
    }

    const typeTok = peek();
    if (typeTok.type === 'KEYWORD' && CPP_BASE_TYPES.has(typeTok.value)) {
      baseType = typeTok.value;
      sawTypeWord = true;
      advance();
      // Handle `long long`, `long int`, `long double`
      while (peek().type === 'KEYWORD' && (peek().value === 'long' || peek().value === 'int' || peek().value === 'double' || peek().value === 'short')) {
        baseType = peek().value;
        advance();
      }
    } else if (typeTok.type === 'IDENTIFIER' && (CPP_CONTAINER_TYPES.has(typeTok.value) || knownTypes.has(typeTok.value))) {
      baseType = typeTok.value;
      sawTypeWord = true;
      advance();
    } else if (!sawTypeWord) {
      pos = startPos;
      return null;
    }

    let fullType = baseType;
    if (peek().type === 'COMPARE' && peek().value === '<' && (CPP_CONTAINER_TYPES.has(baseType) || knownTypes.has(baseType))) {
      fullType += skipTemplateArgs();
      hadTemplate = true;
    }

    // Handle trailing `const`, pointers `*`, references `&`
    while (
      (peek().type === 'OPERATOR' && peek().value === '*') ||
      (peek().type === 'BITWISE' && peek().value === '&') ||
      (peek().type === 'LOGICAL' && peek().value === '&&') ||
      (peek().type === 'KEYWORD' && peek().value === 'const')
    ) {
      if (peek().value === 'const') isConst = true;
      advance();
    }

    if (!sawTypeWord && !sawModifier) {
      pos = startPos;
      return null;
    }
    return { baseType, fullType, isConst, isStatic, isVirtual, hadTemplate };
  };

  const parseBraceBlock = (ownerLabel: string, startTok: Token): Statement[] => {
    advance(); // consume '{'
    const body: Statement[] = [];
    skipSeparators();
    while (!isAtEnd() && peek().type !== 'RBRACE') {
      if (peek().type === 'KEYWORD' && peek().value === 'end') {
        throw makeError(
          lines,
          'Syntax',
          peek().line,
          peek().column,
          `This ${ownerLabel} block started with "{" so it should close with "}", not "end".`,
          'Replace "end" with "}".',
        );
      }
      body.push(parseStatement());
      skipSeparators();
    }
    if (peek().type !== 'RBRACE') {
      throw makeError(
        lines,
        'Syntax',
        startTok.line,
        startTok.column,
        `This ${ownerLabel} block starting on line ${startTok.line} is missing its closing "}".`,
        'Add "}" at the end of the block.',
      );
    }
    advance(); // consume '}'
    if (peek().type === 'SEMICOLON') advance();
    return body;
  };

  const parseEndBlock = (ownerLabel: string, startTok: Token): Statement[] => {
    const body: Statement[] = [];
    skipSeparators();
    while (!isAtEnd()) {
      const tok = peek();
      if (tok.type === 'KEYWORD' && tok.value === 'end') {
        advance();
        expectEndOfLine('"end"');
        return body;
      }
      if (tok.type === 'KEYWORD' && tok.value === 'else') {
        throw makeError(
          lines,
          'Syntax',
          tok.line,
          tok.column,
          `Found "else" inside a ${ownerLabel} block with no matching "if".`,
          '"else" can only be used with an "if" statement.',
        );
      }
      body.push(parseStatement());
      skipSeparators();
    }
    throw makeError(
      lines,
      'Syntax',
      startTok.line,
      startTok.column,
      `The ${ownerLabel} starting on line ${startTok.line} is missing its closing "end".`,
      'Add "end" on a new line after the block body (or use curly braces { ... }).',
    );
  };

  const parseIndentBlock = (ownerLabel: string, headerIndent: number, startTok: Token): Statement[] => {
    if (peek().type !== 'NEWLINE' && peek().type !== 'EOF') {
      return [parseStatement()];
    }
    skipNewlines();
    const body: Statement[] = [];
    if (isAtEnd()) return body;
    const firstTok = peek();
    if (firstTok.indent <= headerIndent) {
      throw makeError(
        lines,
        'Syntax',
        startTok.line,
        startTok.column,
        `Expected an indented block inside ${ownerLabel} after ":".`,
        'Indent the lines inside the block (for example, 2 spaces), or use curly braces { ... }.',
      );
    }
    while (!isAtEnd()) {
      skipNewlines();
      if (isAtEnd()) break;
      const nextTok = peek();
      if (nextTok.indent <= headerIndent) break;
      body.push(parseStatement());
    }
    return body;
  };

  const parseParams = (ownerName: string): ParamDef[] => {
    if (peek().type !== 'LPAREN') {
      throw makeError(
        lines,
        'Syntax',
        peek().line,
        peek().column,
        `Expected "(" after function name "${ownerName}".`,
        `Example: fn ${ownerName}()`,
      );
    }
    advance(); // consume '('
    const params: ParamDef[] = [];
    skipNewlines();
    if (peek().type !== 'RPAREN') {
      while (!isAtEnd()) {
        skipNewlines();
        // Allow C++ `(void)` empty param list
        if (peek().type === 'KEYWORD' && peek().value === 'void' && peek(1).type === 'RPAREN') {
          advance();
          break;
        }
        // Allow `...` variadic catch-all
        if (peek().type === 'ELLIPSIS') {
          advance();
          break;
        }
        let typeAnnotation: string | undefined;
        if (isTypeStartToken(peek())) {
          const saved = pos;
          const t = tryReadCppType();
          if (t && (peek().type === 'IDENTIFIER' || peek().type === 'COMMA' || peek().type === 'RPAREN')) {
            typeAnnotation = t.baseType;
          } else {
            pos = saved;
          }
        }
        // Allow unnamed typed param like `void foo(int)`
        if (peek().type === 'COMMA' || peek().type === 'RPAREN') {
          params.push({ name: `_arg${params.length}`, typeAnnotation });
        } else {
          const paramTok = peek();
          if (paramTok.type !== 'IDENTIFIER') {
            throw makeError(
              lines,
              'Syntax',
              paramTok.line,
              paramTok.column,
              'Expected a parameter name inside the parentheses.',
              `Example: fn ${ownerName}(a, b)`,
            );
          }
          advance();
          // Skip C++ array parameter brackets: `char* argv[]` or `int arr[]`
          if (peek().type === 'LBRACKET') {
            advance();
            if (peek().type !== 'RBRACKET') parseExpression();
            if (peek().type === 'RBRACKET') advance();
          }
          let defaultValue: Expr | null = null;
          if (peek().type === 'ASSIGN') {
            advance();
            defaultValue = parseExpression();
          }
          params.push({ name: paramTok.value, typeAnnotation, defaultValue });
        }
        skipNewlines();
        if (peek().type === 'COMMA') {
          advance();
          continue;
        }
        break;
      }
    }
    if (peek().type !== 'RPAREN') {
      throw makeError(
        lines,
        'Syntax',
        peek().line,
        peek().column,
        `Expected ")" after parameters for "${ownerName}".`,
        `Separate parameters with commas: ${ownerName}(a, b)`,
      );
    }
    advance(); // consume ')'
    return params;
  };

  const parseProgram = (): Statement[] => {
    const statements: Statement[] = [];
    skipSeparators();
    while (!isAtEnd()) {
      const tok = peek();
      if (tok.type === 'KEYWORD' && tok.value === 'end') {
        throw makeError(lines, 'Syntax', tok.line, tok.column, 'Found an extra "end" with no matching block.', 'Remove this "end" or add a matching block above it.');
      }
      if (tok.type === 'RBRACE') {
        throw makeError(lines, 'Syntax', tok.line, tok.column, 'Found an extra "}" with no matching "{".', 'Remove this "}" or add a matching "{" above it.');
      }
      if (tok.type === 'KEYWORD' && tok.value === 'else') {
        throw makeError(lines, 'Syntax', tok.line, tok.column, 'Found "else" without a matching "if" above it.', 'An "else" block can only appear inside an "if" statement.');
      }
      statements.push(parseStatement());
      skipSeparators();
    }
    return statements;
  };

  const parseTypedDeclarationOrFunction = (allowNoEol = false): Statement | null => {
    const savedPos = pos;
    const startTok = peek();
    const tInfo = tryReadCppType();
    if (!tInfo) {
      pos = savedPos;
      return null;
    }

    const nameTok = peek();
    if (nameTok.type !== 'IDENTIFIER') {
      pos = savedPos;
      return null;
    }

    // Check if this is a C++ function definition: `int add(int a, int b) { ... }`
    // Distinguish from constructor-init variable declaration: `Point p(3, 4);`
    if (peek(1).type === 'LPAREN') {
      const isUserTypeCtorCall = knownTypes.has(tInfo.baseType) && !CPP_BASE_TYPES.has(tInfo.baseType);
      // Scan past matching ')' to see if '{' follows!
      let depth = 0;
      let scan = pos + 1;
      while (scan < tokens.length) {
        if (tokens[scan].type === 'LPAREN') depth += 1;
        else if (tokens[scan].type === 'RPAREN') {
          depth -= 1;
          if (depth === 0) break;
        }
        scan += 1;
      }
      let afterIdx = scan + 1;
      while (
        afterIdx < tokens.length &&
        (tokens[afterIdx].type === 'KEYWORD' &&
          (tokens[afterIdx].value === 'const' ||
            tokens[afterIdx].value === 'override' ||
            tokens[afterIdx].value === 'final' ||
            tokens[afterIdx].value === 'noexcept'))
      ) {
        afterIdx += 1;
      }
      const nextAfterParen = tokens[afterIdx];
      const looksLikeFuncDef =
        nextAfterParen &&
        (nextAfterParen.type === 'LBRACE' ||
          nextAfterParen.type === 'COLON' ||
          (nextAfterParen.type === 'ARROW' && !isUserTypeCtorCall));

      if (looksLikeFuncDef) {
        advance(); // consume nameTok
        const params = parseParams(nameTok.value);
        // Optional trailing const / override / final / -> returnType
        while (
          peek().type === 'KEYWORD' &&
          (peek().value === 'const' || peek().value === 'override' || peek().value === 'final')
        ) {
          advance();
        }
        if (peek().type === 'ARROW') {
          advance();
          tryReadCppType();
        }
        let body: Statement[];
        if (peek().type === 'COLON') {
          advance();
          body = parseIndentBlock(`function "${nameTok.value}"`, startTok.indent, startTok);
        } else {
          skipNewlines();
          if (peek().type !== 'LBRACE') {
            throw makeError(lines, 'Syntax', peek().line, peek().column, `Expected "{" or ":" to open function "${nameTok.value}".`, `Example: ${tInfo.baseType} ${nameTok.value}() { ... }`);
          }
          body = parseBraceBlock(`function "${nameTok.value}"`, startTok);
        }
        return {
          kind: 'Function',
          name: nameTok.value,
          params,
          body,
          returnType: tInfo.baseType,
          line: startTok.line,
          column: startTok.column,
        };
      }
    }

    // Otherwise it's a variable declaration (single or comma-separated multi-decl)
    // Make sure it's not a constructor call expression like `Point(3, 4)` (already handled since nameTok must be IDENTIFIER)
    // Also guard against `std::cout << ...` (where cout wasn't a known type)
    const decls: Statement[] = [];
    let first = true;
    while (first || peek().type === 'COMMA') {
      if (!first) {
        advance(); // consume ','
        // Skip optional `*` or `&` in `int *a = nullptr, *b = nullptr`
        while (peek().type === 'OPERATOR' && peek().value === '*' || peek().type === 'BITWISE' && peek().value === '&') {
          advance();
        }
      }
      first = false;
      const vTok = peek();
      if (vTok.type !== 'IDENTIFIER') {
        if (decls.length === 0) {
          pos = savedPos;
          return null;
        }
        break;
      }
      advance(); // consume var name

      let isArrayDecl = false;
      if (peek().type === 'LBRACKET') {
        isArrayDecl = true;
        advance();
        if (peek().type !== 'RBRACKET') parseExpression(); // size expr
        if (peek().type !== 'RBRACKET') {
          throw makeError(lines, 'Syntax', peek().line, peek().column, 'Expected "]" in array declaration.', 'Example: int nums[3] = {1, 2, 3};');
        }
        advance();
      }

      let value: Expr | null = null;
      let ctorArgs: Expr[] | null = null;

      if (peek().type === 'COMPARE' && peek().value === '==') {
        throw makeError(lines, 'Syntax', peek().line, peek().column, `Use a single "=" to assign a value.`, `Change "==" to "=": ${tInfo.baseType} ${vTok.value} = ...`);
      }

      if (peek().type === 'ASSIGN') {
        advance();
        value = parseExpression();
      } else if (peek().type === 'LBRACE') {
        // Uniform brace initialization: `int x{42};` or `vector<int> v{1, 2, 3};`
        value = parseBraceInit();
      } else if (peek().type === 'LPAREN') {
        // Direct constructor initialization: `Point p(3, 4);` or `vector<int> v(5, 0);`
        const openTok = advance();
        ctorArgs = parseArgs(vTok.value, openTok);
      }

      const typeAnn = isArrayDecl ? 'array' : tInfo.fullType;
      decls.push({
        kind: 'Let',
        name: vTok.value,
        value,
        ctorArgs,
        isConst: tInfo.isConst,
        typeAnnotation: typeAnn,
        isArrayDecl,
        line: startTok.line,
        column: startTok.column,
      });

      if (allowNoEol) break;
    }

    if (!allowNoEol) {
      expectEndOfLine(`"${tInfo.baseType}" declaration`);
    }

    if (decls.length === 1) return decls[0];
    return { kind: 'Block', body: decls, line: startTok.line, column: startTok.column };
  };

  const parseStatement = (): Statement => {
    skipSeparators();
    const tok = peek();

    // Standalone block `{ ... }`
    if (tok.type === 'LBRACE') {
      const body = parseBraceBlock('block', tok);
      return { kind: 'Block', body, line: tok.line, column: tok.column };
    }

    // Prefix ++i / --i statement
    if (tok.type === 'INC_DEC' && peek(1).type === 'IDENTIFIER') {
      const opTok = advance();
      const id = advance();
      if (peek().type === 'LBRACKET') {
        const br = advance();
        const index = parseExpression();
        if (peek().type !== 'RBRACKET') {
          throw makeError(lines, 'Syntax', br.line, br.column, 'Missing closing "]".', 'Example: ++arr[0]');
        }
        advance();
        expectEndOfLine('increment');
        return {
          kind: 'IndexUpdate',
          target: { kind: 'Variable', name: id.value, line: id.line, column: id.column },
          index,
          op: opTok.value as '++' | '--',
          line: opTok.line,
          column: opTok.column,
        };
      }
      expectEndOfLine(`"${opTok.value}${id.value}"`);
      return {
        kind: 'Update',
        name: id.value,
        op: opTok.value as '++' | '--',
        line: opTok.line,
        column: opTok.column,
      };
    }

    // Handle `std::cout`, `std::cerr`, `std::clog`, `std::cin` at statement start
    if (tok.type === 'IDENTIFIER' && tok.value === 'std' && peek(1).type === 'DOUBLE_COLON') {
      const member = peek(2);
      if (member.type === 'KEYWORD' && (member.value === 'cout' || member.value === 'cerr' || member.value === 'clog')) {
        advance(); // std
        advance(); // ::
        return parseCout(member.value !== 'cout');
      }
      if (member.type === 'KEYWORD' && member.value === 'cin') {
        advance(); // std
        advance(); // ::
        return parseCin();
      }
    }

    if (tok.type === 'KEYWORD') {
      if (tok.value === 'let') return parseLet(false, false);
      if (tok.value === 'const') {
        // C++ `const int MAX = 10` / `const auto x = 5` / `const vector<int> v = ...`
        if (isTypeStartToken(peek(1)) && peek(1).value !== 'const') {
          const parsed = parseTypedDeclarationOrFunction(false);
          if (parsed) return parsed;
        }
        return parseLet(true, false);
      }
      if (tok.value === 'say' || tok.value === 'print') return parseSay();
      if (tok.value === 'cout' || tok.value === 'cerr' || tok.value === 'clog') {
        return parseCout(tok.value !== 'cout');
      }
      if (tok.value === 'cin') return parseCin();
      if (tok.value === 'clear') {
        advance();
        expectEndOfLine('"clear"');
        return { kind: 'Clear', line: tok.line, column: tok.column };
      }
      if (tok.value === 'assert') return parseAssert();
      if (tok.value === 'swap') {
        if (peek(1).type === 'LPAREN') {
          // Support both `swap(a, b)` statement AND `swap a, b`
          return parseSwap();
        }
        return parseSwap();
      }
      if (tok.value === 'stop' || tok.value === 'exit') return parseStop();
      if (tok.value === 'delete') {
        const kw = advance();
        if (peek().type === 'LBRACKET') {
          advance();
          if (peek().type === 'RBRACKET') advance();
        }
        const target = peek().type === 'IDENTIFIER' ? advance().value : '';
        expectEndOfLine('"delete"');
        return { kind: 'Delete', target, line: kw.line, column: kw.column };
      }
      if (tok.value === 'using') return parseUsing();
      if (tok.value === 'typedef') return parseTypedef();
      if (tok.value === 'namespace') return parseNamespace();
      if (tok.value === 'try') return parseTryCatch();
      if (tok.value === 'throw') return parseThrow();
      if (tok.value === 'repeat') return parseRepeat();
      if (tok.value === 'while') return parseWhile();
      if (tok.value === 'do') return parseDoWhile();
      if (tok.value === 'for') return parseFor();
      if (tok.value === 'if') return parseIf();
      if (tok.value === 'elif') {
        throw makeError(lines, 'Syntax', tok.line, tok.column, 'Found "elif" without a matching "if".', 'Place "elif" immediately after an "if" or another "elif" block.');
      }
      if (tok.value === 'switch') return parseSwitch();
      if (tok.value === 'struct' || tok.value === 'class') return parseStruct();
      if (tok.value === 'enum') return parseEnum();
      if (tok.value === 'fn' || tok.value === 'def') return parseFunction();
      if (tok.value === 'pass') {
        advance();
        expectEndOfLine('"pass"');
        return { kind: 'Block', body: [], line: tok.line, column: tok.column };
      }
      if (tok.value === 'return') return parseReturn();
      if (tok.value === 'break') {
        advance();
        expectEndOfLine('"break"');
        return { kind: 'Break', line: tok.line, column: tok.column };
      }
      if (tok.value === 'continue') {
        advance();
        expectEndOfLine('"continue"');
        return { kind: 'Continue', line: tok.line, column: tok.column };
      }
      if (tok.value === 'template') {
        advance();
        skipTemplateArgs();
        skipNewlines();
        return parseStatement();
      }
      if (isTypeStartToken(tok)) {
        const parsed = parseTypedDeclarationOrFunction(false);
        if (parsed) return parsed;
      }
      if (tok.value === 'this') {
        return parsePostfixStatement(tok);
      }
    }

    // Check C++ container / user-defined class variable declaration: `vector<int> v;`, `Point p(3, 4);`
    if (tok.type === 'IDENTIFIER' && isTypeStartToken(tok)) {
      const next = peek(1);
      // Avoid confusing `Point(3, 4)` or `std::sort(...)` with declarations
      if (
        next.type === 'IDENTIFIER' ||
        (next.type === 'COMPARE' && next.value === '<' && CPP_CONTAINER_TYPES.has(tok.value)) ||
        (tok.value === 'std' && next.type === 'DOUBLE_COLON' && (CPP_CONTAINER_TYPES.has(peek(2).value) || peek(2).value === 'string'))
      ) {
        const parsed = parseTypedDeclarationOrFunction(false);
        if (parsed) return parsed;
      }
    }

    if (tok.type === 'IDENTIFIER') {
      const next = peek(1);

      if (next.type === 'INC_DEC') {
        const id = advance();
        const opTok = advance();
        expectEndOfLine(`"${id.value}${opTok.value}"`);
        return {
          kind: 'Update',
          name: id.value,
          op: opTok.value as '++' | '--',
          line: id.line,
          column: id.column,
        };
      }

      if (next.type === 'ASSIGN' || next.type === 'COMPOUND_ASSIGN') {
        const id = advance();
        const opTok = advance();
        if (peek().type === 'NEWLINE' || peek().type === 'EOF' || peek().type === 'SEMICOLON') {
          throw makeError(
            lines,
            'Syntax',
            opTok.line,
            opTok.column,
            `Missing a value after "${id.value} ${opTok.value}".`,
            `Example: ${id.value} ${opTok.value} 1`,
          );
        }
        const value = parseExpression();
        expectEndOfLine(`"${id.value} ${opTok.value}"`);
        return {
          kind: 'Assign',
          name: id.value,
          op: opTok.value as CompoundAssignOp,
          value,
          line: id.line,
          column: id.column,
        };
      }

      if (
        next.type === 'LPAREN' ||
        next.type === 'LBRACKET' ||
        next.type === 'DOT' ||
        next.type === 'ARROW' ||
        next.type === 'DOUBLE_COLON'
      ) {
        return parsePostfixStatement(tok);
      }

      const suggestion = findClosestName(tok.value, [
        'let',
        'const',
        'int',
        'double',
        'float',
        'string',
        'bool',
        'auto',
        'void',
        'say',
        'cout',
        'cin',
        'repeat',
        'while',
        'do',
        'for',
        'if',
        'switch',
        'struct',
        'class',
        'enum',
        'namespace',
        'using',
        'try',
        'throw',
        'fn',
        'return',
        'break',
        'continue',
        'clear',
        'assert',
        'swap',
        'stop',
        'exit',
      ]);
      throw makeError(
        lines,
        'Syntax',
        tok.line,
        tok.column,
        `Unknown command "${tok.value}".`,
        suggestion
          ? `Did you mean "${suggestion}"?`
          : 'Try let, const, int, auto, say, cout, assert, swap, for, while, do, if, switch, struct, class, enum, namespace, or fn.',
      );
    }

    throw makeError(
      lines,
      'Syntax',
      tok.line,
      tok.column,
      `Could not understand "${tok.value || 'this line'}".`,
      'Start a line with a command like let, int, say, cout, if, for, while, switch, struct, class, or fn.',
    );
  };

  const parsePostfixStatement = (tok: Token): Statement => {
    const lhs = parsePostfix();
    if (lhs.kind === 'Index') {
      if (peek().type === 'INC_DEC') {
        const opTok = advance();
        expectEndOfLine('array/map update');
        return {
          kind: 'IndexUpdate',
          target: lhs.target,
          index: lhs.index,
          op: opTok.value as '++' | '--',
          line: tok.line,
          column: tok.column,
        };
      }
      if (peek().type === 'ASSIGN' || peek().type === 'COMPOUND_ASSIGN') {
        const opTok = advance();
        const value = parseExpression();
        expectEndOfLine('array/map assignment');
        return {
          kind: 'IndexAssign',
          target: lhs.target,
          index: lhs.index,
          op: opTok.value as CompoundAssignOp,
          value,
          line: tok.line,
          column: tok.column,
        };
      }
    }
    if (lhs.kind === 'Member') {
      if (peek().type === 'INC_DEC') {
        const opTok = advance();
        expectEndOfLine('member update');
        return {
          kind: 'MemberUpdate',
          target: lhs.target,
          property: lhs.property,
          op: opTok.value as '++' | '--',
          line: tok.line,
          column: tok.column,
        };
      }
      if (peek().type === 'ASSIGN' || peek().type === 'COMPOUND_ASSIGN') {
        const opTok = advance();
        const value = parseExpression();
        expectEndOfLine('member assignment');
        return {
          kind: 'MemberAssign',
          target: lhs.target,
          property: lhs.property,
          op: opTok.value as CompoundAssignOp,
          value,
          line: tok.line,
          column: tok.column,
        };
      }
    }
    expectEndOfLine('expression');
    return { kind: 'ExprStmt', expression: lhs, line: tok.line, column: tok.column };
  };

  const parseLet = (isConst: boolean, allowNoEol = false): Statement => {
    const kw = advance();
    const nameTok = peek();

    if (nameTok.type === 'NEWLINE' || nameTok.type === 'EOF') {
      throw makeError(lines, 'Syntax', kw.line, kw.column, `Incomplete "${kw.value}" statement — missing variable name.`, `Try writing: ${kw.value} score = 10`);
    }
    if (nameTok.type === 'KEYWORD') {
      throw makeError(lines, 'Syntax', nameTok.line, nameTok.column, `"${nameTok.value}" is a reserved keyword and cannot be used as a variable name.`, 'Choose a different name like "score", "hero", or "count".');
    }
    if (nameTok.type !== 'IDENTIFIER') {
      throw makeError(lines, 'Syntax', nameTok.line, nameTok.column, `"${nameTok.value}" is not a valid variable name.`, 'Variable names must start with a letter or underscore (e.g. score, playerName).');
    }
    advance();

    const eqTok = peek();
    if (eqTok.type === 'COMPARE' && eqTok.value === '==') {
      throw makeError(lines, 'Syntax', eqTok.line, eqTok.column, `Use a single "=" to assign a value with "${kw.value}".`, `Change "==" to "=": ${kw.value} ${nameTok.value} = ...`);
    }
    if (eqTok.type !== 'ASSIGN') {
      throw makeError(lines, 'Syntax', eqTok.line, eqTok.column, `Expected "=" after variable name "${nameTok.value}".`, `Write: ${kw.value} ${nameTok.value} = 10`);
    }
    advance();

    if (peek().type === 'NEWLINE' || peek().type === 'EOF' || peek().type === 'SEMICOLON') {
      throw makeError(lines, 'Syntax', eqTok.line, eqTok.column, `Missing a value after "${kw.value} ${nameTok.value} =".`, `Give "${nameTok.value}" a value, like: ${kw.value} ${nameTok.value} = 0`);
    }

    const value = parseExpression();
    if (!allowNoEol) expectEndOfLine(`"${kw.value} ${nameTok.value}"`);
    return {
      kind: 'Let',
      name: nameTok.value,
      value,
      isConst,
      line: kw.line,
      column: kw.column,
    };
  };

  const parseSay = (): Statement => {
    const kw = advance();
    if (peek().type === 'LPAREN') {
      const saved = pos;
      const open = advance();
      const args = parseArgs(kw.value, open);
      const after = peek();
      if (
        after.type === 'NEWLINE' ||
        after.type === 'EOF' ||
        after.type === 'SEMICOLON' ||
        after.type === 'RBRACE'
      ) {
        expectEndOfLine(`"${kw.value}"`);
        return { kind: 'Say', expressions: args, line: kw.line, column: kw.column };
      }
      pos = saved;
    }
    if (peek().type === 'NEWLINE' || peek().type === 'EOF' || peek().type === 'SEMICOLON') {
      throw makeError(lines, 'Syntax', kw.line, kw.column, `Nothing to print after "${kw.value}".`, `Add text, a number, or a variable after "${kw.value}". Example: ${kw.value} "Hello world!"`);
    }
    const expressions: Expr[] = [parseExpression()];
    while (peek().type === 'COMMA') {
      advance();
      skipNewlines();
      expressions.push(parseExpression());
    }
    expectEndOfLine(`"${kw.value}"`);
    return { kind: 'Say', expressions, line: kw.line, column: kw.column };
  };

  const parseCout = (isError = false): Statement => {
    const kw = advance(); // consume 'cout' / 'cerr' / 'clog'
    if (peek().type !== 'STREAM_OUT') {
      throw makeError(lines, 'Syntax', peek().line, peek().column, `Expected "<<" after "${kw.value}".`, `Example: ${kw.value} << "Hello " << name << endl`);
    }
    const parts: Array<Expr | 'endl'> = [];
    const prevInside = insideCout;
    insideCout = true;
    try {
      while (peek().type === 'STREAM_OUT') {
        advance(); // consume '<<'
        skipNewlines();
        if (peek().type === 'IDENTIFIER' && peek().value === 'std' && peek(1).type === 'DOUBLE_COLON' && peek(2).type === 'KEYWORD' && peek(2).value === 'endl') {
          advance(); advance(); advance();
          parts.push('endl');
        } else if (peek().type === 'KEYWORD' && peek().value === 'endl') {
          advance();
          parts.push('endl');
        } else {
          parts.push(parseExpression());
        }
      }
    } finally {
      insideCout = prevInside;
    }
    expectEndOfLine(`"${kw.value}"`);
    return { kind: 'Cout', parts, isError, line: kw.line, column: kw.column };
  };

  const parseCin = (): Statement => {
    const kw = advance(); // consume 'cin'
    if (peek().type !== 'STREAM_IN') {
      throw makeError(lines, 'Syntax', peek().line, peek().column, 'Expected ">>" after "cin".', 'Example: cin >> name');
    }
    const targets: Expr[] = [];
    const prevInside = insideCin;
    insideCin = true;
    try {
      while (peek().type === 'STREAM_IN') {
        advance();
        targets.push(parsePostfix());
      }
    } finally {
      insideCin = prevInside;
    }
    expectEndOfLine('"cin"');
    return { kind: 'Cin', targets, line: kw.line, column: kw.column };
  };

  const parseUsing = (): Statement => {
    const kw = advance(); // 'using'
    if (peek().type === 'IDENTIFIER' && peek().value === 'namespace') {
      // Just in case
    }
    if (peek().type === 'KEYWORD' && peek().value === 'namespace') {
      advance();
      const nameTok = peek();
      if (nameTok.type !== 'IDENTIFIER') {
        throw makeError(lines, 'Syntax', nameTok.line, nameTok.column, 'Expected a namespace name after "using namespace".', 'Example: using namespace std;');
      }
      advance();
      expectEndOfLine('"using namespace"');
      return { kind: 'UsingNamespace', name: nameTok.value, line: kw.line, column: kw.column };
    }
    // `using Alias = Type;`
    const aliasTok = peek();
    if (aliasTok.type === 'IDENTIFIER' && peek(1).type === 'ASSIGN') {
      advance();
      advance(); // '='
      const targetInfo = tryReadCppType();
      const targetName = targetInfo ? targetInfo.baseType : peek().value;
      if (!targetInfo && !isAtEnd()) advance();
      knownTypes.add(aliasTok.value);
      expectEndOfLine('"using"');
      return { kind: 'TypeAlias', alias: aliasTok.value, target: targetName, line: kw.line, column: kw.column };
    }
    // `using std::cout;`
    while (!isAtEnd() && peek().type !== 'SEMICOLON' && peek().type !== 'NEWLINE') advance();
    expectEndOfLine('"using"');
    return { kind: 'UsingNamespace', name: 'std', line: kw.line, column: kw.column };
  };

  const parseTypedef = (): Statement => {
    const kw = advance(); // 'typedef'
    const tInfo = tryReadCppType();
    const aliasTok = peek();
    if (aliasTok.type === 'IDENTIFIER') {
      advance();
      knownTypes.add(aliasTok.value);
      expectEndOfLine('"typedef"');
      return { kind: 'TypeAlias', alias: aliasTok.value, target: tInfo?.baseType ?? 'auto', line: kw.line, column: kw.column };
    }
    while (!isAtEnd() && peek().type !== 'SEMICOLON' && peek().type !== 'NEWLINE') advance();
    expectEndOfLine('"typedef"');
    return { kind: 'TypeAlias', alias: '_alias', target: 'auto', line: kw.line, column: kw.column };
  };

  const parseNamespace = (): Statement => {
    const kw = advance(); // 'namespace'
    const nameTok = peek();
    if (nameTok.type !== 'IDENTIFIER') {
      throw makeError(lines, 'Syntax', nameTok.line, nameTok.column, 'Expected a name after "namespace".', 'Example: namespace Math { int add(int a, int b) { return a + b; } }');
    }
    advance();
    skipNewlines();
    if (peek().type !== 'LBRACE') {
      throw makeError(lines, 'Syntax', peek().line, peek().column, `Expected "{" after namespace "${nameTok.value}".`, `Example: namespace ${nameTok.value} { ... }`);
    }
    const body = parseBraceBlock(`namespace "${nameTok.value}"`, kw);
    return { kind: 'Namespace', name: nameTok.value, body, line: kw.line, column: kw.column };
  };

  const parseTryCatch = (): Statement => {
    const kw = advance(); // 'try'
    skipNewlines();
    if (peek().type !== 'LBRACE') {
      throw makeError(lines, 'Syntax', peek().line, peek().column, 'Expected "{" after "try".', 'Example: try { ... } catch (const string& e) { ... }');
    }
    const tryBody = parseBraceBlock('"try"', kw);
    skipNewlines();
    if (peek().type !== 'KEYWORD' || peek().value !== 'catch') {
      throw makeError(lines, 'Syntax', peek().line, peek().column, 'Expected "catch" after "try" block.', 'Example: try { ... } catch (e) { cout << e << endl; }');
    }
    advance(); // 'catch'
    let catchVar: string | null = null;
    if (peek().type === 'LPAREN') {
      advance();
      if (peek().type === 'ELLIPSIS') {
        advance();
      } else {
        if (isTypeStartToken(peek()) || (peek().type === 'IDENTIFIER' && CPP_EXCEPTION_TYPES.has(peek().value))) {
          const saved = pos;
          const t = tryReadCppType();
          if (!t) {
            if (peek().type === 'IDENTIFIER' && CPP_EXCEPTION_TYPES.has(peek().value)) {
              advance();
              while (peek().type === 'BITWISE' && peek().value === '&' || peek().type === 'KEYWORD' && peek().value === 'const') advance();
            } else {
              pos = saved;
            }
          }
        }
        if (peek().type === 'IDENTIFIER') {
          catchVar = advance().value;
        }
      }
      if (peek().type !== 'RPAREN') {
        throw makeError(lines, 'Syntax', peek().line, peek().column, 'Expected ")" in catch clause.', 'Example: catch (const string& e)');
      }
      advance();
    }
    skipNewlines();
    if (peek().type !== 'LBRACE') {
      throw makeError(lines, 'Syntax', peek().line, peek().column, 'Expected "{" after "catch".', 'Example: catch (e) { say e }');
    }
    const catchBody = parseBraceBlock('"catch"', kw);
    return { kind: 'TryCatch', tryBody, catchVar, catchBody, line: kw.line, column: kw.column };
  };

  const parseThrow = (): Statement => {
    const kw = advance(); // 'throw'
    if (peek().type === 'SEMICOLON' || peek().type === 'NEWLINE' || peek().type === 'EOF' || peek().type === 'RBRACE') {
      expectEndOfLine('"throw"');
      return { kind: 'Throw', value: null, line: kw.line, column: kw.column };
    }
    const value = parseExpression();
    expectEndOfLine('"throw"');
    return { kind: 'Throw', value, line: kw.line, column: kw.column };
  };

  const parseAssert = (): Statement => {
    const kw = advance();
    if (peek().type === 'NEWLINE' || peek().type === 'EOF' || peek().type === 'SEMICOLON') {
      throw makeError(lines, 'Syntax', kw.line, kw.column, 'Nothing to check after "assert".', 'Example: assert score >= 10, "Score must be at least 10"');
    }
    const condition = parseExpression();
    let message: Expr | null = null;
    if (peek().type === 'COMMA') {
      advance();
      message = parseExpression();
    }
    expectEndOfLine('"assert"');
    return { kind: 'Assert', condition, message, line: kw.line, column: kw.column };
  };

  const parseSwap = (): Statement => {
    const kw = advance();
    const hasParens = peek().type === 'LPAREN';
    if (hasParens) advance();
    const leftTok = peek();
    if (leftTok.type !== 'IDENTIFIER') {
      throw makeError(lines, 'Syntax', leftTok.line, leftTok.column, 'Expected the first variable name after "swap".', 'Example: swap a, b  or  swap(a, b)');
    }
    advance();
    if (peek().type !== 'COMMA') {
      throw makeError(lines, 'Syntax', peek().line, peek().column, 'Expected "," between the two variable names in "swap".', `Example: swap ${leftTok.value}, otherVar`);
    }
    advance();
    const rightTok = peek();
    if (rightTok.type !== 'IDENTIFIER') {
      throw makeError(lines, 'Syntax', rightTok.line, rightTok.column, 'Expected the second variable name after "," in "swap".', `Example: swap ${leftTok.value}, otherVar`);
    }
    advance();
    if (hasParens) {
      if (peek().type !== 'RPAREN') {
        throw makeError(lines, 'Syntax', peek().line, peek().column, 'Expected ")" to close swap(...).', `Example: swap(${leftTok.value}, ${rightTok.value})`);
      }
      advance();
    }
    expectEndOfLine('"swap"');
    return { kind: 'Swap', left: leftTok.value, right: rightTok.value, line: kw.line, column: kw.column };
  };

  const parseStop = (): Statement => {
    const kw = advance();
    if (
      peek().type === 'NEWLINE' ||
      peek().type === 'EOF' ||
      peek().type === 'SEMICOLON' ||
      peek().type === 'RBRACE' ||
      (peek().type === 'KEYWORD' && (peek().value === 'end' || peek().value === 'else'))
    ) {
      expectEndOfLine(`"${kw.value}"`);
      return { kind: 'Stop', message: null, line: kw.line, column: kw.column };
    }
    const message = parseExpression();
    expectEndOfLine(`"${kw.value}"`);
    return { kind: 'Stop', message, line: kw.line, column: kw.column };
  };

  const parseReturn = (): Statement => {
    const kw = advance();
    if (
      peek().type === 'NEWLINE' ||
      peek().type === 'EOF' ||
      peek().type === 'SEMICOLON' ||
      peek().type === 'RBRACE' ||
      (peek().type === 'KEYWORD' && (peek().value === 'end' || peek().value === 'else'))
    ) {
      expectEndOfLine('"return"');
      return { kind: 'Return', value: null, line: kw.line, column: kw.column };
    }
    const value = parseExpression();
    expectEndOfLine('"return"');
    return { kind: 'Return', value, line: kw.line, column: kw.column };
  };

  const parseFunction = (): Statement => {
    const kw = advance();
    const nameTok = peek();
    if (nameTok.type !== 'IDENTIFIER') {
      throw makeError(lines, 'Syntax', nameTok.line, nameTok.column, `Expected a function name after "${kw.value}".`, `Example: ${kw.value} add(a, b) { return a + b }`);
    }
    advance();
    const params = parseParams(nameTok.value);
    if (peek().type === 'ARROW') {
      advance();
      tryReadCppType();
    }
    let body: Statement[];
    if (peek().type === 'COLON') {
      advance();
      body = parseIndentBlock(`function "${nameTok.value}"`, kw.indent, kw);
    } else if (peek().type === 'LBRACE') {
      body = parseBraceBlock(`function "${nameTok.value}"`, kw);
    } else {
      body = parseEndBlock(`function "${nameTok.value}"`, kw);
    }

    return { kind: 'Function', name: nameTok.value, params, body, line: kw.line, column: kw.column };
  };

  const parseStruct = (): Statement => {
    const kw = advance(); // 'struct' or 'class'
    const isClass = kw.value === 'class';
    const nameTok = peek();
    if (nameTok.type !== 'IDENTIFIER') {
      throw makeError(lines, 'Syntax', nameTok.line, nameTok.column, `Expected a name after "${kw.value}".`, `Example: ${kw.value} Point { x; y }`);
    }
    advance();
    knownTypes.add(nameTok.value);

    // Optional C++ inheritance: `class Dog : public Animal` or Python `class Dog:`
    let baseClass: string | undefined;
    let useColon = false;
    if (peek().type === 'COLON') {
      if (peek(1).type === 'NEWLINE' || peek(1).type === 'EOF') {
        advance();
        useColon = true;
      } else {
        advance();
        if (peek().type === 'KEYWORD' && (peek().value === 'public' || peek().value === 'private' || peek().value === 'protected')) {
          advance();
        }
        if (peek().type === 'IDENTIFIER') {
          baseClass = advance().value;
        }
        if (peek().type === 'COLON') {
          advance();
          useColon = true;
        }
      }
    }

    skipNewlines();
    const useBraces = !useColon && peek().type === 'LBRACE';
    if (useBraces) advance();

    const fields: StructFieldDef[] = [];
    const methods: FnDef[] = [];
    let currentAccess: 'public' | 'private' | 'protected' = 'public';
    skipSeparators();

    while (!isAtEnd()) {
      const tok = peek();
      if (useColon && tok.indent <= kw.indent) {
        return { kind: 'Struct', name: nameTok.value, isClass, baseClass, fields, methods, line: kw.line, column: kw.column };
      }
      if (useBraces && tok.type === 'RBRACE') {
        advance();
        if (peek().type === 'SEMICOLON') advance();
        return { kind: 'Struct', name: nameTok.value, isClass, baseClass, fields, methods, line: kw.line, column: kw.column };
      }
      if (!useBraces && !useColon && tok.type === 'KEYWORD' && tok.value === 'end') {
        advance();
        expectEndOfLine('"end"');
        return { kind: 'Struct', name: nameTok.value, isClass, baseClass, fields, methods, line: kw.line, column: kw.column };
      }

      // Access specifiers: public:, private:, protected:
      if (tok.type === 'KEYWORD' && (tok.value === 'public' || tok.value === 'private' || tok.value === 'protected') && peek(1).type === 'COLON') {
        currentAccess = tok.value;
        advance();
        advance();
        skipSeparators();
        continue;
      }

      // Destructor `~ClassName() { ... }`
      if (tok.type === 'BITWISE' && tok.value === '~' && peek(1).type === 'IDENTIFIER') {
        advance(); // '~'
        const dName = advance().value;
        parseParams(`~${dName}`);
        if (peek().type === 'LBRACE') parseBraceBlock(`destructor "~${dName}"`, tok);
        skipSeparators();
        continue;
      }

      // Method `fn name(...)` or `def name(...)`
      if (tok.type === 'KEYWORD' && (tok.value === 'fn' || tok.value === 'def')) {
        const fnStmt = parseFunction() as Extract<Statement, { kind: 'Function' }>;
        methods.push({
          name: fnStmt.name,
          params: fnStmt.params,
          body: fnStmt.body,
          isPrivate: currentAccess === 'private' || currentAccess === 'protected',
          line: fnStmt.line,
          column: fnStmt.column,
        });
        skipSeparators();
        continue;
      }

      if (tok.type === 'KEYWORD' && tok.value === 'pass') {
        advance();
        expectEndOfLine('"pass"');
        skipSeparators();
        continue;
      }

      // C++ constructor `ClassName(params) : x(x), y(y) { ... }`
      if (tok.type === 'IDENTIFIER' && tok.value === nameTok.value && peek(1).type === 'LPAREN') {
        advance(); // class name
        const params = parseParams(nameTok.value);
        const initializers: Array<{ field: string; args: Expr[] }> = [];
        if (peek().type === 'COLON') {
          advance();
          while (!isAtEnd() && peek().type !== 'LBRACE') {
            if (peek().type !== 'IDENTIFIER') break;
            const fieldName = advance().value;
            if (peek().type === 'LPAREN' || peek().type === 'LBRACE') {
              const isBrace = peek().type === 'LBRACE';
              const openTok = advance();
              const args: Expr[] = [];
              const closeType = isBrace ? 'RBRACE' : 'RPAREN';
              if (peek().type !== closeType) {
                while (!isAtEnd()) {
                  args.push(parseExpression());
                  if (peek().type === 'COMMA') {
                    advance();
                    continue;
                  }
                  break;
                }
              }
              if (peek().type !== closeType) {
                throw makeError(lines, 'Syntax', openTok.line, openTok.column, 'Unclosed member initializer.', 'Example: Point(int a) : x(a) {}');
              }
              advance();
              initializers.push({ field: fieldName, args });
            }
            if (peek().type === 'COMMA') {
              advance();
              continue;
            }
            break;
          }
        }
        skipNewlines();
        const body = peek().type === 'LBRACE' ? parseBraceBlock(`constructor "${nameTok.value}"`, tok) : [];
        methods.push({
          name: nameTok.value,
          params,
          body,
          isConstructor: true,
          initializers,
          isPrivate: false,
          line: tok.line,
          column: tok.column,
        });
        skipSeparators();
        continue;
      }

      // C++ typed method or field declaration inside struct/class
      const savedPos = pos;
      let isConstField = false;
      let isStaticMember = false;
      let fieldType: string | undefined;

      if (tok.type === 'KEYWORD' && tok.value === 'let') {
        advance();
      } else if (isTypeStartToken(tok)) {
        const tInfo = tryReadCppType();
        if (tInfo) {
          isConstField = tInfo.isConst;
          isStaticMember = tInfo.isStatic;
          fieldType = tInfo.fullType;
        } else {
          pos = savedPos;
        }
      }

      const memberTok = peek();
      if (memberTok.type !== 'IDENTIFIER') {
        throw makeError(lines, 'Syntax', memberTok.line, memberTok.column, `Expected a field name or method inside "${nameTok.value}".`, 'Example: struct Point { int x = 0; int y = 0; }');
      }

      // Check if it's a C++ typed method `int getX() const { ... }`
      if (peek(1).type === 'LPAREN' && fieldType) {
        advance();
        const params = parseParams(memberTok.value);
        while (peek().type === 'KEYWORD' && (peek().value === 'const' || peek().value === 'override' || peek().value === 'final' || peek().value === 'virtual')) {
          advance();
        }
        skipNewlines();
        if (peek().type === 'LBRACE') {
          const body = parseBraceBlock(`method "${memberTok.value}"`, memberTok);
          methods.push({
            name: memberTok.value,
            params,
            body,
            isPrivate: currentAccess === 'private' || currentAccess === 'protected',
            isStatic: isStaticMember,
            line: memberTok.line,
            column: memberTok.column,
          });
          skipSeparators();
          continue;
        }
        // Pure virtual `= 0;`
        if (peek().type === 'ASSIGN') {
          advance();
          parseExpression();
          skipSeparators();
          continue;
        }
      }

      // Field(s)
      let firstField = true;
      while (firstField || peek().type === 'COMMA') {
        if (!firstField) advance();
        firstField = false;
        const fTok = peek();
        if (fTok.type !== 'IDENTIFIER') break;
        advance();
        let defaultValue: Expr | null = null;
        let initArgs: Expr[] | null = null;
        if (peek().type === 'ASSIGN') {
          advance();
          defaultValue = parseExpression();
        } else if (peek().type === 'LBRACE') {
          defaultValue = parseBraceInit();
        } else if (peek().type === 'LPAREN') {
          const openTok = advance();
          initArgs = parseArgs(fTok.value, openTok);
        }
        fields.push({
          name: fTok.value,
          typeAnnotation: fieldType,
          defaultValue,
          initArgs,
          isPrivate: currentAccess === 'private' || currentAccess === 'protected',
          isStatic: isStaticMember,
          isConst: isConstField,
        });
      }
      skipSeparators();
    }

    throw makeError(lines, 'Syntax', kw.line, kw.column, `The ${kw.value} "${nameTok.value}" is missing its closing ${useBraces ? '"}"' : '"end"'}.`, `Close the definition with ${useBraces ? '}' : 'end'}.`);
  };

  const parseEnum = (): Statement => {
    const kw = advance(); // 'enum'
    if (peek().type === 'KEYWORD' && (peek().value === 'class' || peek().value === 'struct')) {
      advance(); // `enum class` / `enum struct`
    }
    const nameTok = peek();
    if (nameTok.type !== 'IDENTIFIER') {
      throw makeError(lines, 'Syntax', nameTok.line, nameTok.column, 'Expected a name after "enum".', 'Example: enum Color { RED, GREEN, BLUE }');
    }
    advance();
    knownTypes.add(nameTok.value);

    // Optional underlying type `: int`
    if (peek().type === 'COLON') {
      advance();
      tryReadCppType();
    }

    skipNewlines();
    if (peek().type !== 'LBRACE') {
      throw makeError(lines, 'Syntax', peek().line, peek().column, `Expected "{" after enum "${nameTok.value}".`, `Example: enum ${nameTok.value} { ONE, TWO }`);
    }
    advance();

    const members: Array<{ name: string; value: Expr | null }> = [];
    skipSeparators();
    while (!isAtEnd() && peek().type !== 'RBRACE') {
      const mTok = peek();
      if (mTok.type !== 'IDENTIFIER') {
        throw makeError(lines, 'Syntax', mTok.line, mTok.column, `Expected an enum member name inside "${nameTok.value}".`, 'Example: enum Direction { NORTH, SOUTH, EAST, WEST }');
      }
      advance();
      let value: Expr | null = null;
      if (peek().type === 'ASSIGN') {
        advance();
        value = parseExpression();
      }
      members.push({ name: mTok.value, value });
      if (peek().type === 'COMMA') advance();
      skipSeparators();
    }

    if (peek().type !== 'RBRACE') {
      throw makeError(lines, 'Syntax', kw.line, kw.column, `Enum "${nameTok.value}" is missing its closing "}".`, 'Add "}" at the end of the enum list.');
    }
    advance();
    if (peek().type === 'SEMICOLON') advance();
    return { kind: 'Enum', name: nameTok.value, members, line: kw.line, column: kw.column };
  };

  const parseRepeat = (): Statement => {
    const kw = advance();
    const headerIndent = kw.indent;

    if (peek().type === 'NEWLINE' || peek().type === 'EOF') {
      throw makeError(lines, 'Syntax', kw.line, kw.column, 'Incomplete "repeat" loop — missing count.', 'Example: repeat 5 times');
    }

    const count = parseExpression();
    const timesTok = peek();
    if (timesTok.type !== 'KEYWORD' || timesTok.value !== 'times') {
      throw makeError(lines, 'Syntax', timesTok.line, timesTok.column, 'Missing "times" keyword in your "repeat" loop.', 'Write the loop header like: repeat 3 times');
    }
    advance();

    if (peek().type === 'LBRACE') {
      return { kind: 'Repeat', count, body: parseBraceBlock('"repeat" loop', kw), line: kw.line, column: kw.column };
    }

    if (peek().type !== 'NEWLINE' && peek().type !== 'EOF') {
      const body: Statement[] = [];
      while (!isAtEnd() && !(peek().type === 'KEYWORD' && peek().value === 'end')) {
        if (peek().type === 'NEWLINE') {
          skipNewlines();
          break;
        }
        body.push(parseStatement());
        if (peek().type === 'SEMICOLON') advance();
      }
      if (peek().type === 'KEYWORD' && peek().value === 'end') {
        advance();
        expectEndOfLine('"end"');
      } else {
        throw makeError(lines, 'Syntax', kw.line, kw.column, `This "repeat" loop on line ${kw.line} is missing its closing "end".`, 'Add "end" or wrap the body in curly braces { ... }.');
      }
      return { kind: 'Repeat', count, body, line: kw.line, column: kw.column };
    }

    skipNewlines();
    const body: Statement[] = [];
    if (isAtEnd()) {
      throw makeError(lines, 'Syntax', kw.line, kw.column, `Empty "repeat" loop on line ${kw.line}.`, 'Add indented commands below it, or close it with "end".');
    }
    const firstBodyTok = peek();
    if (firstBodyTok.type === 'KEYWORD' && firstBodyTok.value === 'end') {
      advance();
      expectEndOfLine('"end"');
      return { kind: 'Repeat', count, body, line: kw.line, column: kw.column };
    }
    if (firstBodyTok.indent > headerIndent) {
      while (!isAtEnd()) {
        skipNewlines();
        if (isAtEnd()) break;
        const nextTok = peek();
        if (nextTok.indent <= headerIndent) {
          if (nextTok.type === 'KEYWORD' && nextTok.value === 'end' && nextTok.indent === headerIndent) {
            advance();
            expectEndOfLine('"end"');
          }
          break;
        }
        if (nextTok.type === 'KEYWORD' && nextTok.value === 'end') {
          throw makeError(lines, 'Syntax', nextTok.line, nextTok.column, 'Unexpected indented "end" inside "repeat" loop.', 'Line up "end" with the start of the "repeat" line, or remove it if using indentation.');
        }
        if (nextTok.type === 'KEYWORD' && nextTok.value === 'else') {
          throw makeError(lines, 'Syntax', nextTok.line, nextTok.column, 'Found "else" inside a "repeat" loop with no matching "if".', '"else" can only be used with an "if" statement.');
        }
        body.push(parseStatement());
      }
    } else {
      return { kind: 'Repeat', count, body: parseEndBlock('"repeat" loop', kw), line: kw.line, column: kw.column };
    }

    return { kind: 'Repeat', count, body, line: kw.line, column: kw.column };
  };

  const parseWhile = (): Statement => {
    const kw = advance();
    if (peek().type === 'NEWLINE' || peek().type === 'EOF') {
      throw makeError(lines, 'Syntax', kw.line, kw.column, 'Incomplete "while" loop — missing condition.', 'Example: while (count > 0) { count-- }');
    }
    const hadParen = peek().type === 'LPAREN';
    const condition = parseExpression();
    if (peek().type === 'KEYWORD' && peek().value === 'then') advance();

    let body: Statement[];
    if (peek().type === 'COLON') {
      advance();
      body = parseIndentBlock('"while" loop', kw.indent, kw);
    } else {
      skipNewlines();
      if (peek().type === 'LBRACE') {
        body = parseBraceBlock('"while" loop', kw);
      } else if (hadParen && peek().type !== 'KEYWORD') {
        body = [parseStatement()];
      } else if (hadParen && peek().type === 'KEYWORD' && peek().value !== 'end') {
        body = [parseStatement()];
      } else {
        body = parseEndBlock('"while" loop', kw);
      }
    }
    return { kind: 'While', condition, body, line: kw.line, column: kw.column };
  };

  const parseDoWhile = (): Statement => {
    const kw = advance();
    skipNewlines();
    if (peek().type !== 'LBRACE') {
      throw makeError(lines, 'Syntax', peek().line, peek().column, 'Expected "{" after "do".', 'Example: do { count++ } while (count < 3);');
    }
    const body = parseBraceBlock('"do" loop', kw);
    skipNewlines();
    if (peek().type !== 'KEYWORD' || peek().value !== 'while') {
      throw makeError(lines, 'Syntax', peek().line, peek().column, 'Expected "while" after the closing "}" of a "do" loop.', 'Example: do { count++ } while (count < 3);');
    }
    advance();
    const condition = parseExpression();
    expectEndOfLine('"do ... while"');
    return { kind: 'DoWhile', body, condition, line: kw.line, column: kw.column };
  };

  const parseForClauseStmt = (): Statement | null => {
    const tok = peek();
    if (tok.type === 'SEMICOLON' || tok.type === 'RPAREN') return null;
    if (tok.type === 'INC_DEC' && peek(1).type === 'IDENTIFIER') {
      const opTok = advance();
      const id = advance();
      return { kind: 'Update', name: id.value, op: opTok.value as '++' | '--', line: opTok.line, column: opTok.column };
    }
    if (tok.type === 'KEYWORD' && tok.value === 'let') return parseLet(false, true);
    if (isTypeStartToken(tok)) {
      const saved = pos;
      const decl = parseTypedDeclarationOrFunction(true);
      if (decl) return decl;
      pos = saved;
    }
    if (tok.type === 'IDENTIFIER') {
      const next = peek(1);
      if (next.type === 'INC_DEC') {
        const id = advance();
        const opTok = advance();
        return { kind: 'Update', name: id.value, op: opTok.value as '++' | '--', line: id.line, column: id.column };
      }
      if (next.type === 'ASSIGN' || next.type === 'COMPOUND_ASSIGN') {
        const id = advance();
        const opTok = advance();
        const value = parseExpression();
        return { kind: 'Assign', name: id.value, op: opTok.value as CompoundAssignOp, value, line: id.line, column: id.column };
      }
    }
    throw makeError(lines, 'Syntax', tok.line, tok.column, `Invalid statement inside "for" header near "${tok.value}".`, 'Example: for (int i = 0; i < 5; i++) or for (auto x : vec)');
  };

  const parseFor = (): Statement => {
    const kw = advance();
    const hasParen = peek().type === 'LPAREN';
    if (hasParen) advance();

    // Try range-based / Python-style for:
    // `for x in arr`, `for (x in arr)`, `for (int x in range(1, 5))`, `for k, v in map`, `for (let x : arr)`, `for (const auto& [k, v] : map)`
    const isInOrColon = (t: Token) => t.type === 'COLON' || (t.type === 'KEYWORD' && t.value === 'in');
    const savedPos = pos;
    let rangeMatch: { itemName: string; destructured?: string[] } | null = null;
    if (peek().type === 'KEYWORD' && peek().value === 'let' && peek(1).type === 'IDENTIFIER' && isInOrColon(peek(2))) {
      advance();
      rangeMatch = { itemName: advance().value };
      advance(); // ':' or 'in'
    } else if (peek().type === 'IDENTIFIER' && peek(1).type === 'COMMA' && peek(2).type === 'IDENTIFIER' && peek(3).type === 'KEYWORD' && peek(3).value === 'in') {
      const first = advance().value;
      advance(); // ','
      const second = advance().value;
      advance(); // 'in'
      rangeMatch = { itemName: first, destructured: [first, second] };
    } else if (peek().type === 'IDENTIFIER' && isInOrColon(peek(1))) {
      rangeMatch = { itemName: advance().value };
      advance(); // ':' or 'in'
    } else if (isTypeStartToken(peek())) {
      const t = tryReadCppType();
      if (t) {
        if (peek().type === 'LBRACKET') {
          // Structured binding: `for (const auto& [k, v] : myMap)` or `for (auto [k, v] in myMap)`
          advance();
          const names: string[] = [];
          while (!isAtEnd() && peek().type !== 'RBRACKET') {
            if (peek().type === 'IDENTIFIER') names.push(advance().value);
            if (peek().type === 'COMMA') advance();
            else break;
          }
          if (peek().type === 'RBRACKET') advance();
          if (isInOrColon(peek())) {
            advance();
            rangeMatch = { itemName: names[0] ?? '_item', destructured: names };
          }
        } else if (peek().type === 'IDENTIFIER' && isInOrColon(peek(1))) {
          rangeMatch = { itemName: advance().value };
          advance(); // ':' or 'in'
        }
      }
    }

    if (rangeMatch) {
      const iterable = parseExpression();
      if (hasParen) {
        if (peek().type !== 'RPAREN') {
          throw makeError(lines, 'Syntax', peek().line, peek().column, 'Missing closing ")" in "for" loop.', 'Example: for (int i in range(1, 5)) { print(i); }');
        }
        advance();
      }
      let body: Statement[];
      if (peek().type === 'COLON') {
        advance();
        body = parseIndentBlock('"for" loop', kw.indent, kw);
      } else {
        skipNewlines();
        body =
          peek().type === 'LBRACE'
            ? parseBraceBlock('"for" loop', kw)
            : hasParen
              ? [parseStatement()]
              : parseEndBlock('"for" loop', kw);
      }
      return {
        kind: 'ForRange',
        itemName: rangeMatch.itemName,
        destructured: rangeMatch.destructured,
        iterable,
        body,
        line: kw.line,
        column: kw.column,
      };
    }

    pos = savedPos;
    const init = parseForClauseStmt();
    if (peek().type !== 'SEMICOLON') {
      throw makeError(lines, 'Syntax', peek().line, peek().column, 'Expected ";" after the first part of the "for" loop.', 'Example: for (int i = 0; i < 5; i++) or for i in range(5):');
    }
    advance();

    const condition = peek().type === 'SEMICOLON' ? null : parseExpression();
    if (peek().type !== 'SEMICOLON') {
      throw makeError(lines, 'Syntax', peek().line, peek().column, 'Expected ";" after the condition in the "for" loop.', 'Example: for (int i = 0; i < 5; i++)');
    }
    advance();

    const update = parseForClauseStmt();
    if (hasParen) {
      if (peek().type !== 'RPAREN') {
        throw makeError(lines, 'Syntax', peek().line, peek().column, 'Missing closing ")" in "for" loop header.', 'Example: for (int i = 0; i < 5; i++)');
      }
      advance();
    }

    let body: Statement[];
    if (peek().type === 'COLON') {
      advance();
      body = parseIndentBlock('"for" loop', kw.indent, kw);
    } else {
      skipNewlines();
      body =
        peek().type === 'LBRACE'
          ? parseBraceBlock('"for" loop', kw)
          : hasParen
            ? [parseStatement()]
            : parseEndBlock('"for" loop', kw);
    }
    return { kind: 'For', init, condition, update, body, line: kw.line, column: kw.column };
  };

  const parseSwitch = (): Statement => {
    const kw = advance();
    const discriminant = parseExpression();
    skipNewlines();
    if (peek().type !== 'LBRACE') {
      throw makeError(lines, 'Syntax', peek().line, peek().column, 'Expected "{" after switch expression.', 'Example: switch (x) { case 1: say "One"; break; default: say "Other" }');
    }
    advance();

    const cases: SwitchCase[] = [];
    skipSeparators();
    while (!isAtEnd() && peek().type !== 'RBRACE') {
      const tok = peek();
      let match: Expr | null = null;
      if (tok.type === 'KEYWORD' && tok.value === 'case') {
        advance();
        match = parseExpression();
        if (peek().type !== 'COLON') {
          throw makeError(lines, 'Syntax', peek().line, peek().column, 'Expected ":" after "case" value.', 'Example: case 1:');
        }
        advance();
      } else if (tok.type === 'KEYWORD' && tok.value === 'default') {
        advance();
        if (peek().type !== 'COLON') {
          throw makeError(lines, 'Syntax', peek().line, peek().column, 'Expected ":" after "default".', 'Example: default:');
        }
        advance();
      } else {
        throw makeError(lines, 'Syntax', tok.line, tok.column, `Expected "case" or "default" inside switch block, found "${tok.value}".`, 'Start each branch with case <value>: or default:');
      }

      const body: Statement[] = [];
      skipSeparators();
      while (
        !isAtEnd() &&
        peek().type !== 'RBRACE' &&
        !(peek().type === 'KEYWORD' && (peek().value === 'case' || peek().value === 'default'))
      ) {
        body.push(parseStatement());
        skipSeparators();
      }
      cases.push({ match, body, line: tok.line, column: tok.column });
    }

    if (peek().type !== 'RBRACE') {
      throw makeError(lines, 'Syntax', kw.line, kw.column, 'This "switch" block is missing its closing "}".', 'Add "}" at the end of the switch statement.');
    }
    advance();
    if (peek().type === 'SEMICOLON') advance();
    return { kind: 'Switch', discriminant, cases, line: kw.line, column: kw.column };
  };

  const parseIf = (): Statement => {
    const kw = advance();
    if (peek().type === 'NEWLINE' || peek().type === 'EOF') {
      throw makeError(lines, 'Syntax', kw.line, kw.column, `Incomplete "${kw.value}" statement — missing condition.`, `Example: if (score > 10) { print("Win") } or if score > 10:`);
    }

    const hadParen = peek().type === 'LPAREN';
    const condition = parseExpression();
    const thenTok = peek();

    if (thenTok.type === 'ASSIGN') {
      throw makeError(lines, 'Syntax', thenTok.line, thenTok.column, 'Use "==" to compare two values in an "if" condition.', 'Single "=" is only for assignments. Example: if score == 10:');
    }

    const parseElseOrElif = (): Statement[] | null => {
      skipNewlines();
      if (peek().type === 'KEYWORD' && peek().value === 'elif') {
        return [parseIf()];
      }
      if (peek().type === 'KEYWORD' && peek().value === 'else') {
        const elseTok = advance();
        if (peek().type === 'COLON') {
          advance();
          return parseIndentBlock('"else"', kw.indent, elseTok);
        }
        skipNewlines();
        if (peek().type === 'KEYWORD' && peek().value === 'if') {
          return [parseIf()];
        }
        if (peek().type === 'LBRACE') {
          return parseBraceBlock('"else"', kw);
        }
        return [parseStatement()];
      }
      return null;
    };

    if (thenTok.type === 'COLON') {
      advance();
      const consequent = parseIndentBlock(`"${kw.value}"`, kw.indent, kw);
      const alternate = parseElseOrElif();
      return { kind: 'If', condition, consequent, alternate, line: kw.line, column: kw.column };
    }

    if (
      thenTok.type === 'LBRACE' ||
      (thenTok.type === 'KEYWORD' && thenTok.value === 'then' && peek(1).type === 'LBRACE')
    ) {
      if (thenTok.type === 'KEYWORD') advance();
      const consequent = parseBraceBlock(`"${kw.value}"`, kw);
      const alternate = parseElseOrElif();
      return { kind: 'If', condition, consequent, alternate, line: kw.line, column: kw.column };
    }

    // C++ unbraced single-statement `if (cond) stmt;`
    if (hadParen && (thenTok.type !== 'KEYWORD' || thenTok.value !== 'then')) {
      const consequent = [parseStatement()];
      const alternate = parseElseOrElif();
      return { kind: 'If', condition, consequent, alternate, line: kw.line, column: kw.column };
    }

    if (thenTok.type !== 'KEYWORD' || thenTok.value !== 'then') {
      throw makeError(lines, 'Syntax', thenTok.line, thenTok.column, 'Missing ":" or "{" (or "then") after your condition.', 'Write: if score > 10: ...   or   if (score > 10) { ... }');
    }
    advance();

    const consequent: Statement[] = [];
    let alternate: Statement[] | null = null;
    let inElse = false;
    skipSeparators();

    while (true) {
      if (isAtEnd()) {
        throw makeError(lines, 'Syntax', kw.line, kw.column, `The "if" statement starting on line ${kw.line} is missing its closing "end".`, 'Add "end" on a new line after the "if" (or "else") commands.');
      }
      const nextTok = peek();
      if (nextTok.type === 'KEYWORD' && nextTok.value === 'end') {
        advance();
        expectEndOfLine('"end"');
        break;
      }
      if (!inElse && nextTok.type === 'KEYWORD' && nextTok.value === 'elif') {
        alternate = [parseIf()];
        break;
      }
      if (nextTok.type === 'KEYWORD' && nextTok.value === 'else') {
        if (inElse) {
          throw makeError(lines, 'Syntax', nextTok.line, nextTok.column, 'This "if" statement already has an "else" block.', 'Remove the duplicate "else" or use "else if" / "elif".');
        }
        advance();
        if (peek().type === 'KEYWORD' && peek().value === 'if') {
          alternate = [parseIf()];
          break;
        }
        inElse = true;
        alternate = [];
        skipSeparators();
        continue;
      }
      const stmt = parseStatement();
      if (inElse && alternate) alternate.push(stmt);
      else consequent.push(stmt);
      skipSeparators();
    }

    return { kind: 'If', condition, consequent, alternate, line: kw.line, column: kw.column };
  };

  // Expressions (C++ precedence: ternary -> || -> && -> | -> ^ -> & -> == != -> < <= > >= -> << >> -> + - -> * / % -> unary -> postfix -> primary)
  const parseExpression = (): Expr => parseTernary();

  const parseTernary = (): Expr => {
    const cond = parseOr();
    if (peek().type === 'QUESTION') {
      const qTok = advance();
      const consequent = parseTernary();
      if (peek().type !== 'COLON') {
        throw makeError(lines, 'Syntax', qTok.line, qTok.column, 'Ternary "? :" expression is missing its ":".', 'Example: score >= 50 ? "Pass" : "Fail"');
      }
      advance();
      const alternate = parseTernary();
      return { kind: 'Ternary', condition: cond, consequent, alternate, line: qTok.line, column: qTok.column };
    }
    return cond;
  };

  const parseOr = (): Expr => {
    let left = parseAnd();
    while (peek().type === 'LOGICAL' && peek().value === '||') {
      const opTok = advance();
      const right = parseAnd();
      left = { kind: 'Binary', op: '||', left, right, line: opTok.line, column: opTok.column };
    }
    return left;
  };

  const parseAnd = (): Expr => {
    let left = parseBitOr();
    while (peek().type === 'LOGICAL' && peek().value === '&&') {
      const opTok = advance();
      const right = parseBitOr();
      left = { kind: 'Binary', op: '&&', left, right, line: opTok.line, column: opTok.column };
    }
    return left;
  };

  const parseBitOr = (): Expr => {
    let left = parseBitXor();
    while (peek().type === 'BITWISE' && peek().value === '|') {
      const opTok = advance();
      const right = parseBitXor();
      left = { kind: 'Binary', op: '|', left, right, line: opTok.line, column: opTok.column };
    }
    return left;
  };

  const parseBitXor = (): Expr => {
    let left = parseBitAnd();
    while (peek().type === 'BITWISE' && peek().value === '^') {
      const opTok = advance();
      const right = parseBitAnd();
      left = { kind: 'Binary', op: '^', left, right, line: opTok.line, column: opTok.column };
    }
    return left;
  };

  const parseBitAnd = (): Expr => {
    let left = parseComparison();
    while (peek().type === 'BITWISE' && peek().value === '&') {
      const opTok = advance();
      const right = parseComparison();
      left = { kind: 'Binary', op: '&', left, right, line: opTok.line, column: opTok.column };
    }
    return left;
  };

  const parseComparison = (): Expr => {
    let left = parseShift();
    while (true) {
      const tok = peek();
      if (tok.type === 'ASSIGN') {
        throw makeError(lines, 'Syntax', tok.line, tok.column, 'Use "==" to compare values instead of a single "=".', 'Single "=" is for assignments. Example: if score == 10:');
      }
      if (tok.type === 'KEYWORD' && tok.value === 'in') {
        advance();
        const right = parseShift();
        left = { kind: 'Binary', op: 'in', left, right, line: tok.line, column: tok.column };
        continue;
      }
      if (tok.type === 'LOGICAL' && tok.value === '!' && peek(1).type === 'KEYWORD' && peek(1).value === 'in') {
        advance();
        advance();
        const right = parseShift();
        left = {
          kind: 'Unary',
          op: '!',
          operand: { kind: 'Binary', op: 'in', left, right, line: tok.line, column: tok.column },
          line: tok.line,
          column: tok.column,
        };
        continue;
      }
      if (tok.type !== 'COMPARE') break;
      const op = advance().value as '==' | '!=' | '>' | '<' | '>=' | '<=';
      if (peek().type === 'NEWLINE' || peek().type === 'EOF' || peek().value === 'then') {
        throw makeError(lines, 'Syntax', tok.line, tok.column, `Missing value after "${op}".`, `Add a number, string, or variable on the right side of "${op}".`);
      }
      const right = parseShift();
      left = { kind: 'Binary', op, left, right, line: tok.line, column: tok.column };
    }
    return left;
  };

  const parseShift = (): Expr => {
    let left = parseAdditive();
    while (true) {
      const tok = peek();
      if (!insideCout && tok.type === 'STREAM_OUT') {
        advance();
        const right = parseAdditive();
        left = { kind: 'Binary', op: '<<', left, right, line: tok.line, column: tok.column };
      } else if (!insideCin && tok.type === 'STREAM_IN') {
        advance();
        const right = parseAdditive();
        left = { kind: 'Binary', op: '>>', left, right, line: tok.line, column: tok.column };
      } else {
        break;
      }
    }
    return left;
  };

  const parseAdditive = (): Expr => {
    let left = parseMultiplicative();
    while (peek().type === 'OPERATOR' && (peek().value === '+' || peek().value === '-')) {
      const opTok = advance();
      if (peek().type === 'NEWLINE' || peek().type === 'EOF' || peek().value === 'then' || peek().value === 'times') {
        throw makeError(lines, 'Syntax', opTok.line, opTok.column, `Missing value after "${opTok.value}".`, `Provide a value on the right side of "${opTok.value}", like 1 + 2.`);
      }
      const right = parseMultiplicative();
      left = { kind: 'Binary', op: opTok.value as '+' | '-', left, right, line: opTok.line, column: opTok.column };
    }
    return left;
  };

  const parseMultiplicative = (): Expr => {
    let left = parseUnary();
    while (peek().type === 'OPERATOR' && (peek().value === '*' || peek().value === '/' || peek().value === '%')) {
      const opTok = advance();
      if (peek().type === 'NEWLINE' || peek().type === 'EOF' || peek().value === 'then' || peek().value === 'times') {
        throw makeError(lines, 'Syntax', opTok.line, opTok.column, `Missing value after "${opTok.value}".`, `Provide a number on the right side of "${opTok.value}", like 4 * 2.`);
      }
      const right = parseUnary();
      left = { kind: 'Binary', op: opTok.value as '*' | '/' | '%', left, right, line: opTok.line, column: opTok.column };
    }
    return left;
  };

  const parseUnary = (): Expr => {
    const tok = peek();
    if (tok.type === 'OPERATOR' && (tok.value === '-' || tok.value === '+')) {
      const opTok = advance();
      return { kind: 'Unary', op: opTok.value as '+' | '-', operand: parseUnary(), line: opTok.line, column: opTok.column };
    }
    if (tok.type === 'LOGICAL' && tok.value === '!') {
      const opTok = advance();
      return { kind: 'Unary', op: '!', operand: parseUnary(), line: opTok.line, column: opTok.column };
    }
    if (tok.type === 'BITWISE' && tok.value === '~') {
      const opTok = advance();
      return { kind: 'Unary', op: '~', operand: parseUnary(), line: opTok.line, column: opTok.column };
    }
    // Prefix ++x / --x inside expression
    if (tok.type === 'INC_DEC') {
      const opTok = advance();
      const target = parsePostfix();
      return { kind: 'UpdateExpr', target, op: opTok.value as '++' | '--', prefix: true, line: opTok.line, column: opTok.column };
    }
    // Dereference `*ptr` / address-of `&x` (treated gracefully as operand)
    if (tok.type === 'OPERATOR' && tok.value === '*') {
      advance();
      return parseUnary();
    }
    if (tok.type === 'BITWISE' && tok.value === '&') {
      advance();
      return parseUnary();
    }
    // C-style cast: `(int)3.7`, `(double)x`, `(string)42`
    if (
      tok.type === 'LPAREN' &&
      peek(1).type === 'KEYWORD' &&
      STRICT_TYPE_ANNOTATIONS.has(peek(1).value) &&
      peek(2).type === 'RPAREN'
    ) {
      advance(); // '('
      const typeName = advance().value;
      advance(); // ')'
      return { kind: 'Cast', targetType: typeName, operand: parseUnary(), line: tok.line, column: tok.column };
    }
    return parsePostfix();
  };

  const parseArgs = (ownerName: string, openTok: Token): Expr[] => {
    const args: Expr[] = [];
    const prevCout = insideCout;
    const prevCin = insideCin;
    insideCout = false;
    insideCin = false;
    try {
      skipNewlines();
      if (peek().type !== 'RPAREN') {
        while (!isAtEnd()) {
          skipNewlines();
          args.push(parseExpression());
          skipNewlines();
          if (peek().type === 'COMMA') {
            advance();
            continue;
          }
          break;
        }
      }
      if (peek().type !== 'RPAREN') {
        throw makeError(lines, 'Syntax', openTok.line, openTok.column, `Missing closing ")" in call to "${ownerName}".`, `Separate arguments with commas: ${ownerName}(a, b)`);
      }
      advance();
    } finally {
      insideCout = prevCout;
      insideCin = prevCin;
    }
    return args;
  };

  const parseBraceInit = (): Expr => {
    const open = advance(); // '{'
    const elements: Expr[] = [];
    skipNewlines();
    if (peek().type !== 'RBRACE') {
      while (!isAtEnd()) {
        skipNewlines();
        elements.push(parseExpression());
        skipNewlines();
        if (peek().type === 'COMMA') {
          advance();
          skipNewlines();
          if (peek().type === 'RBRACE') break;
          continue;
        }
        break;
      }
    }
    if (peek().type !== 'RBRACE') {
      throw makeError(lines, 'Syntax', open.line, open.column, 'Missing closing "}" in initializer list.', 'Example: vector<int> v = {1, 2, 3};');
    }
    advance();
    return { kind: 'BraceList', elements, line: open.line, column: open.column };
  };

  const parsePostfix = (): Expr => {
    let expr = parsePrimary();
    while (true) {
      if (peek().type === 'LBRACKET') {
        const br = advance();
        const prevCout = insideCout;
        const prevCin = insideCin;
        insideCout = false;
        insideCin = false;
        let index: Expr;
        try {
          index = parseExpression();
        } finally {
          insideCout = prevCout;
          insideCin = prevCin;
        }
        if (peek().type !== 'RBRACKET') {
          throw makeError(lines, 'Syntax', br.line, br.column, 'This "[" is missing its closing "]".', 'Example: nums[0]');
        }
        advance();
        expr = { kind: 'Index', target: expr, index, line: br.line, column: br.column };
        continue;
      }
      if (peek().type === 'DOT' || peek().type === 'ARROW') {
        const sep = advance();
        const propTok = peek();
        if (propTok.type !== 'IDENTIFIER' && propTok.type !== 'KEYWORD') {
          throw makeError(lines, 'Syntax', sep.line, sep.column, `Expected a field or method name after "${sep.value}".`, 'Example: point.x or this->move()');
        }
        advance();
        if (peek().type === 'LPAREN') {
          const openTok = advance();
          const args = parseArgs(propTok.value, openTok);
          expr = { kind: 'MethodCall', target: expr, method: propTok.value, args, line: propTok.line, column: propTok.column };
        } else {
          expr = { kind: 'Member', target: expr, property: propTok.value, line: propTok.line, column: propTok.column };
        }
        continue;
      }
      // Postfix x++ / x-- inside expressions
      if (
        peek().type === 'INC_DEC' &&
        (expr.kind === 'Variable' || expr.kind === 'Member' || expr.kind === 'Index')
      ) {
        const opTok = advance();
        expr = { kind: 'UpdateExpr', target: expr, op: opTok.value as '++' | '--', prefix: false, line: opTok.line, column: opTok.column };
        continue;
      }
      break;
    }
    return expr;
  };

  const looksLikeLambda = (): boolean => {
    if (peek().type !== 'LBRACKET') return false;
    let scan = pos + 1;
    let bracketDepth = 1;
    while (scan < tokens.length && bracketDepth > 0) {
      if (tokens[scan].type === 'LBRACKET') bracketDepth += 1;
      else if (tokens[scan].type === 'RBRACKET') bracketDepth -= 1;
      scan += 1;
    }
    if (bracketDepth !== 0) return false;
    if (tokens[scan]?.type === 'LBRACE') return true;
    if (tokens[scan]?.type !== 'LPAREN') return false;
    let parenDepth = 1;
    scan += 1;
    while (scan < tokens.length && parenDepth > 0) {
      if (tokens[scan].type === 'LPAREN') parenDepth += 1;
      else if (tokens[scan].type === 'RPAREN') parenDepth -= 1;
      scan += 1;
    }
    if (parenDepth !== 0) return false;
    const after = tokens[scan];
    return Boolean(
      after &&
        (after.type === 'LBRACE' ||
          after.type === 'ARROW' ||
          (after.type === 'KEYWORD' && (after.value === 'mutable' || after.value === 'const'))),
    );
  };

  const parsePrimary = (): Expr => {
    const tok = peek();

    if (tok.type === 'NUMBER') {
      advance();
      return { kind: 'NumberLiteral', value: Number(tok.value), line: tok.line, column: tok.column };
    }
    if (tok.type === 'STRING') {
      advance();
      return { kind: 'StringLiteral', value: tok.value, line: tok.line, column: tok.column };
    }
    if (tok.type === 'KEYWORD' && (tok.value === 'true' || tok.value === 'false')) {
      advance();
      return { kind: 'BoolLiteral', value: tok.value === 'true', line: tok.line, column: tok.column };
    }
    if (tok.type === 'KEYWORD' && (tok.value === 'nullptr' || tok.value === 'NULL')) {
      advance();
      return { kind: 'NullLiteral', line: tok.line, column: tok.column };
    }
    if (tok.type === 'KEYWORD' && tok.value === 'this') {
      advance();
      return { kind: 'This', line: tok.line, column: tok.column };
    }
    if (tok.type === 'KEYWORD' && (tok.value === 'cin' || tok.value === 'cout' || tok.value === 'cerr' || tok.value === 'clog')) {
      advance();
      return { kind: 'Variable', name: tok.value, line: tok.line, column: tok.column };
    }

    // `new ClassName(args)`
    if (tok.type === 'KEYWORD' && tok.value === 'new') {
      advance();
      const clsTok = peek();
      if (clsTok.type !== 'IDENTIFIER') {
        throw makeError(lines, 'Syntax', clsTok.line, clsTok.column, 'Expected a class or struct name after "new".', 'Example: auto p = new Point(3, 4);');
      }
      advance();
      let args: Expr[] = [];
      if (peek().type === 'LPAREN') {
        const open = advance();
        args = parseArgs(clsTok.value, open);
      }
      return { kind: 'NewExpr', className: clsTok.value, args, line: tok.line, column: tok.column };
    }

    // `sizeof(x)` or `sizeof(int)`
    if (tok.type === 'KEYWORD' && tok.value === 'sizeof') {
      advance();
      if (peek().type === 'LPAREN') {
        advance();
        const inner = peek();
        if (inner.type === 'KEYWORD' && CPP_BASE_TYPES.has(inner.value)) {
          const typeName = advance().value;
          if (peek().type === 'RPAREN') advance();
          return { kind: 'Sizeof', typeName, line: tok.line, column: tok.column };
        }
        const operand = parseExpression();
        if (peek().type === 'RPAREN') advance();
        return { kind: 'Sizeof', operand, line: tok.line, column: tok.column };
      }
      return { kind: 'Sizeof', operand: parseUnary(), line: tok.line, column: tok.column };
    }

    // C++ casts: `static_cast<int>(expr)` etc.
    if (
      tok.type === 'KEYWORD' &&
      (tok.value === 'static_cast' ||
        tok.value === 'dynamic_cast' ||
        tok.value === 'const_cast' ||
        tok.value === 'reinterpret_cast')
    ) {
      advance();
      let targetType = 'auto';
      if (peek().type === 'COMPARE' && peek().value === '<') {
        advance();
        const t = tryReadCppType();
        targetType = t ? t.baseType : 'auto';
        if (peek().type === 'COMPARE' && peek().value === '>') advance();
      }
      if (peek().type !== 'LPAREN') {
        throw makeError(lines, 'Syntax', peek().line, peek().column, `Expected "(" after ${tok.value}<${targetType}>.`, `Example: ${tok.value}<int>(3.7)`);
      }
      const open = advance();
      const args = parseArgs(tok.value, open);
      return { kind: 'Cast', targetType, operand: args[0] ?? { kind: 'NumberLiteral', value: 0, line: tok.line, column: tok.column }, line: tok.line, column: tok.column };
    }

    // C++ `swap(a, b)` inside expression position
    if (tok.type === 'KEYWORD' && tok.value === 'swap' && peek(1).type === 'LPAREN') {
      advance();
      const open = advance();
      const args = parseArgs('swap', open);
      return { kind: 'Call', callee: 'swap', args, line: tok.line, column: tok.column };
    }

    // Brace initializer list `{1, 2, 3}`
    if (tok.type === 'LBRACE') {
      return parseBraceInit();
    }

    // Lambda `[capture](params) { body }` vs Array literal `[1, 2, 3]`
    if (tok.type === 'LBRACKET') {
      if (looksLikeLambda()) {
        advance(); // '['
        while (!isAtEnd() && peek().type !== 'RBRACKET') advance();
        if (peek().type === 'RBRACKET') advance();
        const params = peek().type === 'LPAREN' ? parseParams('lambda') : [];
        if (peek().type === 'KEYWORD' && peek().value === 'mutable') advance();
        if (peek().type === 'ARROW') {
          advance();
          tryReadCppType();
        }
        skipNewlines();
        const body = parseBraceBlock('lambda', tok);
        return { kind: 'Lambda', params, body, line: tok.line, column: tok.column };
      }

      advance(); // '['
      const elements: Expr[] = [];
      skipNewlines();
      if (peek().type !== 'RBRACKET') {
        while (!isAtEnd()) {
          skipNewlines();
          elements.push(parseExpression());
          skipNewlines();
          if (peek().type === 'COMMA') {
            advance();
            skipNewlines();
            if (peek().type === 'RBRACKET') break;
            continue;
          }
          break;
        }
      }
      if (peek().type !== 'RBRACKET') {
        throw makeError(lines, 'Syntax', tok.line, tok.column, 'This array "[" is missing its closing "]".', 'Example: let nums = [1, 2, 3]');
      }
      advance();
      return { kind: 'ArrayLiteral', elements, line: tok.line, column: tok.column };
    }

    // C++ type constructors like `string("hi")`, `int(3.7)`, `double(5)`, `bool(1)`
    if (tok.type === 'KEYWORD' && STRICT_TYPE_ANNOTATIONS.has(tok.value) && peek(1).type === 'LPAREN') {
      advance();
      const open = advance();
      const args = parseArgs(tok.value, open);
      return {
        kind: 'Cast',
        targetType: tok.value,
        operand: args[0] ?? { kind: 'NumberLiteral', value: 0, line: tok.line, column: tok.column },
        line: tok.line,
        column: tok.column,
      };
    }

    if (tok.type === 'IDENTIFIER') {
      advance();
      // Scope resolution: `std::to_string(42)`, `Math::add(1, 2)`, `Color::RED`, `std::string::npos`
      if (peek().type === 'DOUBLE_COLON') {
        let ns = tok.value;
        advance(); // '::'
        let nextTok = peek();
        // Handle `std::string::npos`
        if (ns === 'std' && (nextTok.value === 'string' || nextTok.value === 'ios') && peek(1).type === 'DOUBLE_COLON') {
          ns = nextTok.value;
          advance();
          advance();
          nextTok = peek();
        }
        if (nextTok.type !== 'IDENTIFIER' && nextTok.type !== 'KEYWORD') {
          throw makeError(lines, 'Syntax', nextTok.line, nextTok.column, `Expected a name after "${ns}::".`, `Example: ${ns}::value`);
        }
        advance();
        if (peek().type === 'LPAREN') {
          const open = advance();
          const args = parseArgs(`${ns}::${nextTok.value}`, open);
          return { kind: 'Call', callee: nextTok.value, namespace: ns, args, line: tok.line, column: tok.column };
        }
        return { kind: 'ScopedName', namespace: ns, name: nextTok.value, line: tok.line, column: tok.column };
      }

      if (peek().type === 'LPAREN') {
        const openTok = advance();
        const args = parseArgs(tok.value, openTok);
        return { kind: 'Call', callee: tok.value, args, line: tok.line, column: tok.column };
      }
      return { kind: 'Variable', name: tok.value, line: tok.line, column: tok.column };
    }

    if (tok.type === 'LPAREN') {
      advance();
      const prevCout = insideCout;
      const prevCin = insideCin;
      insideCout = false;
      insideCin = false;
      try {
        if (peek().type === 'RPAREN') {
          throw makeError(lines, 'Syntax', tok.line, tok.column, 'Empty parentheses "()" are not valid.', 'Put an expression inside the parentheses, like (2 + 3) * 4.');
        }
        const inner = parseExpression();
        if (peek().type !== 'RPAREN') {
          throw makeError(lines, 'Syntax', tok.line, tok.column, 'This "(" is missing its closing ")".', 'Add a matching ")" to finish the grouped expression.');
        }
        advance();
        return inner;
      } finally {
        insideCout = prevCout;
        insideCin = prevCin;
      }
    }

    throw makeError(
      lines,
      'Syntax',
      tok.line,
      tok.column,
      `Expected a value, but found "${tok.value || 'end of line'}".`,
      'A value can be a number, text, true/false, nullptr, [array], variable, lambda, or function call.',
    );
  };

  return parseProgram();
}

interface EnvSlot {
  value: Value;
  isConst: boolean;
  typeAnnotation?: VarTypeAnnotation;
  updatedAtLine: number;
}

class ReturnSignal {
  readonly value: Value;
  constructor(value: Value) {
    this.value = value;
  }
}

class BreakSignal {}
class ContinueSignal {}
class ExitSignal {}
class ThrowSignal {
  readonly value: Value;
  constructor(value: Value) {
    this.value = value;
  }
}

/**
 * Phase 3: Tree-Walking Interpreter (Classic NileML + Core C++)
 */
export function runMyLang(source: string): RunResult {
  const startTime = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const normalized = source.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  const lines = normalized.split('\n');
  const output: string[] = [];

  const globalScope = new Map<string, EnvSlot>();
  let mainScope: Map<string, EnvSlot> | null = null;
  const scopes: Array<Map<string, EnvSlot>> = [globalScope];
  const functions = new Map<string, FnDef[]>();
  const structs = new Map<string, Extract<Statement, { kind: 'Struct' }>>();
  const namespaces = new Map<string, NileObject>();
  const usedNamespaces: string[] = [];
  const thisStack: NileObject[] = [];
  const containerKinds = new WeakMap<Value[], 'stack' | 'queue'>();

  let inputQueue: string[] = [];
  let rng = createSeededRng(Date.now() & 0xffff);
  let lastThrownValue: Value = null;

  let statementsExecuted = 0;
  let totalIterations = 0;
  let callDepth = 0;
  let loopDepth = 0;
  let switchDepth = 0;
  let outputTruncated = false;

  const lookupSlot = (name: string): EnvSlot | undefined => {
    for (let i = scopes.length - 1; i >= 0; i--) {
      const slot = scopes[i].get(name);
      if (slot) return slot;
    }
    return undefined;
  };

  const allVisibleNames = (): Set<string> => {
    const names = new Set<string>();
    for (const s of scopes) {
      for (const k of s.keys()) names.add(k);
    }
    for (const ns of usedNamespaces) {
      const nsObj = namespaces.get(ns);
      if (nsObj) for (const k of nsObj.fields.keys()) names.add(k);
    }
    return names;
  };

  const currentScope = (): Map<string, EnvSlot> => scopes[scopes.length - 1];

  const registerFn = (fn: FnDef): void => {
    const list = functions.get(fn.name) ?? [];
    // Replace exact same arity overload, otherwise add overload
    const existingIdx = list.findIndex((f) => f.params.length === fn.params.length);
    if (existingIdx !== -1) list[existingIdx] = fn;
    else list.push(fn);
    functions.set(fn.name, list);
  };

  const resolveFn = (name: string, argCount: number, map = functions): FnDef | undefined => {
    const list = map.get(name);
    if (!list || list.length === 0) return undefined;
    const exact = list.find((f) => f.params.length === argCount);
    if (exact) return exact;
    const withDefaults = list.find((f) => {
      const minArgs = f.params.filter((p) => p.defaultValue === undefined || p.defaultValue === null).length;
      return argCount >= minArgs && argCount <= f.params.length;
    });
    if (withDefaults) return withDefaults;
    return list[0];
  };

  const defaultValueForType = (ann?: VarTypeAnnotation): Value => {
    if (!ann) return 0;
    if (ann.startsWith('vector') || ann.startsWith('deque') || ann.startsWith('list') || ann.startsWith('array')) return [];
    if (ann.startsWith('stack')) {
      const arr: Value[] = [];
      containerKinds.set(arr, 'stack');
      return arr;
    }
    if (ann.startsWith('queue')) {
      const arr: Value[] = [];
      containerKinds.set(arr, 'queue');
      return arr;
    }
    if (ann.startsWith('map') || ann.startsWith('unordered_map')) {
      return { __nileType: 'map', entries: new Map() };
    }
    if (ann.startsWith('set') || ann.startsWith('unordered_set')) {
      return { __nileType: 'set', entries: new Map() };
    }
    if (ann.startsWith('pair')) {
      const fields = new Map<string, Value>([['first', 0], ['second', 0]]);
      return { __nileType: 'object', typeName: 'pair', fields, isPair: true };
    }
    switch (ann) {
      case 'string':
      case 'char':
        return '';
      case 'bool':
        return false;
      case 'int':
      case 'double':
      case 'float':
      case 'long':
      case 'short':
      case 'unsigned':
      case 'signed':
      case 'size_t':
        return 0;
      default:
        return null;
    }
  };

  const coerceInitValue = (val: Value, ann: VarTypeAnnotation | undefined, line: number, col: number, name: string): Value => {
    if (!ann) return val;
    if (ann.startsWith('stack') && Array.isArray(val)) {
      containerKinds.set(val, 'stack');
      return val;
    }
    if (ann.startsWith('queue') && Array.isArray(val)) {
      containerKinds.set(val, 'queue');
      return val;
    }
    if ((ann.startsWith('map') || ann.startsWith('unordered_map')) && Array.isArray(val)) {
      const m: NileMap = { __nileType: 'map', entries: new Map() };
      for (const item of val) {
        if (Array.isArray(item) && item.length >= 2) {
          m.entries.set(makeKey(item[0]), { key: item[0], value: item[1] });
        } else if (isNileObject(item) && item.isPair) {
          const k = item.fields.get('first') ?? '';
          const v = item.fields.get('second') ?? 0;
          m.entries.set(makeKey(k), { key: k, value: v });
        }
      }
      return m;
    }
    if ((ann.startsWith('set') || ann.startsWith('unordered_set')) && Array.isArray(val)) {
      const s: NileSet = { __nileType: 'set', entries: new Map() };
      for (const item of val) s.entries.set(makeKey(item), item);
      return s;
    }
    if (ann.startsWith('pair') && Array.isArray(val)) {
      const fields = new Map<string, Value>([['first', val[0] ?? 0], ['second', val[1] ?? 0]]);
      return { __nileType: 'object', typeName: 'pair', fields, isPair: true };
    }
    return enforceType(name, val, ann, line, col);
  };

  const enforceType = (
    name: string,
    val: Value,
    ann: VarTypeAnnotation | undefined,
    line: number,
    col: number,
  ): Value => {
    if (!ann || ann === 'auto' || ann === 'void' || ann === 'array') return val;
    if (ann === 'int' || ann === 'long' || ann === 'short' || ann === 'unsigned' || ann === 'signed' || ann === 'size_t') {
      if (typeof val !== 'number' || Number.isNaN(val)) {
        throw makeError(lines, 'Runtime', line, col, `Type mismatch: "${name}" is an ${ann}, so it expects a whole number.`, `Example: ${ann} count = 5`);
      }
      const truncated = Math.trunc(val);
      return ann === 'unsigned' || ann === 'size_t' ? Math.max(0, truncated) : truncated;
    }
    if (ann === 'double' || ann === 'float') {
      if (typeof val !== 'number' || Number.isNaN(val)) {
        throw makeError(lines, 'Runtime', line, col, `Type mismatch: "${name}" is a ${ann}, so it expects a number.`, `Example: ${ann} price = 9.99`);
      }
      return val;
    }
    if (ann === 'string') {
      if (typeof val !== 'string') {
        throw makeError(lines, 'Runtime', line, col, `Type mismatch: "${name}" is a string, so it expects text in quotes.`, 'Example: string name = "Alex"');
      }
      return val;
    }
    if (ann === 'char') {
      if (typeof val === 'number') return String.fromCharCode(Math.trunc(val));
      if (typeof val === 'string') return val.charAt(0);
      throw makeError(lines, 'Runtime', line, col, `Type mismatch: "${name}" is a char, so it expects a single character.`, "Example: char ch = 'A'");
    }
    if (ann === 'bool') {
      if (typeof val !== 'boolean') {
        throw makeError(lines, 'Runtime', line, col, `Type mismatch: "${name}" is a bool, so it expects true or false.`, 'Example: bool ready = true');
      }
      return val;
    }
    return val;
  };

  let coutBuffer = '';

  const flushCout = (): void => {
    if (coutBuffer.length > 0) {
      printLine(coutBuffer);
      coutBuffer = '';
    }
  };

  const finish = (ok: boolean, error: MyLangErrorInfo | null): RunResult => {
    flushCout();
    const endTime = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const variables: VariableEntry[] = [];
    const combinedScope = new Map<string, EnvSlot>(globalScope);
    if (mainScope) {
      for (const [k, v] of mainScope.entries()) combinedScope.set(k, v);
    }
    for (const [name, entry] of combinedScope.entries()) {
      const val = entry.value;
      variables.push({
        name,
        value: val,
        type: val === null
          ? 'null'
          : Array.isArray(val)
            ? 'array'
            : isNileMap(val)
              ? 'map'
              : isNileSet(val)
                ? 'set'
                : isNileFunction(val)
                  ? 'function'
                  : isNileObject(val)
                    ? val.isEnum
                      ? 'enum'
                      : val.isNamespace
                        ? 'namespace'
                        : 'object'
                    : typeof val === 'number'
                      ? 'number'
                      : typeof val === 'string'
                        ? 'string'
                        : 'boolean',
        updatedAtLine: entry.updatedAtLine,
        isConst: entry.isConst,
      });
    }
    return {
      ok,
      output,
      error,
      variables,
      statementsExecuted,
      durationMs: Math.max(0, endTime - startTime),
      outputTruncated,
    };
  };

  const isTruthy = (val: Value): boolean => {
    if (val === null) return false;
    if (typeof val === 'boolean') return val;
    if (typeof val === 'number') return val !== 0 && !Number.isNaN(val);
    if (Array.isArray(val)) return val.length > 0;
    if (isNileMap(val)) return val.entries.size > 0;
    if (isNileSet(val)) return val.entries.size > 0;
    if (isNileFunction(val)) return true;
    if (isNileObject(val)) return true;
    return val.length > 0;
  };

  const expectNumber = (val: Value, op: string, line: number, col: number): number => {
    if (typeof val !== 'number') {
      throw makeError(
        lines,
        'Runtime',
        line,
        col,
        `Cannot use "${op}" with ${val === null ? 'nullptr' : Array.isArray(val) ? 'an array' : isNileObject(val) ? val.typeName : `"${formatValue(val)}"`}.`,
        `The "${op}" operator only works with numbers.`,
      );
    }
    return val;
  };

  const printLine = (text: string): void => {
    if (output.length < MAX_OUTPUT_LINES) {
      output.push(text);
    } else {
      outputTruncated = true;
    }
  };

  const readCinToken = (): string => {
    if (inputQueue.length === 0) return '';
    return inputQueue.shift() ?? '';
  };

  const constructObject = (className: string, argValues: Value[], line: number, col: number): NileObject => {
    const structDef = structs.get(className);
    if (!structDef) {
      throw makeError(lines, 'Runtime', line, col, `Class or struct "${className}" is not defined.`, `Define it with: class ${className} { ... }`);
    }

    // Inherit from base class chain (collect base -> derived)
    const chain: Array<Extract<Statement, { kind: 'Struct' }>> = [];
    let cur: Extract<Statement, { kind: 'Struct' }> | undefined = structDef;
    const seen = new Set<string>();
    while (cur && !seen.has(cur.name)) {
      seen.add(cur.name);
      chain.unshift(cur);
      cur = cur.baseClass ? structs.get(cur.baseClass) : undefined;
    }

    const fields = new Map<string, Value>();
    const methods = new Map<string, FnDef[]>();
    const privateFields = new Set<string>();
    const privateMethods = new Set<string>();

    for (const def of chain) {
      for (const field of def.fields) {
        if (field.defaultValue) {
          fields.set(field.name, coerceInitValue(evalExpr(field.defaultValue), field.typeAnnotation, line, col, field.name));
        } else if (field.initArgs) {
          fields.set(field.name, defaultValueForType(field.typeAnnotation));
        } else {
          fields.set(field.name, defaultValueForType(field.typeAnnotation));
        }
        if (field.isPrivate) privateFields.add(field.name);
        else privateFields.delete(field.name);
      }
      for (const m of def.methods) {
        if (m.isConstructor && def.name !== structDef.name) continue;
        const list = methods.get(m.name) ?? [];
        const idx = list.findIndex((x) => x.params.length === m.params.length);
        if (idx !== -1) list[idx] = m;
        else list.push(m);
        methods.set(m.name, list);
        if (m.isPrivate) privateMethods.add(m.name);
        else privateMethods.delete(m.name);
      }
    }

    const obj: NileObject = {
      __nileType: 'object',
      typeName: structDef.name,
      fields,
      methods,
      privateFields,
      privateMethods,
      baseClass: structDef.baseClass,
    };

    // Check if derived class has an explicit C++ constructor matching argValues
    const ctorList = structDef.methods.filter((m) => m.isConstructor);
    if (ctorList.length > 0) {
      const ctor =
        ctorList.find((c) => c.params.length === argValues.length) ??
        ctorList.find((c) => {
          const minArgs = c.params.filter((p) => !p.defaultValue).length;
          return argValues.length >= minArgs && argValues.length <= c.params.length;
        }) ??
        ctorList[0];
      if (ctor.initializers && ctor.initializers.length > 0) {
        const initScope = new Map<string, EnvSlot>();
        ctor.params.forEach((p, idx) => {
          const v = idx < argValues.length ? argValues[idx] : p.defaultValue ? evalExpr(p.defaultValue) : 0;
          initScope.set(p.name, { value: v, isConst: false, updatedAtLine: ctor.line });
        });
        scopes.push(initScope);
        thisStack.push(obj);
        try {
          for (const init of ctor.initializers) {
            const vals = init.args.map((a) => evalExpr(a));
            // Delegate base class constructor initializer list (e.g. Dog(...) : Animal(n))
            const baseDef = structs.get(init.field);
            if (baseDef && init.field === obj.baseClass) {
              const baseCtors = baseDef.methods.filter((m) => m.isConstructor);
              if (baseCtors.length > 0) {
                const baseCtor =
                  baseCtors.find((c) => c.params.length === vals.length) ??
                  baseCtors.find((c) => {
                    const minA = c.params.filter((p) => !p.defaultValue).length;
                    return vals.length >= minA && vals.length <= c.params.length;
                  }) ??
                  baseCtors[0];
                if (baseCtor.initializers && baseCtor.initializers.length > 0) {
                  const baseInitScope = new Map<string, EnvSlot>();
                  baseCtor.params.forEach((p, idx) => {
                    const v = idx < vals.length ? vals[idx] : p.defaultValue ? evalExpr(p.defaultValue) : 0;
                    baseInitScope.set(p.name, { value: v, isConst: false, updatedAtLine: baseCtor.line });
                  });
                  scopes.push(baseInitScope);
                  try {
                    for (const bi of baseCtor.initializers) {
                      const bVals = bi.args.map((a) => evalExpr(a));
                      obj.fields.set(bi.field, bVals.length <= 1 ? (bVals[0] ?? 0) : bVals);
                    }
                  } finally {
                    scopes.pop();
                  }
                }
                invokeFunction(baseCtor, vals, line, col, obj);
              }
            } else {
              obj.fields.set(init.field, vals.length <= 1 ? (vals[0] ?? 0) : vals);
            }
          }
        } finally {
          thisStack.pop();
          scopes.pop();
        }
      }
      invokeFunction(ctor, argValues, line, col, obj);
    } else {
      // NileML / aggregate positional field initialization
      structDef.fields.forEach((field, idx) => {
        if (idx < argValues.length) {
          fields.set(field.name, argValues[idx]);
        }
      });
    }

    return obj;
  };

  const applyCast = (targetType: string, val: Value, line: number, col: number): Value => {
    switch (targetType) {
      case 'int':
      case 'long':
      case 'short':
      case 'unsigned':
      case 'signed':
      case 'size_t': {
        if (typeof val === 'boolean') return val ? 1 : 0;
        const n = Number(val);
        if (Number.isNaN(n)) throw makeError(lines, 'Runtime', line, col, `Cannot cast "${formatValue(val)}" to ${targetType}.`, 'Pass a number or numeric string.');
        return Math.trunc(n);
      }
      case 'double':
      case 'float': {
        if (typeof val === 'boolean') return val ? 1.0 : 0.0;
        const n = Number(val);
        if (Number.isNaN(n)) throw makeError(lines, 'Runtime', line, col, `Cannot cast "${formatValue(val)}" to ${targetType}.`, 'Pass a number or numeric string.');
        return n;
      }
      case 'bool':
        return isTruthy(val);
      case 'string':
        return formatValue(val);
      case 'char':
        if (typeof val === 'number') return String.fromCharCode(Math.trunc(val));
        return formatValue(val).charAt(0);
      default:
        return val;
    }
  };

  const invokeCallable = (callee: Value, argValues: Value[], line: number, col: number): Value => {
    if (isNileFunction(callee)) {
      return invokeClosure(callee, argValues, line, col);
    }
    throw makeError(lines, 'Runtime', line, col, 'Value is not callable.', 'Pass a lambda or function.');
  };

  const invokeClosure = (fn: NileFunction, argValues: Value[], line: number, col: number): Value => {
    if (callDepth >= MAX_CALL_DEPTH) {
      throw makeError(lines, 'Runtime', line, col, `Function call depth exceeded the safety limit (${MAX_CALL_DEPTH}).`, 'Make sure recursive functions have a base case.');
    }
    const local = new Map<string, EnvSlot>();
    fn.params.forEach((param, idx) => {
      const val =
        idx < argValues.length
          ? argValues[idx]
          : param.defaultValue
            ? evalExpr(param.defaultValue)
            : 0;
      local.set(param.name, { value: val, isConst: false, typeAnnotation: param.typeAnnotation, updatedAtLine: fn.line });
    });

    const savedScopes = scopes.slice();
    scopes.length = 0;
    for (const s of fn.closureScopes) scopes.push(s);
    scopes.push(local);
    callDepth += 1;
    const savedLoop = loopDepth;
    const savedSwitch = switchDepth;
    loopDepth = 0;
    switchDepth = 0;
    let returnValue: Value = 0;

    try {
      execBlock(fn.body);
    } catch (sig) {
      if (sig instanceof ReturnSignal) returnValue = sig.value;
      else throw sig;
    } finally {
      loopDepth = savedLoop;
      switchDepth = savedSwitch;
      scopes.length = 0;
      for (const s of savedScopes) scopes.push(s);
      callDepth -= 1;
    }
    return returnValue;
  };

  const invokeFunction = (
    fn: FnDef,
    argValues: Value[],
    line: number,
    col: number,
    receiver?: NileObject,
  ): Value => {
    const minArgs = fn.params.filter((p) => !p.defaultValue).length;
    if (argValues.length < minArgs || argValues.length > fn.params.length) {
      throw makeError(
        lines,
        'Runtime',
        line,
        col,
        `Function "${fn.name}" expects ${minArgs === fn.params.length ? fn.params.length : `${minArgs}–${fn.params.length}`} argument(s), but got ${argValues.length}.`,
        `Call it like: ${fn.name}(${fn.params.map((p) => p.name).join(', ')})`,
      );
    }

    if (callDepth >= MAX_CALL_DEPTH) {
      throw makeError(
        lines,
        'Runtime',
        line,
        col,
        `Function call depth exceeded the safety limit (${MAX_CALL_DEPTH}).`,
        'Make sure recursive functions have a base case that stops calling itself.',
      );
    }

    const local = new Map<string, EnvSlot>();
    fn.params.forEach((param, idx) => {
      const val =
        idx < argValues.length
          ? argValues[idx]
          : param.defaultValue
            ? evalExpr(param.defaultValue)
            : 0;
      local.set(param.name, { value: val, isConst: false, typeAnnotation: param.typeAnnotation, updatedAtLine: fn.line });
    });

    const isTopLevelMain = fn.name === 'main' && callDepth === 0 && !receiver;
    if (isTopLevelMain) mainScope = local;
    callDepth += 1;
    scopes.push(local);
    if (receiver) thisStack.push(receiver);
    const savedLoopDepth = loopDepth;
    const savedSwitchDepth = switchDepth;
    loopDepth = 0;
    switchDepth = 0;
    let returnValue: Value = 0;

    try {
      execBlock(fn.body);
    } catch (signal) {
      if (signal instanceof ReturnSignal) {
        returnValue = signal.value;
      } else {
        throw signal;
      }
    } finally {
      loopDepth = savedLoopDepth;
      switchDepth = savedSwitchDepth;
      if (receiver) thisStack.pop();
      scopes.pop();
      callDepth -= 1;
    }
    return returnValue;
  };

  const callBuiltin = (
    name: string,
    args: Value[],
    line: number,
    col: number,
  ): { handled: boolean; result: Value } => {
    switch (name) {
      case 'len': {
        if (args.length !== 1) throw makeError(lines, 'Runtime', line, col, 'len() expects 1 argument.', 'Example: len(nums)');
        const v = args[0];
        if (Array.isArray(v) || typeof v === 'string') return { handled: true, result: v.length };
        if (isNileMap(v)) return { handled: true, result: v.entries.size };
        if (isNileSet(v)) return { handled: true, result: v.entries.size };
        throw makeError(lines, 'Runtime', line, col, 'len() works on arrays, maps, sets, or text strings.', 'Example: len("hello")');
      }
      case 'push': {
        if (args.length !== 2 || !Array.isArray(args[0])) throw makeError(lines, 'Runtime', line, col, 'push() expects (array, value).', 'Example: push(nums, 42)');
        args[0].push(args[1]);
        return { handled: true, result: args[0].length };
      }
      case 'pop': {
        if (args.length !== 1 || !Array.isArray(args[0])) throw makeError(lines, 'Runtime', line, col, 'pop() expects an array.', 'Example: pop(nums)');
        if (args[0].length === 0) throw makeError(lines, 'Runtime', line, col, 'Cannot pop() from an empty array.', 'Check len(arr) > 0 first.');
        return { handled: true, result: args[0].pop()! };
      }
      case 'sort': {
        if (args.length < 1 || !Array.isArray(args[0])) throw makeError(lines, 'Runtime', line, col, 'sort() expects an array.', 'Example: sort(nums)');
        const cmp = args[1];
        if (cmp && isNileFunction(cmp)) {
          args[0].sort((a, b) => (isTruthy(invokeClosure(cmp, [a, b], line, col)) ? -1 : 1));
        } else {
          args[0].sort((a, b) => {
            if (typeof a === 'number' && typeof b === 'number') return a - b;
            return formatValue(a).localeCompare(formatValue(b));
          });
        }
        return { handled: true, result: args[0] };
      }
      case 'reverse': {
        if (args.length !== 1) throw makeError(lines, 'Runtime', line, col, 'reverse() expects an array or string.', 'Example: reverse(nums)');
        if (Array.isArray(args[0])) {
          args[0].reverse();
          return { handled: true, result: args[0] };
        }
        if (typeof args[0] === 'string') {
          return { handled: true, result: Array.from(args[0]).reverse().join('') };
        }
        throw makeError(lines, 'Runtime', line, col, 'reverse() expects an array or string.', 'Example: reverse(nums)');
      }
      case 'find': {
        if (args.length !== 2) throw makeError(lines, 'Runtime', line, col, 'find() expects (container, value).', 'Example: find(nums, 42)');
        if (Array.isArray(args[0])) return { handled: true, result: args[0].indexOf(args[1]) };
        if (typeof args[0] === 'string') return { handled: true, result: args[0].indexOf(formatValue(args[1])) };
        if (isNileMap(args[0])) return { handled: true, result: args[0].entries.has(makeKey(args[1])) };
        if (isNileSet(args[0])) return { handled: true, result: args[0].entries.has(makeKey(args[1])) };
        return { handled: true, result: -1 };
      }
      case 'count': {
        if (args.length !== 2) throw makeError(lines, 'Runtime', line, col, 'count() expects (container, value).', 'Example: count(nums, 5)');
        if (Array.isArray(args[0])) return { handled: true, result: args[0].filter((x) => x === args[1]).length };
        if (typeof args[0] === 'string') {
          const target = formatValue(args[1]);
          return { handled: true, result: Array.from(args[0]).filter((c) => c === target).length };
        }
        if (isNileMap(args[0])) return { handled: true, result: args[0].entries.has(makeKey(args[1])) ? 1 : 0 };
        if (isNileSet(args[0])) return { handled: true, result: args[0].entries.has(makeKey(args[1])) ? 1 : 0 };
        return { handled: true, result: 0 };
      }
      case 'accumulate': {
        if (args.length < 1 || !Array.isArray(args[0])) throw makeError(lines, 'Runtime', line, col, 'accumulate() expects (array, [init]).', 'Example: accumulate(nums, 0)');
        let acc = args.length >= 2 ? expectNumber(args[1], 'accumulate', line, col) : 0;
        for (const item of args[0]) acc += expectNumber(item, 'accumulate', line, col);
        return { handled: true, result: acc };
      }
      case 'min_element': {
        if (args.length !== 1 || !Array.isArray(args[0]) || args[0].length === 0) throw makeError(lines, 'Runtime', line, col, 'min_element() expects a non-empty array.', 'Example: min_element(nums)');
        return { handled: true, result: Math.min(...args[0].map((v) => expectNumber(v, 'min_element', line, col))) };
      }
      case 'max_element': {
        if (args.length !== 1 || !Array.isArray(args[0]) || args[0].length === 0) throw makeError(lines, 'Runtime', line, col, 'max_element() expects a non-empty array.', 'Example: max_element(nums)');
        return { handled: true, result: Math.max(...args[0].map((v) => expectNumber(v, 'max_element', line, col))) };
      }
      case 'fill': {
        if (args.length !== 2 || !Array.isArray(args[0])) throw makeError(lines, 'Runtime', line, col, 'fill() expects (array, value).', 'Example: fill(nums, 0)');
        args[0].fill(args[1]);
        return { handled: true, result: args[0] };
      }
      case 'unique': {
        if (args.length !== 1 || !Array.isArray(args[0])) throw makeError(lines, 'Runtime', line, col, 'unique() expects an array.', 'Example: unique(nums)');
        const out: Value[] = [];
        for (const item of args[0]) {
          if (out.length === 0 || out[out.length - 1] !== item) out.push(item);
        }
        return { handled: true, result: out };
      }
      case 'contains': {
        if (args.length !== 2) throw makeError(lines, 'Runtime', line, col, 'contains() expects (listOrText, value).', 'Example: contains("NileML", "ML")');
        if (Array.isArray(args[0])) return { handled: true, result: args[0].includes(args[1]) };
        if (typeof args[0] === 'string') return { handled: true, result: args[0].includes(formatValue(args[1])) };
        if (isNileMap(args[0])) return { handled: true, result: args[0].entries.has(makeKey(args[1])) };
        if (isNileSet(args[0])) return { handled: true, result: args[0].entries.has(makeKey(args[1])) };
        throw makeError(lines, 'Runtime', line, col, 'contains() works on arrays, maps, sets, or strings.', 'Example: contains(items, "gold")');
      }
      case 'toUpper':
        return { handled: true, result: formatValue(args[0] ?? '').toUpperCase() };
      case 'toLower':
        return { handled: true, result: formatValue(args[0] ?? '').toLowerCase() };
      case 'toupper': {
        const s = formatValue(args[0] ?? '');
        return { handled: true, result: typeof args[0] === 'number' ? String.fromCharCode(args[0]).toUpperCase().charCodeAt(0) : s.toUpperCase() };
      }
      case 'tolower': {
        const s = formatValue(args[0] ?? '');
        return { handled: true, result: typeof args[0] === 'number' ? String.fromCharCode(args[0]).toLowerCase().charCodeAt(0) : s.toLowerCase() };
      }
      case 'isalpha': {
        const ch = typeof args[0] === 'number' ? String.fromCharCode(args[0]) : formatValue(args[0] ?? '').charAt(0);
        return { handled: true, result: /^[a-zA-Z]$/.test(ch) };
      }
      case 'isdigit': {
        const ch = typeof args[0] === 'number' ? String.fromCharCode(args[0]) : formatValue(args[0] ?? '').charAt(0);
        return { handled: true, result: /^[0-9]$/.test(ch) };
      }
      case 'isalnum': {
        const ch = typeof args[0] === 'number' ? String.fromCharCode(args[0]) : formatValue(args[0] ?? '').charAt(0);
        return { handled: true, result: /^[a-zA-Z0-9]$/.test(ch) };
      }
      case 'isspace': {
        const ch = typeof args[0] === 'number' ? String.fromCharCode(args[0]) : formatValue(args[0] ?? '').charAt(0);
        return { handled: true, result: /^\s$/.test(ch) };
      }
      case 'isupper': {
        const ch = typeof args[0] === 'number' ? String.fromCharCode(args[0]) : formatValue(args[0] ?? '').charAt(0);
        return { handled: true, result: /^[A-Z]$/.test(ch) };
      }
      case 'islower': {
        const ch = typeof args[0] === 'number' ? String.fromCharCode(args[0]) : formatValue(args[0] ?? '').charAt(0);
        return { handled: true, result: /^[a-z]$/.test(ch) };
      }
      case 'substr': {
        if (args.length < 2 || typeof args[0] !== 'string') throw makeError(lines, 'Runtime', line, col, 'substr() expects (text, start, [length]).', 'Example: substr("NileML", 0, 4)');
        const start = expectNumber(args[1], 'substr', line, col);
        const len = args.length >= 3 ? expectNumber(args[2], 'substr', line, col) : undefined;
        return { handled: true, result: len === undefined ? args[0].slice(start) : args[0].slice(start, start + len) };
      }
      case 'sqrt': {
        const n = expectNumber(args[0] ?? '', 'sqrt', line, col);
        if (n < 0) throw makeError(lines, 'Runtime', line, col, 'Cannot take sqrt() of a negative number.', 'Pass 0 or a positive number.');
        return { handled: true, result: Math.sqrt(n) };
      }
      case 'cbrt':
        return { handled: true, result: Math.cbrt(expectNumber(args[0] ?? '', 'cbrt', line, col)) };
      case 'abs':
      case 'fabs':
        return { handled: true, result: Math.abs(expectNumber(args[0] ?? '', name, line, col)) };
      case 'floor':
        return { handled: true, result: Math.floor(expectNumber(args[0] ?? '', 'floor', line, col)) };
      case 'ceil':
        return { handled: true, result: Math.ceil(expectNumber(args[0] ?? '', 'ceil', line, col)) };
      case 'round':
        return { handled: true, result: Math.round(expectNumber(args[0] ?? '', 'round', line, col)) };
      case 'trunc':
        return { handled: true, result: Math.trunc(expectNumber(args[0] ?? '', 'trunc', line, col)) };
      case 'min':
        return { handled: true, result: Math.min(...args.map((a) => expectNumber(a, 'min', line, col))) };
      case 'max':
        return { handled: true, result: Math.max(...args.map((a) => expectNumber(a, 'max', line, col))) };
      case 'pow':
        if (args.length !== 2) throw makeError(lines, 'Runtime', line, col, 'pow() expects 2 numbers.', 'Example: pow(2, 8)');
        return { handled: true, result: Math.pow(expectNumber(args[0], 'pow', line, col), expectNumber(args[1], 'pow', line, col)) };
      case 'hypot':
        return { handled: true, result: Math.hypot(...args.map((a) => expectNumber(a, 'hypot', line, col))) };
      case 'gcd':
        if (args.length !== 2) throw makeError(lines, 'Runtime', line, col, 'gcd() expects 2 integers.', 'Example: gcd(12, 18)');
        return { handled: true, result: cppGcd(expectNumber(args[0], 'gcd', line, col), expectNumber(args[1], 'gcd', line, col)) };
      case 'lcm':
        if (args.length !== 2) throw makeError(lines, 'Runtime', line, col, 'lcm() expects 2 integers.', 'Example: lcm(4, 6)');
        return { handled: true, result: cppLcm(expectNumber(args[0], 'lcm', line, col), expectNumber(args[1], 'lcm', line, col)) };
      case 'toNumber':
      case 'stod':
      case 'stof':
      case 'atof': {
        const v = Number(args[0]);
        if (Number.isNaN(v)) throw makeError(lines, 'Runtime', line, col, `Cannot convert "${formatValue(args[0] ?? '')}" to a number.`, 'Pass numeric text like "42".');
        return { handled: true, result: v };
      }
      case 'stoi':
      case 'stol':
      case 'atoi': {
        const v = parseInt(formatValue(args[0] ?? ''), 10);
        if (Number.isNaN(v)) throw makeError(lines, 'Runtime', line, col, `Cannot convert "${formatValue(args[0] ?? '')}" to an integer.`, 'Pass numeric text like "42".');
        return { handled: true, result: v };
      }
      case 'toText':
      case 'to_string':
        return { handled: true, result: formatValue(args[0] ?? '') };
      case 'say':
      case 'print': {
        if (coutBuffer.length > 0) {
          printLine(coutBuffer);
          coutBuffer = '';
        }
        printLine(args.map((a) => formatValue(a)).join(' '));
        return { handled: true, result: 0 };
      }
      case 'str':
        return { handled: true, result: formatValue(args[0] ?? '') };
      case 'printf': {
        if (args.length < 1) throw makeError(lines, 'Runtime', line, col, 'printf() expects a format string.', 'Example: printf("Score: %d\\n", 42);');
        const fmt = formatValue(args[0]);
        const rest = args.slice(1).map((a) => (typeof a === 'number' || typeof a === 'string' || typeof a === 'boolean' || a === null ? a : formatValue(a)));
        const rendered = formatPrintf(fmt, rest, (v) => formatValue(v));
        const segments = rendered.split('\n');
        coutBuffer += segments[0];
        for (let idx = 1; idx < segments.length; idx++) {
          printLine(coutBuffer);
          coutBuffer = segments[idx];
        }
        return { handled: true, result: rendered.length };
      }
      case 'setInput': {
        const raw = formatValue(args[0] ?? '');
        inputQueue = raw.split(/\r?\n|\s+/).filter((s) => s.length > 0);
        return { handled: true, result: inputQueue.length };
      }
      case 'make_pair': {
        const fields = new Map<string, Value>([['first', args[0] ?? 0], ['second', args[1] ?? 0]]);
        return { handled: true, result: { __nileType: 'object', typeName: 'pair', fields, isPair: true } };
      }
      case 'typeOf': {
        if (args.length !== 1) throw makeError(lines, 'Runtime', line, col, 'typeOf() expects 1 argument.', 'Example: typeOf(x)');
        const v = args[0];
        if (v === null) return { handled: true, result: 'nullptr' };
        if (Array.isArray(v)) return { handled: true, result: 'array' };
        if (isNileMap(v)) return { handled: true, result: 'map' };
        if (isNileSet(v)) return { handled: true, result: 'set' };
        if (isNileFunction(v)) return { handled: true, result: 'function' };
        if (isNileObject(v)) return { handled: true, result: v.isEnum ? 'enum' : v.isNamespace ? 'namespace' : v.typeName };
        if (typeof v === 'boolean') return { handled: true, result: 'bool' };
        if (typeof v === 'number') return { handled: true, result: 'number' };
        return { handled: true, result: 'string' };
      }
      case 'random':
        return { handled: true, result: Math.random() };
      case 'rand':
        return { handled: true, result: rng() };
      case 'srand':
        rng = createSeededRng(expectNumber(args[0] ?? 1, 'srand', line, col));
        return { handled: true, result: 0 };
      case 'randInt': {
        if (args.length !== 2) throw makeError(lines, 'Runtime', line, col, 'randInt() expects (min, max).', 'Example: randInt(1, 6)');
        const lo = Math.ceil(expectNumber(args[0], 'randInt', line, col));
        const hi = Math.floor(expectNumber(args[1], 'randInt', line, col));
        if (hi < lo) throw makeError(lines, 'Runtime', line, col, `randInt() max (${hi}) cannot be less than min (${lo}).`, 'Pass randInt(1, 10) with min <= max.');
        return { handled: true, result: Math.floor(Math.random() * (hi - lo + 1)) + lo };
      }
      case 'clamp': {
        if (args.length !== 3) throw makeError(lines, 'Runtime', line, col, 'clamp() expects (value, min, max).', 'Example: clamp(score, 0, 100)');
        const v = expectNumber(args[0], 'clamp', line, col);
        const lo = expectNumber(args[1], 'clamp', line, col);
        const hi = expectNumber(args[2], 'clamp', line, col);
        if (hi < lo) throw makeError(lines, 'Runtime', line, col, `clamp() max (${hi}) cannot be less than min (${lo}).`, 'Pass min <= max.');
        return { handled: true, result: Math.min(hi, Math.max(lo, v)) };
      }
      case 'sin':
        return { handled: true, result: Math.sin(expectNumber(args[0] ?? '', 'sin', line, col)) };
      case 'cos':
        return { handled: true, result: Math.cos(expectNumber(args[0] ?? '', 'cos', line, col)) };
      case 'tan':
        return { handled: true, result: Math.tan(expectNumber(args[0] ?? '', 'tan', line, col)) };
      case 'asin':
        return { handled: true, result: Math.asin(expectNumber(args[0] ?? '', 'asin', line, col)) };
      case 'acos':
        return { handled: true, result: Math.acos(expectNumber(args[0] ?? '', 'acos', line, col)) };
      case 'atan':
        return { handled: true, result: Math.atan(expectNumber(args[0] ?? '', 'atan', line, col)) };
      case 'atan2':
        if (args.length !== 2) throw makeError(lines, 'Runtime', line, col, 'atan2() expects (y, x).', 'Example: atan2(1, 1)');
        return { handled: true, result: Math.atan2(expectNumber(args[0], 'atan2', line, col), expectNumber(args[1], 'atan2', line, col)) };
      case 'exp':
        return { handled: true, result: Math.exp(expectNumber(args[0] ?? '', 'exp', line, col)) };
      case 'log': {
        const n = expectNumber(args[0] ?? '', 'log', line, col);
        if (n <= 0) throw makeError(lines, 'Runtime', line, col, 'log() requires a positive number.', 'Pass a number greater than 0.');
        return { handled: true, result: Math.log(n) };
      }
      case 'log2': {
        const n = expectNumber(args[0] ?? '', 'log2', line, col);
        if (n <= 0) throw makeError(lines, 'Runtime', line, col, 'log2() requires a positive number.', 'Pass a number greater than 0.');
        return { handled: true, result: Math.log2(n) };
      }
      case 'log10': {
        const n = expectNumber(args[0] ?? '', 'log10', line, col);
        if (n <= 0) throw makeError(lines, 'Runtime', line, col, 'log10() requires a positive number.', 'Pass a number greater than 0.');
        return { handled: true, result: Math.log10(n) };
      }
      case 'pi':
        return { handled: true, result: Math.PI };
      case 'sum': {
        if (args.length !== 1 || !Array.isArray(args[0])) throw makeError(lines, 'Runtime', line, col, 'sum() expects an array of numbers.', 'Example: sum([1, 2, 3])');
        let total = 0;
        for (const item of args[0]) total += expectNumber(item, 'sum', line, col);
        return { handled: true, result: total };
      }
      case 'avg': {
        if (args.length !== 1 || !Array.isArray(args[0])) throw makeError(lines, 'Runtime', line, col, 'avg() expects an array of numbers.', 'Example: avg([10, 20, 30])');
        if (args[0].length === 0) throw makeError(lines, 'Runtime', line, col, 'Cannot compute avg() of an empty array.', 'Add at least one number to the array first.');
        let total = 0;
        for (const item of args[0]) total += expectNumber(item, 'avg', line, col);
        return { handled: true, result: total / args[0].length };
      }
      case 'trim':
        return { handled: true, result: formatValue(args[0] ?? '').trim() };
      case 'replace': {
        if (args.length !== 3) throw makeError(lines, 'Runtime', line, col, 'replace() expects (text, search, replacement).', 'Example: replace("hi Alex", "Alex", "Sam")');
        return { handled: true, result: formatValue(args[0]).split(formatValue(args[1])).join(formatValue(args[2])) };
      }
      case 'split': {
        if (args.length < 1 || args.length > 2) throw makeError(lines, 'Runtime', line, col, 'split() expects (text, separator).', 'Example: split("a,b,c", ",")');
        const sep = args.length === 2 ? formatValue(args[1]) : ' ';
        return { handled: true, result: formatValue(args[0]).split(sep) };
      }
      case 'join': {
        if (args.length < 1 || args.length > 2 || !Array.isArray(args[0])) throw makeError(lines, 'Runtime', line, col, 'join() expects (array, [separator]).', 'Example: join(["a", "b"], ", ")');
        const sep = args.length === 2 ? formatValue(args[1]) : ', ';
        return { handled: true, result: args[0].map((v) => formatValue(v)).join(sep) };
      }
      case 'indexOf': {
        if (args.length !== 2) throw makeError(lines, 'Runtime', line, col, 'indexOf() expects (listOrText, value).', 'Example: indexOf("NileML", "ML")');
        if (Array.isArray(args[0])) return { handled: true, result: args[0].indexOf(args[1]) };
        if (typeof args[0] === 'string') return { handled: true, result: args[0].indexOf(formatValue(args[1])) };
        throw makeError(lines, 'Runtime', line, col, 'indexOf() works on arrays or strings.', 'Example: indexOf(items, "gold")');
      }
      case 'startsWith':
        if (args.length !== 2) throw makeError(lines, 'Runtime', line, col, 'startsWith() expects (text, prefix).', 'Example: startsWith("NileML", "Nile")');
        return { handled: true, result: formatValue(args[0]).startsWith(formatValue(args[1])) };
      case 'endsWith':
        if (args.length !== 2) throw makeError(lines, 'Runtime', line, col, 'endsWith() expects (text, suffix).', 'Example: endsWith("app.nml", ".nml")');
        return { handled: true, result: formatValue(args[0]).endsWith(formatValue(args[1])) };
      case 'charAt': {
        if (args.length !== 2 || typeof args[0] !== 'string') throw makeError(lines, 'Runtime', line, col, 'charAt() expects (text, index).', 'Example: charAt("Nile", 0)');
        const idx = Math.trunc(expectNumber(args[1], 'charAt', line, col));
        return { handled: true, result: args[0].charAt(idx) };
      }
      case 'repeatStr': {
        if (args.length !== 2) throw makeError(lines, 'Runtime', line, col, 'repeatStr() expects (text, count).', 'Example: repeatStr("-", 10)');
        const count = Math.trunc(expectNumber(args[1], 'repeatStr', line, col));
        if (count < 0 || count > 1000) throw makeError(lines, 'Runtime', line, col, 'repeatStr() count must be between 0 and 1000.', 'Use a smaller repeat count.');
        return { handled: true, result: formatValue(args[0]).repeat(count) };
      }
      case 'slice': {
        if (args.length < 2 || (!Array.isArray(args[0]) && typeof args[0] !== 'string')) throw makeError(lines, 'Runtime', line, col, 'slice() expects (listOrText, start, [end]).', 'Example: slice([1,2,3,4], 1, 3)');
        const start = Math.trunc(expectNumber(args[1], 'slice', line, col));
        const end = args.length >= 3 ? Math.trunc(expectNumber(args[2], 'slice', line, col)) : undefined;
        return { handled: true, result: args[0].slice(start, end) };
      }
      case 'insert': {
        if (args.length !== 3 || !Array.isArray(args[0])) throw makeError(lines, 'Runtime', line, col, 'insert() expects (array, index, value).', 'Example: insert(nums, 0, 99)');
        const idx = Math.trunc(expectNumber(args[1], 'insert', line, col));
        args[0].splice(Math.max(0, Math.min(args[0].length, idx)), 0, args[2]);
        return { handled: true, result: args[0].length };
      }
      case 'removeAt': {
        if (args.length !== 2 || !Array.isArray(args[0])) throw makeError(lines, 'Runtime', line, col, 'removeAt() expects (array, index).', 'Example: removeAt(nums, 0)');
        const idx = Math.trunc(expectNumber(args[1], 'removeAt', line, col));
        if (idx < 0 || idx >= args[0].length) throw makeError(lines, 'Runtime', line, col, `Index ${idx} is out of bounds for array of length ${args[0].length}.`, 'Use an index from 0 to len(arr) - 1.');
        return { handled: true, result: args[0].splice(idx, 1)[0] };
      }
      case 'clearList': {
        if (args.length !== 1 || !Array.isArray(args[0])) throw makeError(lines, 'Runtime', line, col, 'clearList() expects an array.', 'Example: clearList(nums)');
        args[0].length = 0;
        return { handled: true, result: args[0] };
      }
      case 'range': {
        if (args.length < 1 || args.length > 3) throw makeError(lines, 'Runtime', line, col, 'range() expects (end) or (start, end, [step]).', 'Example: range(1, 6)');
        const start = args.length === 1 ? 0 : expectNumber(args[0], 'range', line, col);
        const end = args.length === 1 ? expectNumber(args[0], 'range', line, col) : expectNumber(args[1], 'range', line, col);
        const step = args.length === 3 ? expectNumber(args[2], 'range', line, col) : start <= end ? 1 : -1;
        if (step === 0) throw makeError(lines, 'Runtime', line, col, 'range() step cannot be 0.', 'Use a positive or negative step like 1 or -1.');
        const res: number[] = [];
        if (step > 0) {
          for (let v = start; v < end; v += step) {
            if (res.length >= MAX_LOOP_ITERATIONS) throw makeError(lines, 'Runtime', line, col, `range() exceeds the safety limit of ${MAX_LOOP_ITERATIONS.toLocaleString()} items.`, 'Use a smaller range.');
            res.push(v);
          }
        } else {
          for (let v = start; v > end; v += step) {
            if (res.length >= MAX_LOOP_ITERATIONS) throw makeError(lines, 'Runtime', line, col, `range() exceeds the safety limit of ${MAX_LOOP_ITERATIONS.toLocaleString()} items.`, 'Use a smaller range.');
            res.push(v);
          }
        }
        return { handled: true, result: res };
      }
      default:
        // C++ exception helper constructors: runtime_error("msg") etc.
        if (CPP_EXCEPTION_TYPES.has(name)) {
          return { handled: true, result: formatValue(args[0] ?? name) };
        }
        return { handled: false, result: 0 };
    }
  };

  const applyBinaryMath = (
    op: '+' | '-' | '*' | '/' | '%' | '&' | '|' | '^' | '<<' | '>>',
    left: Value,
    right: Value,
    line: number,
    col: number,
  ): Value => {
    switch (op) {
      case '+':
        if (typeof left === 'number' && typeof right === 'number') return left + right;
        return formatValue(left) + formatValue(right);
      case '-':
        return expectNumber(left, '-', line, col) - expectNumber(right, '-', line, col);
      case '*':
        return expectNumber(left, '*', line, col) * expectNumber(right, '*', line, col);
      case '/': {
        const l = expectNumber(left, '/', line, col);
        const r = expectNumber(right, '/', line, col);
        if (r === 0) throw makeError(lines, 'Runtime', line, col, 'Cannot divide a number by zero.', 'Make sure the value on the right side of "/" is not 0.');
        return l / r;
      }
      case '%': {
        const l = expectNumber(left, '%', line, col);
        const r = expectNumber(right, '%', line, col);
        if (r === 0) throw makeError(lines, 'Runtime', line, col, 'Cannot take modulo (%) by zero.', 'Make sure the right side of "%" is not 0.');
        return l % r;
      }
      case '&':
        return Math.trunc(expectNumber(left, '&', line, col)) & Math.trunc(expectNumber(right, '&', line, col));
      case '|':
        return Math.trunc(expectNumber(left, '|', line, col)) | Math.trunc(expectNumber(right, '|', line, col));
      case '^':
        return Math.trunc(expectNumber(left, '^', line, col)) ^ Math.trunc(expectNumber(right, '^', line, col));
      case '<<':
        return Math.trunc(expectNumber(left, '<<', line, col)) << Math.trunc(expectNumber(right, '<<', line, col));
      case '>>':
        return Math.trunc(expectNumber(left, '>>', line, col)) >> Math.trunc(expectNumber(right, '>>', line, col));
    }
  };

  const applyCompoundOp = (op: CompoundAssignOp, cur: Value, rhs: Value, line: number, col: number): Value => {
    if (op === '=') return rhs;
    const mathOp = op.slice(0, -1) as '+' | '-' | '*' | '/' | '%' | '&' | '|' | '^' | '<<' | '>>';
    return applyBinaryMath(mathOp, cur, rhs, line, col);
  };

  const evalMethodCall = (target: Value, method: string, args: Value[], line: number, col: number): Value => {
    // String STL methods
    if (typeof target === 'string') {
      switch (method) {
        case 'length':
        case 'size':
          return target.length;
        case 'empty':
          return target.length === 0;
        case 'substr': {
          const start = expectNumber(args[0] ?? 0, 'substr', line, col);
          const count = args.length >= 2 ? expectNumber(args[1], 'substr', line, col) : undefined;
          return count === undefined ? target.slice(start) : target.slice(start, start + count);
        }
        case 'find':
          return target.indexOf(formatValue(args[0] ?? ''));
        case 'rfind':
          return target.lastIndexOf(formatValue(args[0] ?? ''));
        case 'front':
          return target.charAt(0);
        case 'back':
          return target.charAt(target.length - 1);
        case 'at': {
          const idx = Math.trunc(expectNumber(args[0] ?? 0, 'at', line, col));
          if (idx < 0 || idx >= target.length) throw makeError(lines, 'Runtime', line, col, `String index ${idx} out of range.`, 'Check length first.');
          return target.charAt(idx);
        }
        case 'c_str':
          return target;
        case 'toUpper':
          return target.toUpperCase();
        case 'toLower':
          return target.toLowerCase();
        case 'trim':
          return target.trim();
        case 'starts_with':
          return target.startsWith(formatValue(args[0] ?? ''));
        case 'ends_with':
          return target.endsWith(formatValue(args[0] ?? ''));
        case 'contains':
          return target.includes(formatValue(args[0] ?? ''));
        case 'replace':
          if (args.length === 3 && typeof args[0] === 'number' && typeof args[1] === 'number') {
            return target.slice(0, args[0]) + formatValue(args[2]) + target.slice(args[0] + args[1]);
          }
          return target.split(formatValue(args[0] ?? '')).join(formatValue(args[1] ?? ''));
        case 'erase': {
          const start = Math.trunc(expectNumber(args[0] ?? 0, 'erase', line, col));
          const len = args.length >= 2 ? Math.trunc(expectNumber(args[1], 'erase', line, col)) : target.length;
          return target.slice(0, start) + target.slice(start + len);
        }
        case 'append':
          return target + formatValue(args[0] ?? '');
      }
    }

    // Vector / Array / Stack / Queue STL methods
    if (Array.isArray(target)) {
      const kind = containerKinds.get(target);
      switch (method) {
        case 'size':
        case 'length':
          return target.length;
        case 'empty':
          return target.length === 0;
        case 'append':
        case 'push_back':
        case 'push':
        case 'emplace_back':
          target.push(args[0] ?? 0);
          return target.length;
        case 'pop_back':
          if (target.length === 0) throw makeError(lines, 'Runtime', line, col, 'Cannot pop_back() from an empty vector.', 'Check !v.empty() first.');
          return target.pop()!;
        case 'pop':
          if (target.length === 0) throw makeError(lines, 'Runtime', line, col, `Cannot pop() from an empty ${kind ?? 'container'}.`, 'Check !c.empty() first.');
          return kind === 'queue' ? target.shift()! : target.pop()!;
        case 'top':
          if (target.length === 0) throw makeError(lines, 'Runtime', line, col, 'Cannot read top() of an empty stack.', 'Check !s.empty() first.');
          return target[target.length - 1];
        case 'front':
          if (target.length === 0) throw makeError(lines, 'Runtime', line, col, 'Cannot read front() of an empty container.', 'Check !c.empty() first.');
          return target[0];
        case 'back':
          if (target.length === 0) throw makeError(lines, 'Runtime', line, col, 'Cannot read back() of an empty container.', 'Check !c.empty() first.');
          return target[target.length - 1];
        case 'at': {
          const idx = Math.trunc(expectNumber(args[0] ?? 0, 'at', line, col));
          if (idx < 0 || idx >= target.length) throw makeError(lines, 'Runtime', line, col, `Index ${idx} out of range for size ${target.length}.`, 'Use 0 to size()-1.');
          return target[idx];
        }
        case 'clear':
          target.length = 0;
          return 0;
        case 'insert': {
          const idx = Math.trunc(expectNumber(args[0] ?? 0, 'insert', line, col));
          target.splice(Math.max(0, Math.min(target.length, idx)), 0, args[1] ?? 0);
          return target.length;
        }
        case 'erase': {
          const idx = Math.trunc(expectNumber(args[0] ?? 0, 'erase', line, col));
          if (idx < 0 || idx >= target.length) throw makeError(lines, 'Runtime', line, col, `Index ${idx} out of bounds.`, 'Use 0 to size()-1.');
          return target.splice(idx, 1)[0];
        }
        case 'sort':
          if (args[0] && isNileFunction(args[0])) {
            const cmp = args[0];
            target.sort((a, b) => (isTruthy(invokeClosure(cmp, [a, b], line, col)) ? -1 : 1));
          } else {
            target.sort((a, b) => (typeof a === 'number' && typeof b === 'number' ? a - b : formatValue(a).localeCompare(formatValue(b))));
          }
          return target;
        case 'reverse':
          target.reverse();
          return target;
        case 'find':
          return target.indexOf(args[0] ?? 0);
        case 'contains':
          return target.includes(args[0] ?? 0);
      }
    }

    // Map STL methods
    if (isNileMap(target)) {
      switch (method) {
        case 'size':
          return target.entries.size;
        case 'empty':
          return target.entries.size === 0;
        case 'insert':
        case 'emplace': {
          let k: Value = args[0] ?? '';
          let v: Value = args[1] ?? 0;
          if (args.length === 1 && isNileObject(args[0]) && args[0].isPair) {
            k = args[0].fields.get('first') ?? '';
            v = args[0].fields.get('second') ?? 0;
          } else if (args.length === 1 && Array.isArray(args[0])) {
            k = args[0][0] ?? '';
            v = args[0][1] ?? 0;
          }
          target.entries.set(makeKey(k), { key: k, value: v });
          return true;
        }
        case 'erase':
          return target.entries.delete(makeKey(args[0] ?? ''));
        case 'count':
          return target.entries.has(makeKey(args[0] ?? '')) ? 1 : 0;
        case 'contains':
        case 'find':
          return target.entries.has(makeKey(args[0] ?? ''));
        case 'at': {
          const entry = target.entries.get(makeKey(args[0] ?? ''));
          if (!entry) throw makeError(lines, 'Runtime', line, col, `Key "${formatValue(args[0] ?? '')}" not found in map.`, 'Check m.contains(key) first.');
          return entry.value;
        }
        case 'clear':
          target.entries.clear();
          return 0;
        case 'keys':
          return Array.from(target.entries.values(), (e) => e.key);
        case 'values':
          return Array.from(target.entries.values(), (e) => e.value);
      }
    }

    // Set STL methods
    if (isNileSet(target)) {
      switch (method) {
        case 'size':
          return target.entries.size;
        case 'empty':
          return target.entries.size === 0;
        case 'add':
        case 'insert':
        case 'emplace':
          target.entries.set(makeKey(args[0] ?? 0), args[0] ?? 0);
          return true;
        case 'erase':
          return target.entries.delete(makeKey(args[0] ?? 0));
        case 'count':
          return target.entries.has(makeKey(args[0] ?? 0)) ? 1 : 0;
        case 'contains':
        case 'find':
          return target.entries.has(makeKey(args[0] ?? 0));
        case 'clear':
          target.entries.clear();
          return 0;
        case 'values':
          return Array.from(target.entries.values());
      }
    }

    // Struct / Class / Namespace methods
    if (isNileObject(target) && target.methods) {
      const fn = resolveFn(method, args.length, target.methods);
      if (!fn) {
        const suggestion = findClosestName(method, target.methods.keys());
        throw makeError(lines, 'Runtime', line, col, `"${target.typeName}" has no method named "${method}()".`, suggestion ? `Did you mean "${suggestion}()"?` : `Add method ${method}() inside ${target.typeName}.`);
      }
      if (target.privateMethods?.has(method) && thisStack[thisStack.length - 1] !== target) {
        throw makeError(lines, 'Runtime', line, col, `Method "${target.typeName}::${method}()" is private.`, 'Call it from inside the class or move it under public:.');
      }
      return invokeFunction(fn, args, line, col, target.isNamespace ? undefined : target);
    }

    throw makeError(lines, 'Runtime', line, col, `Cannot call method ".${method}()" on this value.`, 'Check the type of the object before calling this method.');
  };

  const evalExpr = (expr: Expr): Value => {
    switch (expr.kind) {
      case 'NumberLiteral':
      case 'StringLiteral':
      case 'BoolLiteral':
        return expr.value;
      case 'NullLiteral':
        return null;
      case 'ArrayLiteral':
      case 'BraceList':
        return expr.elements.map((el) => evalExpr(el));
      case 'This': {
        if (thisStack.length === 0) {
          throw makeError(lines, 'Runtime', expr.line, expr.column, '"this" can only be used inside a struct or class method.', 'Define a method inside a struct/class block.');
        }
        return thisStack[thisStack.length - 1];
      }
      case 'Lambda': {
        return {
          __nileType: 'function',
          name: '<lambda>',
          params: expr.params,
          body: expr.body,
          closureScopes: scopes.slice(),
          line: expr.line,
          column: expr.column,
        };
      }
      case 'NewExpr':
        return constructObject(expr.className, expr.args.map((a) => evalExpr(a)), expr.line, expr.column);
      case 'Cast':
        return applyCast(expr.targetType, evalExpr(expr.operand), expr.line, expr.column);
      case 'Sizeof': {
        if (expr.typeName) return cppTypeByteSize(expr.typeName);
        if (expr.operand) {
          const val = evalExpr(expr.operand);
          if (typeof val === 'boolean') return 1;
          if (typeof val === 'number') return Number.isInteger(val) ? 4 : 8;
          if (typeof val === 'string') return val.length;
          if (Array.isArray(val)) return val.length * 8;
          if (isNileObject(val)) return Math.max(8, val.fields.size * 8);
          return 8;
        }
        return 8;
      }
      case 'ScopedName': {
        if (expr.namespace === 'std' || expr.namespace === 'string') {
          if (expr.name in CPP_CONSTANTS) return CPP_CONSTANTS[expr.name];
        }
        // Check namespace object
        const nsObj = namespaces.get(expr.namespace);
        if (nsObj && nsObj.fields.has(expr.name)) return nsObj.fields.get(expr.name)!;
        // Check enum variable in scope
        const slot = lookupSlot(expr.namespace);
        if (slot && isNileObject(slot.value) && slot.value.fields.has(expr.name)) {
          return slot.value.fields.get(expr.name)!;
        }
        throw makeError(lines, 'Runtime', expr.line, expr.column, `Cannot resolve "${expr.namespace}::${expr.name}".`, `Make sure "${expr.namespace}" defines "${expr.name}".`);
      }
      case 'Variable': {
        const entry = lookupSlot(expr.name);
        if (entry) return entry.value;

        // Implicit `this` field lookup inside class/struct methods
        const activeThis = thisStack[thisStack.length - 1];
        if (activeThis && activeThis.fields.has(expr.name)) {
          return activeThis.fields.get(expr.name)!;
        }

        // Lookup in `using namespace X;`
        for (const ns of usedNamespaces) {
          const nsObj = namespaces.get(ns);
          if (nsObj && nsObj.fields.has(expr.name)) return nsObj.fields.get(expr.name)!;
        }

        // Standard C++ constants (`M_PI`, `INT_MAX`, `RAND_MAX`, etc.)
        if (expr.name in CPP_CONSTANTS) return CPP_CONSTANTS[expr.name];

        const suggestion = findClosestName(expr.name, allVisibleNames());
        throw makeError(
          lines,
          'Runtime',
          expr.line,
          expr.column,
          `The variable "${expr.name}" hasn't been created yet.`,
          suggestion
            ? `Did you mean "${suggestion}"? Or create it first with: let ${expr.name} = 0`
            : `Create it above line ${expr.line} using: let ${expr.name} = 0`,
        );
      }
      case 'Unary': {
        const val = evalExpr(expr.operand);
        if (expr.op === '!') return !isTruthy(val);
        if (expr.op === '~') return ~Math.trunc(expectNumber(val, '~', expr.line, expr.column));
        const num = expectNumber(val, expr.op, expr.line, expr.column);
        return expr.op === '-' ? -num : num;
      }
      case 'UpdateExpr': {
        const delta = expr.op === '++' ? 1 : -1;
        if (expr.target.kind === 'Variable') {
          const slot = lookupSlot(expr.target.name);
          if (!slot) {
            const activeThis = thisStack[thisStack.length - 1];
            if (activeThis && activeThis.fields.has(expr.target.name)) {
              const oldVal = expectNumber(activeThis.fields.get(expr.target.name)!, expr.op, expr.line, expr.column);
              const newVal = oldVal + delta;
              activeThis.fields.set(expr.target.name, newVal);
              return expr.prefix ? newVal : oldVal;
            }
            throw makeError(lines, 'Runtime', expr.line, expr.column, `Variable "${expr.target.name}" has not been declared yet.`, `Declare it with: let ${expr.target.name} = 0`);
          }
          if (slot.isConst) throw makeError(lines, 'Runtime', expr.line, expr.column, `Cannot change "${expr.target.name}" because it was declared with "const".`, 'Use "let" or a mutable type.');
          const oldVal = expectNumber(slot.value, expr.op, expr.line, expr.column);
          const newVal = oldVal + delta;
          slot.value = newVal;
          slot.updatedAtLine = expr.line;
          return expr.prefix ? newVal : oldVal;
        }
        if (expr.target.kind === 'Member') {
          const obj = evalExpr(expr.target.target);
          if (!isNileObject(obj) || obj.isEnum) throw makeError(lines, 'Runtime', expr.line, expr.column, 'Can only update numeric fields on a struct or class object.', 'Example: p.x++');
          const oldVal = expectNumber(obj.fields.get(expr.target.property) ?? 0, expr.op, expr.line, expr.column);
          const newVal = oldVal + delta;
          obj.fields.set(expr.target.property, newVal);
          return expr.prefix ? newVal : oldVal;
        }
        if (expr.target.kind === 'Index') {
          const container = evalExpr(expr.target.target);
          const key = evalExpr(expr.target.index);
          if (Array.isArray(container)) {
            const idx = Math.trunc(expectNumber(key, '[]', expr.line, expr.column));
            const oldVal = expectNumber(container[idx], expr.op, expr.line, expr.column);
            const newVal = oldVal + delta;
            container[idx] = newVal;
            return expr.prefix ? newVal : oldVal;
          }
          if (isNileMap(container)) {
            const k = makeKey(key);
            const oldVal = expectNumber(container.entries.get(k)?.value ?? 0, expr.op, expr.line, expr.column);
            const newVal = oldVal + delta;
            container.entries.set(k, { key, value: newVal });
            return expr.prefix ? newVal : oldVal;
          }
        }
        throw makeError(lines, 'Runtime', expr.line, expr.column, `Invalid target for "${expr.op}".`, 'Use ++ or -- on a variable, field, or array/map element.');
      }
      case 'Ternary':
        return isTruthy(evalExpr(expr.condition))
          ? evalExpr(expr.consequent)
          : evalExpr(expr.alternate);
      case 'Member': {
        const target = evalExpr(expr.target);
        if (!isNileObject(target)) {
          throw makeError(lines, 'Runtime', expr.line, expr.column, `Cannot read property ".${expr.property}" on a non-object value.`, 'Dot access works on struct, class, pair, and enum values.');
        }
        if (target.privateFields?.has(expr.property) && thisStack[thisStack.length - 1] !== target) {
          throw makeError(lines, 'Runtime', expr.line, expr.column, `Field "${target.typeName}.${expr.property}" is private.`, 'Access it through a public method or move it under public:.');
        }
        if (!target.fields.has(expr.property)) {
          const suggestion = findClosestName(expr.property, target.fields.keys());
          throw makeError(lines, 'Runtime', expr.line, expr.column, `"${target.typeName}" has no field named "${expr.property}".`, suggestion ? `Did you mean "${suggestion}"?` : `Check the fields declared on ${target.typeName}.`);
        }
        return target.fields.get(expr.property)!;
      }
      case 'MethodCall': {
        const target = evalExpr(expr.target);
        const args = expr.args.map((a) => evalExpr(a));
        return evalMethodCall(target, expr.method, args, expr.line, expr.column);
      }
      case 'Index': {
        const target = evalExpr(expr.target);
        const rawKey = evalExpr(expr.index);
        if (isNileMap(target)) {
          const found = target.entries.get(makeKey(rawKey));
          return found ? found.value : 0;
        }
        const idx = expectNumber(rawKey, '[]', expr.line, expr.column);
        if (!Number.isInteger(idx)) {
          throw makeError(lines, 'Runtime', expr.line, expr.column, `Array index must be a whole number (got ${idx}).`, 'Use 0, 1, 2, etc.');
        }
        if (Array.isArray(target)) {
          if (idx < 0 || idx >= target.length) {
            throw makeError(lines, 'Runtime', expr.line, expr.column, `Index ${idx} is out of bounds for array of length ${target.length}.`, `Valid indexes are 0 to ${Math.max(0, target.length - 1)}.`);
          }
          return target[idx];
        }
        if (typeof target === 'string') {
          if (idx < 0 || idx >= target.length) {
            throw makeError(lines, 'Runtime', expr.line, expr.column, `Index ${idx} is out of bounds for text of length ${target.length}.`, 'Check the string length with len().');
          }
          return target[idx];
        }
        throw makeError(lines, 'Runtime', expr.line, expr.column, 'Indexing "[ ]" only works on arrays, maps, or text strings.', 'Example: let items = [10, 20]; say items[0]');
      }
      case 'Call': {
        // Special `getline(cin, strVar)`
        if (expr.callee === 'getline' && expr.args.length === 2 && expr.args[1].kind === 'Variable') {
          const targetVar = expr.args[1].name;
          const slot = lookupSlot(targetVar);
          const lineText = readCinToken();
          if (slot && !slot.isConst) {
            slot.value = lineText;
            slot.updatedAtLine = expr.line;
          }
          return lineText;
        }

        const argValues = expr.args.map((a) => evalExpr(a));

        // Namespaced call: `std::...`, `Math::add(...)`, or `Base::method(...)`
        if (expr.namespace) {
          if (expr.namespace === 'std') {
            const b = callBuiltin(expr.callee, argValues, expr.line, expr.column);
            if (b.handled) return b.result;
          }
          const nsObj = namespaces.get(expr.namespace);
          if (nsObj && nsObj.methods) {
            const nsFn = resolveFn(expr.callee, argValues.length, nsObj.methods);
            if (nsFn) return invokeFunction(nsFn, argValues, expr.line, expr.column);
          }
          // Superclass call inside method: `Animal::speak()`
          const baseStruct = structs.get(expr.namespace);
          const activeThis = thisStack[thisStack.length - 1];
          if (baseStruct && activeThis) {
            const baseMethod = baseStruct.methods.find((m) => m.name === expr.callee && m.params.length === argValues.length)
              ?? baseStruct.methods.find((m) => m.name === expr.callee);
            if (baseMethod) return invokeFunction(baseMethod, argValues, expr.line, expr.column, activeThis);
          }
          throw makeError(lines, 'Runtime', expr.line, expr.column, `Function "${expr.namespace}::${expr.callee}()" is not defined.`, `Check the namespace or class "${expr.namespace}".`);
        }

        // Check lambda/function variable in scope first
        const fnSlot = lookupSlot(expr.callee);
        if (fnSlot && isNileFunction(fnSlot.value)) {
          return invokeCallable(fnSlot.value, argValues, expr.line, expr.column);
        }

        // Implicit `this` method call inside class/struct method
        const activeThis = thisStack[thisStack.length - 1];
        if (activeThis && activeThis.methods && activeThis.methods.has(expr.callee)) {
          const m = resolveFn(expr.callee, argValues.length, activeThis.methods);
          if (m) return invokeFunction(m, argValues, expr.line, expr.column, activeThis);
        }

        // Built-in / STL functions
        const builtin = callBuiltin(expr.callee, argValues, expr.line, expr.column);
        if (builtin.handled) return builtin.result;

        // Struct / Class constructor call: Point(3, 4)
        if (structs.has(expr.callee)) {
          return constructObject(expr.callee, argValues, expr.line, expr.column);
        }

        // User functions (supports arity overloading)
        const fn = resolveFn(expr.callee, argValues.length);
        if (fn) return invokeFunction(fn, argValues, expr.line, expr.column);

        // Functions from `using namespace ...;`
        for (const ns of usedNamespaces) {
          const nsObj = namespaces.get(ns);
          if (nsObj?.methods) {
            const nsFn = resolveFn(expr.callee, argValues.length, nsObj.methods);
            if (nsFn) return invokeFunction(nsFn, argValues, expr.line, expr.column);
          }
        }

        const allFns = [...functions.keys(), ...structs.keys(), ...BUILTIN_CALL_NAMES];
        const suggestion = findClosestName(expr.callee, allFns);
        throw makeError(
          lines,
          'Runtime',
          expr.line,
          expr.column,
          `Function or struct "${expr.callee}" is not defined.`,
          suggestion ? `Did you mean "${suggestion}"?` : `Define it with: fn ${expr.callee}() { ... }`,
        );
      }
      case 'Binary': {
        if (expr.op === '&&') {
          if (!isTruthy(evalExpr(expr.left))) return false;
          return isTruthy(evalExpr(expr.right));
        }
        if (expr.op === '||') {
          if (isTruthy(evalExpr(expr.left))) return true;
          return isTruthy(evalExpr(expr.right));
        }

        const left = evalExpr(expr.left);
        const right = evalExpr(expr.right);

        switch (expr.op) {
          case '+':
          case '-':
          case '*':
          case '/':
          case '%':
          case '&':
          case '|':
          case '^':
          case '<<':
          case '>>':
            return applyBinaryMath(expr.op, left, right, expr.line, expr.column);
          case '==':
            return left === right;
          case '!=':
            return left !== right;
          case '>':
            if (typeof left === 'string' && typeof right === 'string') return left > right;
            return expectNumber(left, '>', expr.line, expr.column) > expectNumber(right, '>', expr.line, expr.column);
          case '<':
            if (typeof left === 'string' && typeof right === 'string') return left < right;
            return expectNumber(left, '<', expr.line, expr.column) < expectNumber(right, '<', expr.line, expr.column);
          case '>=':
            if (typeof left === 'string' && typeof right === 'string') return left >= right;
            return expectNumber(left, '>=', expr.line, expr.column) >= expectNumber(right, '>=', expr.line, expr.column);
          case '<=':
            if (typeof left === 'string' && typeof right === 'string') return left <= right;
            return expectNumber(left, '<=', expr.line, expr.column) <= expectNumber(right, '<=', expr.line, expr.column);
          case 'in':
            if (Array.isArray(right)) return right.includes(left);
            if (typeof right === 'string') return right.includes(formatValue(left));
            if (isNileMap(right) || isNileSet(right)) return right.entries.has(makeKey(left));
            throw makeError(lines, 'Runtime', expr.line, expr.column, 'The "in" operator requires a list, vector, string, map, or set on the right.', 'Example: if ("Scorer" in badges) { print("Found!"); }');
        }
      }
    }
  };

  const assignVariable = (name: string, op: CompoundAssignOp, valueExpr: Expr, line: number, col: number): void => {
    const slot = lookupSlot(name);
    if (!slot) {
      const activeThis = thisStack[thisStack.length - 1];
      if (activeThis && activeThis.fields.has(name)) {
        const rhs = evalExpr(valueExpr);
        const nextVal = applyCompoundOp(op, activeThis.fields.get(name)!, rhs, line, col);
        activeThis.fields.set(name, nextVal);
        return;
      }
      const suggestion = findClosestName(name, allVisibleNames());
      throw makeError(lines, 'Runtime', line, col, `Variable "${name}" has not been declared yet.`, suggestion ? `Did you mean "${suggestion}"? Or declare it first with: let ${name} = 0` : `Declare it first with: let ${name} = 0`);
    }
    if (slot.isConst) {
      throw makeError(lines, 'Runtime', line, col, `Cannot change "${name}" because it was declared with "const".`, 'Use "let" instead of "const" if this variable needs to change.');
    }
    const rhs = evalExpr(valueExpr);
    const nextVal = applyCompoundOp(op, slot.value, rhs, line, col);
    slot.value = enforceType(name, nextVal, slot.typeAnnotation, line, col);
    slot.updatedAtLine = line;
  };

  const execStmt = (stmt: Statement): void => {
    statementsExecuted += 1;
    if (statementsExecuted > MAX_STATEMENTS) {
      throw makeError(lines, 'Runtime', stmt.line, stmt.column, 'Program stopped because it ran too many steps.', `NileML caps total execution at ${MAX_STATEMENTS.toLocaleString()} steps to prevent browser freezes.`);
    }

    switch (stmt.kind) {
      case 'Block':
        execBlock(stmt.body);
        break;
      case 'UsingNamespace':
        if (stmt.name !== 'std' && !usedNamespaces.includes(stmt.name)) {
          usedNamespaces.push(stmt.name);
        }
        break;
      case 'TypeAlias':
        break;
      case 'Namespace': {
        const nsFields = new Map<string, Value>();
        const nsMethods = new Map<string, FnDef[]>();
        const nsScope = new Map<string, EnvSlot>();
        const savedFns = new Map(functions);
        scopes.push(nsScope);
        functions.clear();
        try {
          execBlock(stmt.body);
          for (const [k, s] of nsScope.entries()) nsFields.set(k, s.value);
          for (const [k, list] of functions.entries()) nsMethods.set(k, list);
        } finally {
          scopes.pop();
          functions.clear();
          for (const [k, list] of savedFns.entries()) functions.set(k, list);
        }
        const existing = namespaces.get(stmt.name);
        if (existing) {
          for (const [k, v] of nsFields.entries()) existing.fields.set(k, v);
          for (const [k, v] of nsMethods.entries()) existing.methods?.set(k, v);
        } else {
          namespaces.set(stmt.name, {
            __nileType: 'object',
            typeName: stmt.name,
            fields: nsFields,
            methods: nsMethods,
            isNamespace: true,
          });
        }
        break;
      }
      case 'Function':
        registerFn({
          name: stmt.name,
          params: stmt.params,
          body: stmt.body,
          line: stmt.line,
          column: stmt.column,
        });
        break;
      case 'Struct':
        structs.set(stmt.name, stmt);
        break;
      case 'Enum': {
        const fields = new Map<string, Value>();
        let nextVal = 0;
        for (const m of stmt.members) {
          if (m.value) nextVal = expectNumber(evalExpr(m.value), 'enum', stmt.line, stmt.column);
          fields.set(m.name, nextVal);
          nextVal += 1;
        }
        currentScope().set(stmt.name, {
          value: { __nileType: 'object', typeName: stmt.name, fields, isEnum: true },
          isConst: true,
          updatedAtLine: stmt.line,
        });
        break;
      }
      case 'Let': {
        let finalVal: Value;
        if (stmt.ctorArgs !== undefined && stmt.ctorArgs !== null) {
          const argVals = stmt.ctorArgs.map((a) => evalExpr(a));
          const base = (stmt.typeAnnotation ?? '').split('<')[0];
          if (structs.has(base)) {
            finalVal = constructObject(base, argVals, stmt.line, stmt.column);
          } else if (base === 'vector' || base === 'deque' || base === 'list' || base === 'array') {
            const count = Math.max(0, Math.trunc(expectNumber(argVals[0] ?? 0, base, stmt.line, stmt.column)));
            const fillVal = argVals.length >= 2 ? argVals[1] : 0;
            finalVal = Array.from({ length: Math.min(count, MAX_LOOP_ITERATIONS) }, () => fillVal);
          } else if (base === 'pair') {
            const fields = new Map<string, Value>([['first', argVals[0] ?? 0], ['second', argVals[1] ?? 0]]);
            finalVal = { __nileType: 'object', typeName: 'pair', fields, isPair: true };
          } else if (base === 'string') {
            finalVal = argVals.length >= 2 && typeof argVals[0] === 'number'
              ? formatValue(argVals[1]).repeat(Math.max(0, Math.trunc(argVals[0])))
              : formatValue(argVals[0] ?? '');
          } else {
            finalVal = argVals[0] ?? defaultValueForType(stmt.typeAnnotation);
          }
        } else if (stmt.value !== null) {
          const rawVal = evalExpr(stmt.value);
          finalVal = coerceInitValue(rawVal, stmt.typeAnnotation, stmt.line, stmt.column, stmt.name);
        } else if (stmt.typeAnnotation && structs.has(stmt.typeAnnotation)) {
          finalVal = constructObject(stmt.typeAnnotation, [], stmt.line, stmt.column);
        } else {
          finalVal = defaultValueForType(stmt.typeAnnotation);
        }

        const existing = currentScope().get(stmt.name);
        if (existing && existing.isConst && stmt.isConst) {
          throw makeError(lines, 'Runtime', stmt.line, stmt.column, `Constant "${stmt.name}" is already defined.`, 'Choose a different name or use "let".');
        }
        currentScope().set(stmt.name, {
          value: finalVal,
          isConst: stmt.isConst,
          typeAnnotation: stmt.typeAnnotation,
          updatedAtLine: stmt.line,
        });
        break;
      }
      case 'Assign':
        assignVariable(stmt.name, stmt.op, stmt.value, stmt.line, stmt.column);
        break;
      case 'Delete': {
        if (stmt.target) {
          const slot = lookupSlot(stmt.target);
          if (slot && !slot.isConst) {
            slot.value = null;
            slot.updatedAtLine = stmt.line;
          }
        }
        break;
      }
      case 'MemberAssign': {
        const target = evalExpr(stmt.target);
        if (!isNileObject(target)) throw makeError(lines, 'Runtime', stmt.line, stmt.column, 'Can only assign fields on a struct or class object.', 'Example: let p = Point(1, 2); p.x = 5');
        if (target.isEnum) throw makeError(lines, 'Runtime', stmt.line, stmt.column, `Cannot modify enum "${target.typeName}".`, 'Enum values are constants.');
        const rhs = evalExpr(stmt.value);
        const cur = target.fields.get(stmt.property) ?? 0;
        target.fields.set(stmt.property, applyCompoundOp(stmt.op, cur, rhs, stmt.line, stmt.column));
        break;
      }
      case 'MemberUpdate': {
        const target = evalExpr(stmt.target);
        if (!isNileObject(target) || target.isEnum) throw makeError(lines, 'Runtime', stmt.line, stmt.column, 'Can only increment/decrement numeric fields on a struct or class object.', 'Example: p.x++');
        const cur = expectNumber(target.fields.get(stmt.property) ?? 0, stmt.op, stmt.line, stmt.column);
        target.fields.set(stmt.property, stmt.op === '++' ? cur + 1 : cur - 1);
        break;
      }
      case 'IndexAssign': {
        const target = evalExpr(stmt.target);
        const rawKey = evalExpr(stmt.index);
        const rhs = evalExpr(stmt.value);
        if (isNileMap(target)) {
          const k = makeKey(rawKey);
          const cur = target.entries.get(k)?.value ?? 0;
          target.entries.set(k, { key: rawKey, value: applyCompoundOp(stmt.op, cur, rhs, stmt.line, stmt.column) });
          break;
        }
        const idx = expectNumber(rawKey, '[]=', stmt.line, stmt.column);
        if (!Array.isArray(target)) throw makeError(lines, 'Runtime', stmt.line, stmt.column, 'Can only assign elements inside an array or map.', 'Example: let nums = [1, 2]; nums[0] = 9');
        if (!Number.isInteger(idx) || idx < 0 || idx >= target.length) throw makeError(lines, 'Runtime', stmt.line, stmt.column, `Index ${idx} is out of bounds for array of length ${target.length}.`, `Use an index between 0 and ${Math.max(0, target.length - 1)}, or push_back() to add items.`);
        target[idx] = applyCompoundOp(stmt.op, target[idx], rhs, stmt.line, stmt.column);
        break;
      }
      case 'IndexUpdate': {
        const target = evalExpr(stmt.target);
        const rawKey = evalExpr(stmt.index);
        const delta = stmt.op === '++' ? 1 : -1;
        if (isNileMap(target)) {
          const k = makeKey(rawKey);
          const cur = expectNumber(target.entries.get(k)?.value ?? 0, stmt.op, stmt.line, stmt.column);
          target.entries.set(k, { key: rawKey, value: cur + delta });
          break;
        }
        const idx = expectNumber(rawKey, stmt.op, stmt.line, stmt.column);
        if (!Array.isArray(target) || idx < 0 || idx >= target.length) throw makeError(lines, 'Runtime', stmt.line, stmt.column, `Index ${idx} is out of bounds.`, 'Use a valid index.');
        target[idx] = expectNumber(target[idx], stmt.op, stmt.line, stmt.column) + delta;
        break;
      }
      case 'Update': {
        const slot = lookupSlot(stmt.name);
        if (!slot) {
          const activeThis = thisStack[thisStack.length - 1];
          if (activeThis && activeThis.fields.has(stmt.name)) {
            const num = expectNumber(activeThis.fields.get(stmt.name)!, stmt.op, stmt.line, stmt.column);
            activeThis.fields.set(stmt.name, stmt.op === '++' ? num + 1 : num - 1);
            break;
          }
          throw makeError(lines, 'Runtime', stmt.line, stmt.column, `Variable "${stmt.name}" has not been declared yet.`, `Declare it first with: let ${stmt.name} = 0`);
        }
        if (slot.isConst) throw makeError(lines, 'Runtime', stmt.line, stmt.column, `Cannot change "${stmt.name}" because it was declared with "const".`, 'Use "let" instead of "const" for counters.');
        const num = expectNumber(slot.value, stmt.op, stmt.line, stmt.column);
        slot.value = stmt.op === '++' ? num + 1 : num - 1;
        slot.updatedAtLine = stmt.line;
        break;
      }
      case 'ExprStmt':
        evalExpr(stmt.expression);
        break;
      case 'Say':
        flushCout();
        printLine(stmt.expressions.map((e) => formatValue(evalExpr(e))).join(' '));
        break;
      case 'Cout': {
        for (const part of stmt.parts) {
          if (part === 'endl') {
            printLine(coutBuffer);
            coutBuffer = '';
          } else {
            const text = formatValue(evalExpr(part));
            const segments = text.split('\n');
            coutBuffer += segments[0];
            for (let idx = 1; idx < segments.length; idx++) {
              printLine(coutBuffer);
              coutBuffer = segments[idx];
            }
          }
        }
        break;
      }
      case 'Cin': {
        for (const target of stmt.targets) {
          const raw = readCinToken();
          if (target.kind === 'Variable') {
            const slot = lookupSlot(target.name);
            if (!slot) throw makeError(lines, 'Runtime', stmt.line, stmt.column, `Variable "${target.name}" has not been declared yet.`, `Declare it before cin >> ${target.name}.`);
            if (slot.isConst) throw makeError(lines, 'Runtime', stmt.line, stmt.column, `Cannot read into constant "${target.name}".`, 'Use a mutable variable.');
            if (slot.typeAnnotation === 'int' || slot.typeAnnotation === 'double' || slot.typeAnnotation === 'float' || slot.typeAnnotation === 'long') {
              slot.value = raw === '' ? 0 : Number(raw);
            } else if (slot.typeAnnotation === 'bool') {
              slot.value = raw === 'true' || raw === '1';
            } else {
              slot.value = raw;
            }
            slot.updatedAtLine = stmt.line;
          }
        }
        break;
      }
      case 'Clear':
        coutBuffer = '';
        output.length = 0;
        outputTruncated = false;
        break;
      case 'Assert': {
        const passed = isTruthy(evalExpr(stmt.condition));
        if (!passed) {
          const customMsg = stmt.message ? formatValue(evalExpr(stmt.message)) : 'Assertion failed.';
          throw makeError(lines, 'Runtime', stmt.line, stmt.column, customMsg, 'Check your logic or update the assert condition so it evaluates to true.');
        }
        break;
      }
      case 'Swap': {
        const leftSlot = lookupSlot(stmt.left);
        if (!leftSlot) throw makeError(lines, 'Runtime', stmt.line, stmt.column, `Variable "${stmt.left}" is not declared yet.`, `Declare it with: let ${stmt.left} = ...`);
        const rightSlot = lookupSlot(stmt.right);
        if (!rightSlot) throw makeError(lines, 'Runtime', stmt.line, stmt.column, `Variable "${stmt.right}" is not declared yet.`, `Declare it with: let ${stmt.right} = ...`);
        if (leftSlot.isConst || rightSlot.isConst) {
          const constName = leftSlot.isConst ? stmt.left : stmt.right;
          throw makeError(lines, 'Runtime', stmt.line, stmt.column, `Cannot swap constant "${constName}".`, 'Declare both variables with let (or a type like int) so they can change.');
        }
        const nextLeft = enforceType(stmt.left, rightSlot.value, leftSlot.typeAnnotation, stmt.line, stmt.column);
        const nextRight = enforceType(stmt.right, leftSlot.value, rightSlot.typeAnnotation, stmt.line, stmt.column);
        leftSlot.value = nextLeft;
        rightSlot.value = nextRight;
        leftSlot.updatedAtLine = stmt.line;
        rightSlot.updatedAtLine = stmt.line;
        break;
      }
      case 'Stop':
        flushCout();
        if (stmt.message) printLine(formatValue(evalExpr(stmt.message)));
        throw new ExitSignal();
      case 'Throw': {
        const val = stmt.value ? evalExpr(stmt.value) : lastThrownValue;
        lastThrownValue = val;
        throw new ThrowSignal(val);
      }
      case 'TryCatch': {
        try {
          execBlock(stmt.tryBody);
        } catch (err) {
          if (err instanceof ThrowSignal || err instanceof MyLangError) {
            const errVal: Value = err instanceof ThrowSignal ? err.value : err.message;
            lastThrownValue = errVal;
            const catchScope = new Map<string, EnvSlot>();
            if (stmt.catchVar) {
              catchScope.set(stmt.catchVar, { value: errVal, isConst: false, updatedAtLine: stmt.line });
            }
            scopes.push(catchScope);
            try {
              execBlock(stmt.catchBody);
            } finally {
              scopes.pop();
            }
          } else {
            throw err;
          }
        }
        break;
      }
      case 'Return': {
        if (callDepth === 0) throw makeError(lines, 'Runtime', stmt.line, stmt.column, '"return" can only be used inside a function (fn).', 'Wrap your code inside fn myFunc() { ... } or int main() { ... }.');
        throw new ReturnSignal(stmt.value ? evalExpr(stmt.value) : 0);
      }
      case 'Break':
        if (loopDepth === 0 && switchDepth === 0) throw makeError(lines, 'Runtime', stmt.line, stmt.column, '"break" can only be used inside a loop or switch.', 'Place "break" inside a repeat, while, do, for, or switch block.');
        throw new BreakSignal();
      case 'Continue':
        if (loopDepth === 0) throw makeError(lines, 'Runtime', stmt.line, stmt.column, '"continue" can only be used inside a loop.', 'Place "continue" inside a repeat, while, do, or for loop.');
        throw new ContinueSignal();
      case 'Repeat': {
        const rawCount = evalExpr(stmt.count);
        if (typeof rawCount !== 'number' || Number.isNaN(rawCount) || !Number.isFinite(rawCount)) throw makeError(lines, 'Runtime', stmt.line, stmt.column, `Loop count must be a number, but got "${formatValue(rawCount)}".`, 'Example: repeat 5 times');
        if (rawCount < 0) throw makeError(lines, 'Runtime', stmt.line, stmt.column, `Loop count cannot be negative (${rawCount}).`, 'Use 0 or a positive whole number.');
        if (!Number.isInteger(rawCount)) throw makeError(lines, 'Runtime', stmt.line, stmt.column, `Loop count must be a whole number, but got ${rawCount}.`, `Try ${Math.floor(rawCount)} instead.`);
        if (rawCount > MAX_LOOP_ITERATIONS) throw makeError(lines, 'Runtime', stmt.line, stmt.column, `Loop count ${rawCount.toLocaleString()} exceeds the safety limit of ${MAX_LOOP_ITERATIONS.toLocaleString()}.`, `Lower the repeat count to ${MAX_LOOP_ITERATIONS.toLocaleString()} or less.`);
        loopDepth += 1;
        try {
          for (let i = 0; i < rawCount; i++) {
            totalIterations += 1;
            if (totalIterations > MAX_TOTAL_ITERATIONS) throw makeError(lines, 'Runtime', stmt.line, stmt.column, `Total loop iterations exceeded the safety limit of ${MAX_TOTAL_ITERATIONS.toLocaleString()}.`, 'Reduce loop counts so the program finishes quickly.');
            try {
              execBlock(stmt.body);
            } catch (sig) {
              if (sig instanceof BreakSignal) break;
              if (sig instanceof ContinueSignal) continue;
              throw sig;
            }
          }
        } finally {
          loopDepth -= 1;
        }
        break;
      }
      case 'While': {
        loopDepth += 1;
        try {
          while (isTruthy(evalExpr(stmt.condition))) {
            totalIterations += 1;
            if (totalIterations > MAX_TOTAL_ITERATIONS) throw makeError(lines, 'Runtime', stmt.line, stmt.column, `Loop stopped after reaching the safety limit of ${MAX_TOTAL_ITERATIONS.toLocaleString()} iterations.`, 'Check that your "while" condition eventually becomes false.');
            try {
              execBlock(stmt.body);
            } catch (sig) {
              if (sig instanceof BreakSignal) break;
              if (sig instanceof ContinueSignal) continue;
              throw sig;
            }
          }
        } finally {
          loopDepth -= 1;
        }
        break;
      }
      case 'DoWhile': {
        loopDepth += 1;
        try {
          do {
            totalIterations += 1;
            if (totalIterations > MAX_TOTAL_ITERATIONS) throw makeError(lines, 'Runtime', stmt.line, stmt.column, `Loop stopped after reaching the safety limit of ${MAX_TOTAL_ITERATIONS.toLocaleString()} iterations.`, 'Check that your "do ... while" condition eventually becomes false.');
            try {
              execBlock(stmt.body);
            } catch (sig) {
              if (sig instanceof BreakSignal) break;
              if (sig instanceof ContinueSignal) continue;
              throw sig;
            }
          } while (isTruthy(evalExpr(stmt.condition)));
        } finally {
          loopDepth -= 1;
        }
        break;
      }
      case 'For': {
        if (stmt.init) execStmt(stmt.init);
        loopDepth += 1;
        try {
          while (stmt.condition === null || isTruthy(evalExpr(stmt.condition))) {
            totalIterations += 1;
            if (totalIterations > MAX_TOTAL_ITERATIONS) throw makeError(lines, 'Runtime', stmt.line, stmt.column, `Loop stopped after reaching the safety limit of ${MAX_TOTAL_ITERATIONS.toLocaleString()} iterations.`, 'Make sure your "for" loop condition eventually becomes false.');
            try {
              execBlock(stmt.body);
            } catch (sig) {
              if (sig instanceof BreakSignal) break;
              if (sig instanceof ContinueSignal) {
                if (stmt.update) execStmt(stmt.update);
                continue;
              }
              throw sig;
            }
            if (stmt.update) execStmt(stmt.update);
          }
        } finally {
          loopDepth -= 1;
        }
        break;
      }
      case 'ForRange': {
        const iterable = evalExpr(stmt.iterable);
        const items: Value[] = Array.isArray(iterable)
          ? iterable
          : typeof iterable === 'string'
            ? Array.from(iterable)
            : isNileSet(iterable)
              ? Array.from(iterable.entries.values())
              : isNileMap(iterable)
                ? Array.from(iterable.entries.values(), (e) => {
                    const fields = new Map<string, Value>([['first', e.key], ['second', e.value]]);
                    return { __nileType: 'object', typeName: 'pair', fields, isPair: true } as NileObject;
                  })
                : (() => {
                    throw makeError(lines, 'Runtime', stmt.line, stmt.column, 'Range-based "for (auto x : target)" requires an array, vector, map, set, or string.', 'Example: for (auto n : {1, 2, 3}) { cout << n << endl; }');
                  })();
        loopDepth += 1;
        try {
          for (const item of items) {
            totalIterations += 1;
            if (totalIterations > MAX_TOTAL_ITERATIONS) throw makeError(lines, 'Runtime', stmt.line, stmt.column, `Loop stopped after reaching the safety limit of ${MAX_TOTAL_ITERATIONS.toLocaleString()} iterations.`, 'Reduce the size of your loop.');
            if (stmt.destructured && stmt.destructured.length >= 2) {
              if (isNileObject(item) && item.isPair) {
                currentScope().set(stmt.destructured[0], { value: item.fields.get('first') ?? 0, isConst: false, updatedAtLine: stmt.line });
                currentScope().set(stmt.destructured[1], { value: item.fields.get('second') ?? 0, isConst: false, updatedAtLine: stmt.line });
              } else if (Array.isArray(item)) {
                stmt.destructured.forEach((n, idx) => {
                  currentScope().set(n, { value: item[idx] ?? 0, isConst: false, updatedAtLine: stmt.line });
                });
              }
            } else {
              currentScope().set(stmt.itemName, { value: item, isConst: false, updatedAtLine: stmt.line });
            }
            try {
              execBlock(stmt.body);
            } catch (sig) {
              if (sig instanceof BreakSignal) break;
              if (sig instanceof ContinueSignal) continue;
              throw sig;
            }
          }
        } finally {
          loopDepth -= 1;
        }
        break;
      }
      case 'Switch': {
        const disc = evalExpr(stmt.discriminant);
        let startIdx = -1;
        let defaultIdx = -1;
        for (let idx = 0; idx < stmt.cases.length; idx++) {
          const c = stmt.cases[idx];
          if (c.match === null) {
            if (defaultIdx === -1) defaultIdx = idx;
          } else if (evalExpr(c.match) === disc) {
            startIdx = idx;
            break;
          }
        }
        if (startIdx === -1) startIdx = defaultIdx;
        if (startIdx !== -1) {
          switchDepth += 1;
          try {
            for (let idx = startIdx; idx < stmt.cases.length; idx++) {
              execBlock(stmt.cases[idx].body);
            }
          } catch (sig) {
            if (!(sig instanceof BreakSignal)) throw sig;
          } finally {
            switchDepth -= 1;
          }
        }
        break;
      }
      case 'If': {
        if (isTruthy(evalExpr(stmt.condition))) execBlock(stmt.consequent);
        else if (stmt.alternate) execBlock(stmt.alternate);
        break;
      }
    }
  };

  const execBlock = (stmts: Statement[]): void => {
    for (const stmt of stmts) execStmt(stmt);
  };

  try {
    const tokens = tokenize(source);
    const ast = parse(tokens, source);
    execBlock(ast);

    // Auto-invoke C++ `int main()` entry point if defined and no explicit call ran
    const mainFn = functions.get('main')?.[0];
    const hasExplicitMainCall = ast.some(
      (s) => s.kind === 'ExprStmt' && s.expression.kind === 'Call' && s.expression.callee === 'main',
    );
    if (mainFn && !hasExplicitMainCall) {
      invokeFunction(mainFn, mainFn.params.length === 0 ? [] : mainFn.params.map(() => 0), mainFn.line, mainFn.column);
    }

    return finish(true, null);
  } catch (err) {
    if (err instanceof ExitSignal) {
      return finish(true, null);
    }
    if (err instanceof ThrowSignal) {
      return finish(false, {
        phase: 'Runtime',
        message: `Uncaught exception: ${formatValue(err.value)}`,
        hint: 'Wrap code that throws in a try { ... } catch (e) { ... } block.',
        line: 1,
        column: 1,
        sourceLine: getSourceLine(lines, 1),
      });
    }
    if (err instanceof MyLangError) {
      return finish(false, err.toInfo());
    }
    return finish(false, {
      phase: 'Runtime',
      message: err instanceof Error ? err.message : 'An unexpected error occurred.',
      hint: 'Check your code for typos and try running it again.',
      line: 1,
      column: 1,
      sourceLine: getSourceLine(lines, 1),
    });
  }
}
