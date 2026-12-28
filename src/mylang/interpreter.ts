/**
 * Pure tokenizer, recursive-descent parser, and tree-walking interpreter
 * for the NileML (.nml) programming language.
 */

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
  | 'ASSIGN'
  | 'COMPOUND_ASSIGN'
  | 'INC_DEC'
  | 'STREAM_OUT'
  | 'QUESTION'
  | 'COLON'
  | 'DOT'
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
  methods?: Map<string, Extract<Statement, { kind: 'Function' }>>;
  isEnum?: boolean;
}

export type Value = number | string | boolean | Value[] | NileObject;

export type VarTypeAnnotation = 'int' | 'double' | 'string' | 'bool';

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
  | '||';

export type Expr =
  | { kind: 'NumberLiteral'; value: number; line: number; column: number }
  | { kind: 'StringLiteral'; value: string; line: number; column: number }
  | { kind: 'BoolLiteral'; value: boolean; line: number; column: number }
  | { kind: 'ArrayLiteral'; elements: Expr[]; line: number; column: number }
  | { kind: 'Variable'; name: string; line: number; column: number }
  | { kind: 'This'; line: number; column: number }
  | { kind: 'Unary'; op: '+' | '-' | '!'; operand: Expr; line: number; column: number }
  | { kind: 'Binary'; op: BinaryOp; left: Expr; right: Expr; line: number; column: number }
  | {
      kind: 'Ternary';
      condition: Expr;
      consequent: Expr;
      alternate: Expr;
      line: number;
      column: number;
    }
  | { kind: 'Call'; callee: string; args: Expr[]; line: number; column: number }
  | { kind: 'Member'; target: Expr; property: string; line: number; column: number }
  | {
      kind: 'MethodCall';
      target: Expr;
      method: string;
      args: Expr[];
      line: number;
      column: number;
    }
  | { kind: 'Index'; target: Expr; index: Expr; line: number; column: number };

export interface SwitchCase {
  match: Expr | null; // null represents default:
  body: Statement[];
  line: number;
  column: number;
}

export interface StructFieldDef {
  name: string;
  defaultValue: Expr | null;
}

export type Statement =
  | {
      kind: 'Let';
      name: string;
      value: Expr;
      isConst: boolean;
      typeAnnotation?: VarTypeAnnotation;
      line: number;
      column: number;
    }
  | {
      kind: 'Assign';
      name: string;
      op: '=' | '+=' | '-=' | '*=' | '/=' | '%=';
      value: Expr;
      line: number;
      column: number;
    }
  | {
      kind: 'MemberAssign';
      target: Expr;
      property: string;
      op: '=' | '+=' | '-=' | '*=' | '/=' | '%=';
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
  | { kind: 'IndexAssign'; target: Expr; index: Expr; value: Expr; line: number; column: number }
  | { kind: 'Update'; name: string; op: '++' | '--'; line: number; column: number }
  | { kind: 'ExprStmt'; expression: Expr; line: number; column: number }
  | { kind: 'Say'; expression: Expr; line: number; column: number }
  | { kind: 'Cout'; parts: Array<Expr | 'endl'>; line: number; column: number }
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
      fields: StructFieldDef[];
      methods: Array<Extract<Statement, { kind: 'Function' }>>;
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
      params: string[];
      body: Statement[];
      line: number;
      column: number;
    }
  | { kind: 'Return'; value: Expr | null; line: number; column: number }
  | { kind: 'Break'; line: number; column: number }
  | { kind: 'Continue'; line: number; column: number };

export interface VariableEntry {
  name: string;
  value: Value;
  type: 'number' | 'string' | 'boolean' | 'array' | 'object' | 'enum';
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
  'let',
  'const',
  'int',
  'double',
  'string',
  'bool',
  'say',
  'cout',
  'endl',
  'repeat',
  'times',
  'while',
  'do',
  'for',
  'if',
  'then',
  'else',
  'end',
  'switch',
  'case',
  'default',
  'struct',
  'class',
  'enum',
  'this',
  'fn',
  'return',
  'break',
  'continue',
  'true',
  'false',
]);

const TYPE_ANNOTATIONS = new Set<VarTypeAnnotation>(['int', 'double', 'string', 'bool']);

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
  return typeof val === 'object' && val !== null && !Array.isArray(val) && val.__nileType === 'object';
}

/**
 * Formats a runtime value for printing in the output console.
 */
export function formatValue(value: Value): string {
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) return String(value);
    if (Number.isInteger(value)) return String(value);
    return String(parseFloat(value.toPrecision(12)));
  }
  if (Array.isArray(value)) {
    return `[${value.map((item) => formatValue(item)).join(', ')}]`;
  }
  if (isNileObject(value)) {
    const pairs: string[] = [];
    for (const [k, v] of value.fields.entries()) {
      pairs.push(`${k}: ${formatValue(v)}`);
    }
    return `${value.typeName} { ${pairs.join(', ')} }`;
  }
  return String(value);
}

/**
 * Phase 1: Tokenizer (Lexer)
 */
export function tokenize(source: string): Token[] {
  const normalized = source.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  const lines = normalized.split('\n');
  const tokens: Token[] = [];
  let inBlockComment = false;
  let blockCommentStartLine = 1;
  let blockCommentStartCol = 1;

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

    let lineHasTokens = false;

    while (i < rawLine.length) {
      if (inBlockComment) {
        const endIdx = rawLine.indexOf('*/', i);
        if (endIdx === -1) {
          i = rawLine.length;
          break;
        }
        inBlockComment = false;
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
        inBlockComment = true;
        blockCommentStartLine = lineNum;
        blockCommentStartCol = i + 1;
        i += 2;
        continue;
      }

      const col = i + 1;
      lineHasTokens = true;

      // String literal ("..." or '...')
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
        tokens.push({ type: 'STRING', value, line: lineNum, column: col, indent });
        continue;
      }

      // Number literal
      if (/[0-9]/.test(ch) || (ch === '.' && /[0-9]/.test(rawLine[i + 1] || ''))) {
        let numStr = '';
        let hasDot = false;
        while (i < rawLine.length && /[0-9.]/.test(rawLine[i])) {
          if (rawLine[i] === '.') {
            if (hasDot) {
              throw makeError(
                lines,
                'Syntax',
                lineNum,
                i + 1,
                'This number has more than one decimal point.',
                'Remove the extra "." so the number looks like 3.14.',
              );
            }
            hasDot = true;
          }
          numStr += rawLine[i];
          i += 1;
        }
        if (numStr.endsWith('.')) {
          throw makeError(
            lines,
            'Syntax',
            lineNum,
            col,
            `Incomplete decimal number "${numStr}".`,
            `Add digits after the decimal point, like ${numStr}0, or remove the dot.`,
          );
        }
        tokens.push({ type: 'NUMBER', value: numStr, line: lineNum, column: col, indent });
        continue;
      }

      // Identifiers and keywords
      if (/[a-zA-Z_]/.test(ch)) {
        let ident = '';
        while (i < rawLine.length && /[a-zA-Z0-9_]/.test(rawLine[i])) {
          ident += rawLine[i];
          i += 1;
        }
        const type: TokenType = KEYWORDS.has(ident) ? 'KEYWORD' : 'IDENTIFIER';
        tokens.push({ type, value: ident, line: lineNum, column: col, indent });
        continue;
      }

      // Two-character operators
      const twoChar = rawLine.slice(i, i + 2);
      if (twoChar === '<<') {
        tokens.push({ type: 'STREAM_OUT', value: twoChar, line: lineNum, column: col, indent });
        i += 2;
        continue;
      }

      if (twoChar === '==' || twoChar === '!=' || twoChar === '>=' || twoChar === '<=') {
        tokens.push({ type: 'COMPARE', value: twoChar, line: lineNum, column: col, indent });
        i += 2;
        continue;
      }

      if (twoChar === '&&' || twoChar === '||') {
        tokens.push({ type: 'LOGICAL', value: twoChar, line: lineNum, column: col, indent });
        i += 2;
        continue;
      }

      if (twoChar === '++' || twoChar === '--') {
        tokens.push({ type: 'INC_DEC', value: twoChar, line: lineNum, column: col, indent });
        i += 2;
        continue;
      }

      if (
        twoChar === '+=' ||
        twoChar === '-=' ||
        twoChar === '*=' ||
        twoChar === '/=' ||
        twoChar === '%='
      ) {
        tokens.push({ type: 'COMPOUND_ASSIGN', value: twoChar, line: lineNum, column: col, indent });
        i += 2;
        continue;
      }

      if (ch === '=') {
        tokens.push({ type: 'ASSIGN', value: ch, line: lineNum, column: col, indent });
        i += 1;
        continue;
      }

      if (ch === '>' || ch === '<') {
        tokens.push({ type: 'COMPARE', value: ch, line: lineNum, column: col, indent });
        i += 1;
        continue;
      }

      if (ch === '!') {
        tokens.push({ type: 'LOGICAL', value: ch, line: lineNum, column: col, indent });
        i += 1;
        continue;
      }

      if (ch === '+' || ch === '-' || ch === '*' || ch === '/' || ch === '%') {
        tokens.push({ type: 'OPERATOR', value: ch, line: lineNum, column: col, indent });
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
        tokens.push({ type: singleMap[ch], value: ch, line: lineNum, column: col, indent });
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

    if (lineHasTokens) {
      tokens.push({ type: 'NEWLINE', value: '\n', line: lineNum, column: rawLine.length + 1, indent });
    }
  }

  if (inBlockComment) {
    throw makeError(
      lines,
      'Syntax',
      blockCommentStartLine,
      blockCommentStartCol,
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
 * Phase 2: Recursive-Descent Parser
 */
export function parse(tokens: Token[], source: string): Statement[] {
  const lines = source.replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n');
  let pos = 0;

  const peek = (offset = 0): Token => tokens[Math.min(pos + offset, tokens.length - 1)];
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

  const parseProgram = (): Statement[] => {
    const statements: Statement[] = [];
    skipSeparators();
    while (!isAtEnd()) {
      const tok = peek();
      if (tok.type === 'KEYWORD' && tok.value === 'end') {
        throw makeError(
          lines,
          'Syntax',
          tok.line,
          tok.column,
          'Found an extra "end" with no matching block.',
          'Remove this "end" or add a matching block above it.',
        );
      }
      if (tok.type === 'RBRACE') {
        throw makeError(
          lines,
          'Syntax',
          tok.line,
          tok.column,
          'Found an extra "}" with no matching "{".',
          'Remove this "}" or add a matching "{" above it.',
        );
      }
      if (tok.type === 'KEYWORD' && tok.value === 'else') {
        throw makeError(
          lines,
          'Syntax',
          tok.line,
          tok.column,
          'Found "else" without a matching "if" above it.',
          'An "else" block can only appear inside an "if" statement.',
        );
      }
      statements.push(parseStatement());
      skipSeparators();
    }
    return statements;
  };

  const parseStatement = (): Statement => {
    skipSeparators();
    const tok = peek();

    // Prefix ++i / --i statement
    if (tok.type === 'INC_DEC' && peek(1).type === 'IDENTIFIER') {
      const opTok = advance();
      const id = advance();
      expectEndOfLine(`"${opTok.value}${id.value}"`);
      return {
        kind: 'Update',
        name: id.value,
        op: opTok.value as '++' | '--',
        line: opTok.line,
        column: opTok.column,
      };
    }

    if (tok.type === 'KEYWORD') {
      if (tok.value === 'let') return parseLet(false, false, undefined);
      if (tok.value === 'const') {
        // Support C++-style `const int MAX = 10` as well as `const MAX = 10`
        const next = peek(1);
        if (next.type === 'KEYWORD' && TYPE_ANNOTATIONS.has(next.value as VarTypeAnnotation)) {
          advance(); // consume 'const'
          const typeTok = advance();
          return parseLet(true, false, typeTok.value as VarTypeAnnotation, true);
        }
        return parseLet(true, false, undefined);
      }
      if (TYPE_ANNOTATIONS.has(tok.value as VarTypeAnnotation)) {
        const typeTok = advance();
        return parseLet(false, false, typeTok.value as VarTypeAnnotation, true);
      }
      if (tok.value === 'say') return parseSay();
      if (tok.value === 'cout') return parseCout();
      if (tok.value === 'repeat') return parseRepeat();
      if (tok.value === 'while') return parseWhile();
      if (tok.value === 'do') return parseDoWhile();
      if (tok.value === 'for') return parseFor();
      if (tok.value === 'if') return parseIf();
      if (tok.value === 'switch') return parseSwitch();
      if (tok.value === 'struct' || tok.value === 'class') return parseStruct();
      if (tok.value === 'enum') return parseEnum();
      if (tok.value === 'fn') return parseFunction();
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
      if (tok.value === 'this') {
        const lhs = parsePostfix();
        if (lhs.kind === 'Member' && peek().type === 'INC_DEC') {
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
        if (lhs.kind === 'Member' && (peek().type === 'ASSIGN' || peek().type === 'COMPOUND_ASSIGN')) {
          const opTok = advance();
          const value = parseExpression();
          expectEndOfLine('member assignment');
          return {
            kind: 'MemberAssign',
            target: lhs.target,
            property: lhs.property,
            op: opTok.value as '=' | '+=' | '-=' | '*=' | '/=' | '%=',
            value,
            line: tok.line,
            column: tok.column,
          };
        }
        expectEndOfLine('expression');
        return { kind: 'ExprStmt', expression: lhs, line: tok.line, column: tok.column };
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
          op: opTok.value as '=' | '+=' | '-=' | '*=' | '/=' | '%=',
          value,
          line: id.line,
          column: id.column,
        };
      }

      if (next.type === 'LPAREN' || next.type === 'LBRACKET' || next.type === 'DOT') {
        const lhs = parsePostfix();
        if (lhs.kind === 'Index' && peek().type === 'ASSIGN') {
          advance();
          const value = parseExpression();
          expectEndOfLine('array assignment');
          return {
            kind: 'IndexAssign',
            target: lhs.target,
            index: lhs.index,
            value,
            line: tok.line,
            column: tok.column,
          };
        }
        if (lhs.kind === 'Member' && peek().type === 'INC_DEC') {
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
        if (lhs.kind === 'Member' && (peek().type === 'ASSIGN' || peek().type === 'COMPOUND_ASSIGN')) {
          const opTok = advance();
          const value = parseExpression();
          expectEndOfLine('member assignment');
          return {
            kind: 'MemberAssign',
            target: lhs.target,
            property: lhs.property,
            op: opTok.value as '=' | '+=' | '-=' | '*=' | '/=' | '%=',
            value,
            line: tok.line,
            column: tok.column,
          };
        }
        expectEndOfLine('expression');
        return { kind: 'ExprStmt', expression: lhs, line: tok.line, column: tok.column };
      }

      const suggestion = findClosestName(tok.value, [
        'let',
        'const',
        'int',
        'double',
        'string',
        'bool',
        'say',
        'cout',
        'repeat',
        'while',
        'do',
        'for',
        'if',
        'switch',
        'struct',
        'class',
        'enum',
        'fn',
        'return',
        'break',
        'continue',
      ]);
      throw makeError(
        lines,
        'Syntax',
        tok.line,
        tok.column,
        `Unknown command "${tok.value}".`,
        suggestion
          ? `Did you mean "${suggestion}"?`
          : 'Try let, const, int, say, cout, for, while, do, if, switch, struct, enum, or fn.',
      );
    }

    throw makeError(
      lines,
      'Syntax',
      tok.line,
      tok.column,
      `Could not understand "${tok.value || 'this line'}".`,
      'Start a line with a command like let, say, cout, if, for, while, switch, struct, or fn.',
    );
  };

  const parseLet = (
    isConst: boolean,
    allowNoEol = false,
    typeAnnotation?: VarTypeAnnotation,
    alreadyConsumedKeyword = false,
  ): Statement => {
    const kw = alreadyConsumedKeyword ? peek(-1) : advance();
    const nameTok = peek();

    if (nameTok.type === 'NEWLINE' || nameTok.type === 'EOF') {
      throw makeError(
        lines,
        'Syntax',
        kw.line,
        kw.column,
        `Incomplete "${kw.value}" statement — missing variable name.`,
        `Try writing: ${kw.value} score = 10`,
      );
    }

    if (nameTok.type === 'KEYWORD') {
      throw makeError(
        lines,
        'Syntax',
        nameTok.line,
        nameTok.column,
        `"${nameTok.value}" is a reserved keyword and cannot be used as a variable name.`,
        'Choose a different name like "score", "hero", or "count".',
      );
    }

    if (nameTok.type !== 'IDENTIFIER') {
      throw makeError(
        lines,
        'Syntax',
        nameTok.line,
        nameTok.column,
        `"${nameTok.value}" is not a valid variable name.`,
        'Variable names must start with a letter or underscore (e.g. score, playerName).',
      );
    }

    advance();

    const eqTok = peek();
    if (eqTok.type === 'COMPARE' && eqTok.value === '==') {
      throw makeError(
        lines,
        'Syntax',
        eqTok.line,
        eqTok.column,
        `Use a single "=" to assign a value with "${kw.value}".`,
        `Change "==" to "=": ${kw.value} ${nameTok.value} = ...`,
      );
    }

    if (eqTok.type !== 'ASSIGN') {
      throw makeError(
        lines,
        'Syntax',
        eqTok.line,
        eqTok.column,
        `Expected "=" after variable name "${nameTok.value}".`,
        `Write: ${kw.value} ${nameTok.value} = 10`,
      );
    }

    advance();

    if (peek().type === 'NEWLINE' || peek().type === 'EOF' || peek().type === 'SEMICOLON') {
      throw makeError(
        lines,
        'Syntax',
        eqTok.line,
        eqTok.column,
        `Missing a value after "${kw.value} ${nameTok.value} =".`,
        `Give "${nameTok.value}" a value, like: ${kw.value} ${nameTok.value} = 0`,
      );
    }

    const value = parseExpression();
    if (!allowNoEol) {
      expectEndOfLine(`"${kw.value} ${nameTok.value}"`);
    }
    return {
      kind: 'Let',
      name: nameTok.value,
      value,
      isConst,
      typeAnnotation,
      line: kw.line,
      column: kw.column,
    };
  };

  const parseSay = (): Statement => {
    const kw = advance();
    if (peek().type === 'NEWLINE' || peek().type === 'EOF' || peek().type === 'SEMICOLON') {
      throw makeError(
        lines,
        'Syntax',
        kw.line,
        kw.column,
        'Nothing to print after "say".',
        'Add text, a number, or a variable after "say". Example: say "Hello world!"',
      );
    }
    const expression = parseExpression();
    expectEndOfLine('"say"');
    return { kind: 'Say', expression, line: kw.line, column: kw.column };
  };

  const parseCout = (): Statement => {
    const kw = advance(); // consume 'cout'
    if (peek().type !== 'STREAM_OUT') {
      throw makeError(
        lines,
        'Syntax',
        peek().line,
        peek().column,
        'Expected "<<" after "cout".',
        'Example: cout << "Hello " << name << endl',
      );
    }
    const parts: Array<Expr | 'endl'> = [];
    while (peek().type === 'STREAM_OUT') {
      advance(); // consume '<<'
      if (peek().type === 'KEYWORD' && peek().value === 'endl') {
        advance();
        parts.push('endl');
      } else {
        parts.push(parseExpression());
      }
    }
    expectEndOfLine('"cout"');
    return { kind: 'Cout', parts, line: kw.line, column: kw.column };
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
      throw makeError(
        lines,
        'Syntax',
        nameTok.line,
        nameTok.column,
        'Expected a function name after "fn".',
        'Example: fn add(a, b) { return a + b }',
      );
    }
    advance();

    if (peek().type !== 'LPAREN') {
      throw makeError(
        lines,
        'Syntax',
        peek().line,
        peek().column,
        `Expected "(" after function name "${nameTok.value}".`,
        `Example: fn ${nameTok.value}()`,
      );
    }
    advance();

    const params: string[] = [];
    if (peek().type !== 'RPAREN') {
      while (true) {
        if (
          peek().type === 'KEYWORD' &&
          TYPE_ANNOTATIONS.has(peek().value as VarTypeAnnotation)
        ) {
          advance();
        }
        const paramTok = peek();
        if (paramTok.type !== 'IDENTIFIER') {
          throw makeError(
            lines,
            'Syntax',
            paramTok.line,
            paramTok.column,
            'Expected a parameter name inside the parentheses.',
            `Example: fn ${nameTok.value}(a, b)`,
          );
        }
        advance();
        params.push(paramTok.value);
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
        `Expected ")" after parameters for "${nameTok.value}".`,
        `Separate parameters with commas: fn ${nameTok.value}(a, b)`,
      );
    }
    advance();

    const body =
      peek().type === 'LBRACE'
        ? parseBraceBlock(`function "${nameTok.value}"`, kw)
        : parseEndBlock(`function "${nameTok.value}"`, kw);

    return {
      kind: 'Function',
      name: nameTok.value,
      params,
      body,
      line: kw.line,
      column: kw.column,
    };
  };

  const parseStruct = (): Statement => {
    const kw = advance(); // consume 'struct' or 'class'
    const nameTok = peek();
    if (nameTok.type !== 'IDENTIFIER') {
      throw makeError(
        lines,
        'Syntax',
        nameTok.line,
        nameTok.column,
        `Expected a name after "${kw.value}".`,
        `Example: ${kw.value} Point { x; y }`,
      );
    }
    advance();

    const useBraces = peek().type === 'LBRACE';
    if (useBraces) advance();

    const fields: StructFieldDef[] = [];
    const methods: Array<Extract<Statement, { kind: 'Function' }>> = [];
    skipSeparators();

    while (!isAtEnd()) {
      const tok = peek();
      if (useBraces && tok.type === 'RBRACE') {
        advance();
        if (peek().type === 'SEMICOLON') advance();
        return { kind: 'Struct', name: nameTok.value, fields, methods, line: kw.line, column: kw.column };
      }
      if (!useBraces && tok.type === 'KEYWORD' && tok.value === 'end') {
        advance();
        expectEndOfLine('"end"');
        return { kind: 'Struct', name: nameTok.value, fields, methods, line: kw.line, column: kw.column };
      }

      if (tok.type === 'KEYWORD' && tok.value === 'fn') {
        methods.push(parseFunction() as Extract<Statement, { kind: 'Function' }>);
        skipSeparators();
        continue;
      }

      // Allow optional `let` or type annotation (`int x = 0`) in struct body
      if (
        tok.type === 'KEYWORD' &&
        (tok.value === 'let' || TYPE_ANNOTATIONS.has(tok.value as VarTypeAnnotation))
      ) {
        advance();
      }

      const fieldTok = peek();
      if (fieldTok.type !== 'IDENTIFIER') {
        throw makeError(
          lines,
          'Syntax',
          fieldTok.line,
          fieldTok.column,
          `Expected a field name or "fn" method inside "${nameTok.value}".`,
          'Example: struct Point { x; y }',
        );
      }
      advance();

      let defaultValue: Expr | null = null;
      if (peek().type === 'ASSIGN') {
        advance();
        defaultValue = parseExpression();
      }
      fields.push({ name: fieldTok.value, defaultValue });
      if (peek().type === 'COMMA') advance();
      skipSeparators();
    }

    throw makeError(
      lines,
      'Syntax',
      kw.line,
      kw.column,
      `The ${kw.value} "${nameTok.value}" is missing its closing ${useBraces ? '"}"' : '"end"'}.`,
      `Close the definition with ${useBraces ? '}' : 'end'}.`,
    );
  };

  const parseEnum = (): Statement => {
    const kw = advance(); // consume 'enum'
    const nameTok = peek();
    if (nameTok.type !== 'IDENTIFIER') {
      throw makeError(
        lines,
        'Syntax',
        nameTok.line,
        nameTok.column,
        'Expected a name after "enum".',
        'Example: enum Color { RED, GREEN, BLUE }',
      );
    }
    advance();

    if (peek().type !== 'LBRACE') {
      throw makeError(
        lines,
        'Syntax',
        peek().line,
        peek().column,
        `Expected "{" after enum "${nameTok.value}".`,
        `Example: enum ${nameTok.value} { ONE, TWO }`,
      );
    }
    advance();

    const members: Array<{ name: string; value: Expr | null }> = [];
    skipSeparators();
    while (!isAtEnd() && peek().type !== 'RBRACE') {
      const mTok = peek();
      if (mTok.type !== 'IDENTIFIER') {
        throw makeError(
          lines,
          'Syntax',
          mTok.line,
          mTok.column,
          `Expected an enum member name inside "${nameTok.value}".`,
          'Example: enum Direction { NORTH, SOUTH, EAST, WEST }',
        );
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
      throw makeError(
        lines,
        'Syntax',
        kw.line,
        kw.column,
        `Enum "${nameTok.value}" is missing its closing "}".`,
        'Add "}" at the end of the enum list.',
      );
    }
    advance();
    if (peek().type === 'SEMICOLON') advance();
    return { kind: 'Enum', name: nameTok.value, members, line: kw.line, column: kw.column };
  };

  const parseRepeat = (): Statement => {
    const kw = advance();
    const headerIndent = kw.indent;

    if (peek().type === 'NEWLINE' || peek().type === 'EOF') {
      throw makeError(
        lines,
        'Syntax',
        kw.line,
        kw.column,
        'Incomplete "repeat" loop — missing count.',
        'Example: repeat 5 times',
      );
    }

    const count = parseExpression();
    const timesTok = peek();

    if (timesTok.type !== 'KEYWORD' || timesTok.value !== 'times') {
      throw makeError(
        lines,
        'Syntax',
        timesTok.line,
        timesTok.column,
        'Missing "times" keyword in your "repeat" loop.',
        'Write the loop header like: repeat 3 times',
      );
    }
    advance();

    if (peek().type === 'LBRACE') {
      return {
        kind: 'Repeat',
        count,
        body: parseBraceBlock('"repeat" loop', kw),
        line: kw.line,
        column: kw.column,
      };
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
        throw makeError(
          lines,
          'Syntax',
          kw.line,
          kw.column,
          `This "repeat" loop on line ${kw.line} is missing its closing "end".`,
          'Add "end" or wrap the body in curly braces { ... }.',
        );
      }
      return { kind: 'Repeat', count, body, line: kw.line, column: kw.column };
    }

    skipNewlines();
    const body: Statement[] = [];

    if (isAtEnd()) {
      throw makeError(
        lines,
        'Syntax',
        kw.line,
        kw.column,
        `Empty "repeat" loop on line ${kw.line}.`,
        'Add indented commands below it, or close it with "end".',
      );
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
          throw makeError(
            lines,
            'Syntax',
            nextTok.line,
            nextTok.column,
            'Unexpected indented "end" inside "repeat" loop.',
            'Line up "end" with the start of the "repeat" line, or remove it if using indentation.',
          );
        }
        if (nextTok.type === 'KEYWORD' && nextTok.value === 'else') {
          throw makeError(
            lines,
            'Syntax',
            nextTok.line,
            nextTok.column,
            'Found "else" inside a "repeat" loop with no matching "if".',
            '"else" can only be used with an "if" statement.',
          );
        }
        body.push(parseStatement());
      }
    } else {
      return {
        kind: 'Repeat',
        count,
        body: parseEndBlock('"repeat" loop', kw),
        line: kw.line,
        column: kw.column,
      };
    }

    return { kind: 'Repeat', count, body, line: kw.line, column: kw.column };
  };

  const parseWhile = (): Statement => {
    const kw = advance();
    if (peek().type === 'NEWLINE' || peek().type === 'EOF') {
      throw makeError(
        lines,
        'Syntax',
        kw.line,
        kw.column,
        'Incomplete "while" loop — missing condition.',
        'Example: while (count > 0) { count-- }',
      );
    }

    const condition = parseExpression();
    if (peek().type === 'KEYWORD' && peek().value === 'then') advance();

    const body =
      peek().type === 'LBRACE'
        ? parseBraceBlock('"while" loop', kw)
        : parseEndBlock('"while" loop', kw);

    return { kind: 'While', condition, body, line: kw.line, column: kw.column };
  };

  const parseDoWhile = (): Statement => {
    const kw = advance(); // consume 'do'
    if (peek().type !== 'LBRACE') {
      throw makeError(
        lines,
        'Syntax',
        peek().line,
        peek().column,
        'Expected "{" after "do".',
        'Example: do { count++ } while (count < 3)',
      );
    }
    const body = parseBraceBlock('"do" loop', kw);
    skipNewlines();
    if (peek().type !== 'KEYWORD' || peek().value !== 'while') {
      throw makeError(
        lines,
        'Syntax',
        peek().line,
        peek().column,
        'Expected "while" after the closing "}" of a "do" loop.',
        'Example: do { count++ } while (count < 3)',
      );
    }
    advance(); // consume 'while'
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
      return {
        kind: 'Update',
        name: id.value,
        op: opTok.value as '++' | '--',
        line: opTok.line,
        column: opTok.column,
      };
    }
    if (tok.type === 'KEYWORD' && tok.value === 'let') return parseLet(false, true, undefined);
    if (tok.type === 'KEYWORD' && TYPE_ANNOTATIONS.has(tok.value as VarTypeAnnotation)) {
      const typeTok = advance();
      return parseLet(false, true, typeTok.value as VarTypeAnnotation, true);
    }
    if (tok.type === 'IDENTIFIER') {
      const next = peek(1);
      if (next.type === 'INC_DEC') {
        const id = advance();
        const opTok = advance();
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
        const value = parseExpression();
        return {
          kind: 'Assign',
          name: id.value,
          op: opTok.value as '=' | '+=' | '-=' | '*=' | '/=' | '%=',
          value,
          line: id.line,
          column: id.column,
        };
      }
    }
    throw makeError(
      lines,
      'Syntax',
      tok.line,
      tok.column,
      `Invalid statement inside "for" header near "${tok.value}".`,
      'Example: for (let i = 0; i < 5; i++) or for (let item : arr)',
    );
  };

  const parseFor = (): Statement => {
    const kw = advance();
    const hasParen = peek().type === 'LPAREN';
    if (hasParen) advance();

    // Check for range-based for loop: for (let item : arr) / for (const item : arr) / for (int x : arr)
    const look0 = peek(0);
    const look1 = peek(1);
    const look2 = peek(2);
    const isRangeWithDecl =
      look0.type === 'KEYWORD' &&
      (look0.value === 'let' || look0.value === 'const' || TYPE_ANNOTATIONS.has(look0.value as VarTypeAnnotation)) &&
      look1.type === 'IDENTIFIER' &&
      look2.type === 'COLON';
    const isRangeBare = look0.type === 'IDENTIFIER' && look1.type === 'COLON';

    if (isRangeWithDecl || isRangeBare) {
      if (isRangeWithDecl) advance();
      const itemTok = advance();
      advance(); // consume ':'
      const iterable = parseExpression();
      if (hasParen) {
        if (peek().type !== 'RPAREN') {
          throw makeError(lines, 'Syntax', peek().line, peek().column, 'Missing closing ")" in range-based "for" loop.', 'Example: for (let item : items) { say item }');
        }
        advance();
      }
      const body =
        peek().type === 'LBRACE'
          ? parseBraceBlock('"for" loop', kw)
          : parseEndBlock('"for" loop', kw);
      return { kind: 'ForRange', itemName: itemTok.value, iterable, body, line: kw.line, column: kw.column };
    }

    const init = parseForClauseStmt();
    if (peek().type !== 'SEMICOLON') {
      throw makeError(
        lines,
        'Syntax',
        peek().line,
        peek().column,
        'Expected ";" after the first part of the "for" loop.',
        'Example: for (let i = 0; i < 5; i++)',
      );
    }
    advance();

    const condition = peek().type === 'SEMICOLON' ? null : parseExpression();
    if (peek().type !== 'SEMICOLON') {
      throw makeError(
        lines,
        'Syntax',
        peek().line,
        peek().column,
        'Expected ";" after the condition in the "for" loop.',
        'Example: for (let i = 0; i < 5; i++)',
      );
    }
    advance();

    const update = parseForClauseStmt();

    if (hasParen) {
      if (peek().type !== 'RPAREN') {
        throw makeError(
          lines,
          'Syntax',
          peek().line,
          peek().column,
          'Missing closing ")" in "for" loop header.',
          'Example: for (let i = 0; i < 5; i++)',
        );
      }
      advance();
    }

    const body =
      peek().type === 'LBRACE'
        ? parseBraceBlock('"for" loop', kw)
        : parseEndBlock('"for" loop', kw);

    return { kind: 'For', init, condition, update, body, line: kw.line, column: kw.column };
  };

  const parseSwitch = (): Statement => {
    const kw = advance(); // consume 'switch'
    const discriminant = parseExpression();
    if (peek().type !== 'LBRACE') {
      throw makeError(
        lines,
        'Syntax',
        peek().line,
        peek().column,
        'Expected "{" after switch expression.',
        'Example: switch (x) { case 1: say "One"; break; default: say "Other" }',
      );
    }
    advance(); // consume '{'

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
        throw makeError(
          lines,
          'Syntax',
          tok.line,
          tok.column,
          `Expected "case" or "default" inside switch block, found "${tok.value}".`,
          'Start each branch with case <value>: or default:',
        );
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
      throw makeError(
        lines,
        'Syntax',
        kw.line,
        kw.column,
        'Incomplete "if" statement — missing condition.',
        'Example: if score > 10 then',
      );
    }

    const condition = parseExpression();
    const thenTok = peek();

    if (thenTok.type === 'ASSIGN') {
      throw makeError(
        lines,
        'Syntax',
        thenTok.line,
        thenTok.column,
        'Use "==" to compare two values in an "if" condition.',
        'Single "=" is only for assignments. Example: if score == 10 then',
      );
    }

    if (
      thenTok.type === 'LBRACE' ||
      (thenTok.type === 'KEYWORD' && thenTok.value === 'then' && peek(1).type === 'LBRACE')
    ) {
      if (thenTok.type === 'KEYWORD') advance();
      const consequent = parseBraceBlock('"if"', kw);
      let alternate: Statement[] | null = null;
      skipNewlines();
      if (peek().type === 'KEYWORD' && peek().value === 'else') {
        advance();
        if (peek().type === 'KEYWORD' && peek().value === 'if') {
          alternate = [parseIf()];
        } else if (peek().type === 'LBRACE') {
          alternate = parseBraceBlock('"else"', kw);
        } else {
          throw makeError(
            lines,
            'Syntax',
            peek().line,
            peek().column,
            'Expected "{" or "if" after "else".',
            'Match brace style: else { ... } or else if (cond) { ... }',
          );
        }
      }
      return { kind: 'If', condition, consequent, alternate, line: kw.line, column: kw.column };
    }

    if (thenTok.type !== 'KEYWORD' || thenTok.value !== 'then') {
      throw makeError(
        lines,
        'Syntax',
        thenTok.line,
        thenTok.column,
        'Missing "then" (or "{") after your "if" condition.',
        'Write: if score > 10 then ... end   or   if (score > 10) { ... }',
      );
    }
    advance();

    const consequent: Statement[] = [];
    let alternate: Statement[] | null = null;
    let inElse = false;

    skipSeparators();

    while (true) {
      if (isAtEnd()) {
        throw makeError(
          lines,
          'Syntax',
          kw.line,
          kw.column,
          `The "if" statement starting on line ${kw.line} is missing its closing "end".`,
          'Add "end" on a new line after the "if" (or "else") commands.',
        );
      }

      const nextTok = peek();

      if (nextTok.type === 'KEYWORD' && nextTok.value === 'end') {
        advance();
        expectEndOfLine('"end"');
        break;
      }

      if (nextTok.type === 'KEYWORD' && nextTok.value === 'else') {
        if (inElse) {
          throw makeError(
            lines,
            'Syntax',
            nextTok.line,
            nextTok.column,
            'This "if" statement already has an "else" block.',
            'Remove the duplicate "else" or use "else if".',
          );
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
      if (inElse && alternate) {
        alternate.push(stmt);
      } else {
        consequent.push(stmt);
      }
      skipSeparators();
    }

    return { kind: 'If', condition, consequent, alternate, line: kw.line, column: kw.column };
  };

  // Expressions (lowest -> highest precedence)
  const parseExpression = (): Expr => parseTernary();

  const parseTernary = (): Expr => {
    const cond = parseOr();
    if (peek().type === 'QUESTION') {
      const qTok = advance();
      const consequent = parseTernary();
      if (peek().type !== 'COLON') {
        throw makeError(
          lines,
          'Syntax',
          qTok.line,
          qTok.column,
          'Ternary "? :" expression is missing its ":".',
          'Example: score >= 50 ? "Pass" : "Fail"',
        );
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
    let left = parseComparison();
    while (peek().type === 'LOGICAL' && peek().value === '&&') {
      const opTok = advance();
      const right = parseComparison();
      left = { kind: 'Binary', op: '&&', left, right, line: opTok.line, column: opTok.column };
    }
    return left;
  };

  const parseComparison = (): Expr => {
    let left = parseAdditive();

    while (true) {
      const tok = peek();
      if (tok.type === 'ASSIGN') {
        throw makeError(
          lines,
          'Syntax',
          tok.line,
          tok.column,
          'Use "==" to compare values instead of a single "=".',
          'Single "=" is for assignments. Example: if score == 10 then',
        );
      }
      if (tok.type !== 'COMPARE') break;
      const op = advance().value as '==' | '!=' | '>' | '<' | '>=' | '<=';
      if (peek().type === 'NEWLINE' || peek().type === 'EOF' || peek().value === 'then') {
        throw makeError(
          lines,
          'Syntax',
          tok.line,
          tok.column,
          `Missing value after "${op}".`,
          `Add a number, string, or variable on the right side of "${op}".`,
        );
      }
      const right = parseAdditive();
      left = { kind: 'Binary', op, left, right, line: tok.line, column: tok.column };
    }

    return left;
  };

  const parseAdditive = (): Expr => {
    let left = parseMultiplicative();
    while (peek().type === 'OPERATOR' && (peek().value === '+' || peek().value === '-')) {
      const opTok = advance();
      if (
        peek().type === 'NEWLINE' ||
        peek().type === 'EOF' ||
        peek().value === 'then' ||
        peek().value === 'times'
      ) {
        throw makeError(
          lines,
          'Syntax',
          opTok.line,
          opTok.column,
          `Missing value after "${opTok.value}".`,
          `Provide a value on the right side of "${opTok.value}", like 1 + 2.`,
        );
      }
      const right = parseMultiplicative();
      left = {
        kind: 'Binary',
        op: opTok.value as '+' | '-',
        left,
        right,
        line: opTok.line,
        column: opTok.column,
      };
    }
    return left;
  };

  const parseMultiplicative = (): Expr => {
    let left = parseUnary();
    while (
      peek().type === 'OPERATOR' &&
      (peek().value === '*' || peek().value === '/' || peek().value === '%')
    ) {
      const opTok = advance();
      if (
        peek().type === 'NEWLINE' ||
        peek().type === 'EOF' ||
        peek().value === 'then' ||
        peek().value === 'times'
      ) {
        throw makeError(
          lines,
          'Syntax',
          opTok.line,
          opTok.column,
          `Missing value after "${opTok.value}".`,
          `Provide a number on the right side of "${opTok.value}", like 4 * 2.`,
        );
      }
      const right = parseUnary();
      left = {
        kind: 'Binary',
        op: opTok.value as '*' | '/' | '%',
        left,
        right,
        line: opTok.line,
        column: opTok.column,
      };
    }
    return left;
  };

  const parseUnary = (): Expr => {
    if (peek().type === 'OPERATOR' && (peek().value === '-' || peek().value === '+')) {
      const opTok = advance();
      return {
        kind: 'Unary',
        op: opTok.value as '+' | '-',
        operand: parseUnary(),
        line: opTok.line,
        column: opTok.column,
      };
    }
    if (peek().type === 'LOGICAL' && peek().value === '!') {
      const opTok = advance();
      return {
        kind: 'Unary',
        op: '!',
        operand: parseUnary(),
        line: opTok.line,
        column: opTok.column,
      };
    }
    return parsePostfix();
  };

  const parseArgs = (ownerName: string, openTok: Token): Expr[] => {
    const args: Expr[] = [];
    if (peek().type !== 'RPAREN') {
      while (true) {
        args.push(parseExpression());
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
        openTok.line,
        openTok.column,
        `Missing closing ")" in call to "${ownerName}".`,
        `Separate arguments with commas: ${ownerName}(a, b)`,
      );
    }
    advance();
    return args;
  };

  const parsePostfix = (): Expr => {
    let expr = parsePrimary();
    while (true) {
      if (peek().type === 'LBRACKET') {
        const br = advance();
        const index = parseExpression();
        if (peek().type !== 'RBRACKET') {
          throw makeError(lines, 'Syntax', br.line, br.column, 'This "[" is missing its closing "]".', 'Example: nums[0]');
        }
        advance();
        expr = { kind: 'Index', target: expr, index, line: br.line, column: br.column };
        continue;
      }
      if (peek().type === 'DOT') {
        const dot = advance();
        const propTok = peek();
        if (propTok.type !== 'IDENTIFIER') {
          throw makeError(lines, 'Syntax', dot.line, dot.column, 'Expected a field or method name after ".".', 'Example: point.x or point.sum()');
        }
        advance();
        if (peek().type === 'LPAREN') {
          const openTok = advance();
          const args = parseArgs(propTok.value, openTok);
          expr = {
            kind: 'MethodCall',
            target: expr,
            method: propTok.value,
            args,
            line: propTok.line,
            column: propTok.column,
          };
        } else {
          expr = { kind: 'Member', target: expr, property: propTok.value, line: propTok.line, column: propTok.column };
        }
        continue;
      }
      break;
    }
    return expr;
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

    if (tok.type === 'KEYWORD' && tok.value === 'this') {
      advance();
      return { kind: 'This', line: tok.line, column: tok.column };
    }

    if (tok.type === 'LBRACKET') {
      advance();
      const elements: Expr[] = [];
      skipNewlines();
      if (peek().type !== 'RBRACKET') {
        while (true) {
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

    if (tok.type === 'IDENTIFIER') {
      advance();
      if (peek().type === 'LPAREN') {
        const openTok = advance();
        const args = parseArgs(tok.value, openTok);
        return { kind: 'Call', callee: tok.value, args, line: tok.line, column: tok.column };
      }
      return { kind: 'Variable', name: tok.value, line: tok.line, column: tok.column };
    }

    if (tok.type === 'LPAREN') {
      advance();
      if (peek().type === 'RPAREN') {
        throw makeError(lines, 'Syntax', tok.line, tok.column, 'Empty parentheses "()" are not valid.', 'Put an expression inside the parentheses, like (2 + 3) * 4.');
      }
      const inner = parseExpression();
      if (peek().type !== 'RPAREN') {
        throw makeError(lines, 'Syntax', tok.line, tok.column, 'This "(" is missing its closing ")".', 'Add a matching ")" to finish the grouped expression.');
      }
      advance();
      return inner;
    }

    throw makeError(
      lines,
      'Syntax',
      tok.line,
      tok.column,
      `Expected a value, but found "${tok.value || 'end of line'}".`,
      'A value can be a number, text, true/false, [array], variable, or function call.',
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

/**
 * Phase 3: Tree-Walking Interpreter
 */
export function runMyLang(source: string): RunResult {
  const startTime = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const normalized = source.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  const lines = normalized.split('\n');
  const output: string[] = [];

  const globalScope = new Map<string, EnvSlot>();
  const scopes: Array<Map<string, EnvSlot>> = [globalScope];
  const functions = new Map<string, Extract<Statement, { kind: 'Function' }>>();
  const structs = new Map<string, Extract<Statement, { kind: 'Struct' }>>();
  const thisStack: NileObject[] = [];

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
    return names;
  };

  const currentScope = (): Map<string, EnvSlot> => scopes[scopes.length - 1];

  const enforceType = (
    name: string,
    val: Value,
    ann: VarTypeAnnotation | undefined,
    line: number,
    col: number,
  ): Value => {
    if (!ann) return val;
    if (ann === 'int') {
      if (typeof val !== 'number' || Number.isNaN(val)) {
        throw makeError(lines, 'Runtime', line, col, `Type mismatch: "${name}" is an int, so it expects a whole number.`, 'Example: int count = 5');
      }
      return Math.trunc(val);
    }
    if (ann === 'double') {
      if (typeof val !== 'number' || Number.isNaN(val)) {
        throw makeError(lines, 'Runtime', line, col, `Type mismatch: "${name}" is a double, so it expects a number.`, 'Example: double price = 9.99');
      }
      return val;
    }
    if (ann === 'string') {
      if (typeof val !== 'string') {
        throw makeError(lines, 'Runtime', line, col, `Type mismatch: "${name}" is a string, so it expects text in quotes.`, 'Example: string name = "Alex"');
      }
      return val;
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
    for (const [name, entry] of globalScope.entries()) {
      const val = entry.value;
      variables.push({
        name,
        value: val,
        type: Array.isArray(val)
          ? 'array'
          : isNileObject(val)
            ? val.isEnum
              ? 'enum'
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
    if (typeof val === 'boolean') return val;
    if (typeof val === 'number') return val !== 0 && !Number.isNaN(val);
    if (Array.isArray(val)) return val.length > 0;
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
        `Cannot use "${op}" with ${Array.isArray(val) ? 'an array' : isNileObject(val) ? val.typeName : `"${val}"`}.`,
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
        throw makeError(lines, 'Runtime', line, col, 'len() works on arrays or text strings.', 'Example: len("hello")');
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
        if (args.length !== 1 || !Array.isArray(args[0])) throw makeError(lines, 'Runtime', line, col, 'sort() expects an array.', 'Example: sort(nums)');
        args[0].sort((a, b) => {
          if (typeof a === 'number' && typeof b === 'number') return a - b;
          return formatValue(a).localeCompare(formatValue(b));
        });
        return { handled: true, result: args[0] };
      }
      case 'reverse': {
        if (args.length !== 1 || !Array.isArray(args[0])) throw makeError(lines, 'Runtime', line, col, 'reverse() expects an array.', 'Example: reverse(nums)');
        args[0].reverse();
        return { handled: true, result: args[0] };
      }
      case 'contains': {
        if (args.length !== 2) throw makeError(lines, 'Runtime', line, col, 'contains() expects (listOrText, value).', 'Example: contains("NileML", "ML")');
        if (Array.isArray(args[0])) return { handled: true, result: args[0].includes(args[1]) };
        if (typeof args[0] === 'string') return { handled: true, result: args[0].includes(formatValue(args[1])) };
        throw makeError(lines, 'Runtime', line, col, 'contains() works on arrays or strings.', 'Example: contains(items, "gold")');
      }
      case 'toUpper':
        return { handled: true, result: formatValue(args[0] ?? '').toUpperCase() };
      case 'toLower':
        return { handled: true, result: formatValue(args[0] ?? '').toLowerCase() };
      case 'substr': {
        if (args.length < 2 || typeof args[0] !== 'string') {
          throw makeError(lines, 'Runtime', line, col, 'substr() expects (text, start, [length]).', 'Example: substr("NileML", 0, 4)');
        }
        const start = expectNumber(args[1], 'substr', line, col);
        const len = args.length >= 3 ? expectNumber(args[2], 'substr', line, col) : undefined;
        return {
          handled: true,
          result: len === undefined ? args[0].slice(start) : args[0].slice(start, start + len),
        };
      }
      case 'sqrt': {
        const n = expectNumber(args[0] ?? '', 'sqrt', line, col);
        if (n < 0) throw makeError(lines, 'Runtime', line, col, 'Cannot take sqrt() of a negative number.', 'Pass 0 or a positive number.');
        return { handled: true, result: Math.sqrt(n) };
      }
      case 'abs':
        return { handled: true, result: Math.abs(expectNumber(args[0] ?? '', 'abs', line, col)) };
      case 'floor':
        return { handled: true, result: Math.floor(expectNumber(args[0] ?? '', 'floor', line, col)) };
      case 'ceil':
        return { handled: true, result: Math.ceil(expectNumber(args[0] ?? '', 'ceil', line, col)) };
      case 'round':
        return { handled: true, result: Math.round(expectNumber(args[0] ?? '', 'round', line, col)) };
      case 'min':
        return { handled: true, result: Math.min(...args.map((a) => expectNumber(a, 'min', line, col))) };
      case 'max':
        return { handled: true, result: Math.max(...args.map((a) => expectNumber(a, 'max', line, col))) };
      case 'pow':
        if (args.length !== 2) throw makeError(lines, 'Runtime', line, col, 'pow() expects 2 numbers.', 'Example: pow(2, 8)');
        return { handled: true, result: Math.pow(expectNumber(args[0], 'pow', line, col), expectNumber(args[1], 'pow', line, col)) };
      case 'toNumber': {
        const v = Number(args[0]);
        if (Number.isNaN(v)) throw makeError(lines, 'Runtime', line, col, `Cannot convert "${formatValue(args[0] ?? '')}" to a number.`, 'Pass numeric text like "42".');
        return { handled: true, result: v };
      }
      case 'toText':
        return { handled: true, result: formatValue(args[0] ?? '') };
      default:
        return { handled: false, result: 0 };
    }
  };

  const applyBinaryMath = (
    op: '+' | '-' | '*' | '/' | '%',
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
    }
  };

  const invokeFunction = (
    fn: Extract<Statement, { kind: 'Function' }>,
    argValues: Value[],
    line: number,
    col: number,
    receiver?: NileObject,
  ): Value => {
    if (argValues.length !== fn.params.length) {
      throw makeError(
        lines,
        'Runtime',
        line,
        col,
        `Function "${fn.name}" expects ${fn.params.length} argument(s), but got ${argValues.length}.`,
        `Call it like: ${fn.name}(${fn.params.join(', ')})`,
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
      local.set(param, { value: argValues[idx], isConst: false, updatedAtLine: fn.line });
    });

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

  const evalExpr = (expr: Expr): Value => {
    switch (expr.kind) {
      case 'NumberLiteral':
      case 'StringLiteral':
      case 'BoolLiteral':
        return expr.value;
      case 'ArrayLiteral':
        return expr.elements.map((el) => evalExpr(el));
      case 'This': {
        if (thisStack.length === 0) {
          throw makeError(lines, 'Runtime', expr.line, expr.column, '"this" can only be used inside a struct or class method.', 'Define a method using fn inside a struct/class block.');
        }
        return thisStack[thisStack.length - 1];
      }
      case 'Variable': {
        const entry = lookupSlot(expr.name);
        if (!entry) {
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
        return entry.value;
      }
      case 'Unary': {
        const val = evalExpr(expr.operand);
        if (expr.op === '!') return !isTruthy(val);
        const num = expectNumber(val, expr.op, expr.line, expr.column);
        return expr.op === '-' ? -num : num;
      }
      case 'Ternary':
        return isTruthy(evalExpr(expr.condition))
          ? evalExpr(expr.consequent)
          : evalExpr(expr.alternate);
      case 'Member': {
        const target = evalExpr(expr.target);
        if (!isNileObject(target)) {
          throw makeError(lines, 'Runtime', expr.line, expr.column, `Cannot read property ".${expr.property}" on a non-object value.`, 'Dot access works on struct, class, and enum values.');
        }
        if (!target.fields.has(expr.property)) {
          const suggestion = findClosestName(expr.property, target.fields.keys());
          throw makeError(
            lines,
            'Runtime',
            expr.line,
            expr.column,
            `"${target.typeName}" has no field named "${expr.property}".`,
            suggestion ? `Did you mean "${suggestion}"?` : `Check the fields declared on ${target.typeName}.`,
          );
        }
        return target.fields.get(expr.property)!;
      }
      case 'MethodCall': {
        const target = evalExpr(expr.target);
        const args = expr.args.map((a) => evalExpr(a));
        if (!isNileObject(target) || !target.methods) {
          throw makeError(lines, 'Runtime', expr.line, expr.column, `Cannot call method ".${expr.method}()" on this value.`, 'Methods belong to struct or class instances.');
        }
        const method = target.methods.get(expr.method);
        if (!method) {
          const suggestion = findClosestName(expr.method, target.methods.keys());
          throw makeError(
            lines,
            'Runtime',
            expr.line,
            expr.column,
            `"${target.typeName}" has no method named "${expr.method}()".`,
            suggestion ? `Did you mean "${suggestion}()"?` : `Add fn ${expr.method}() inside ${target.typeName}.`,
          );
        }
        return invokeFunction(method, args, expr.line, expr.column, target);
      }
      case 'Index': {
        const target = evalExpr(expr.target);
        const idx = expectNumber(evalExpr(expr.index), '[]', expr.line, expr.column);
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
        throw makeError(lines, 'Runtime', expr.line, expr.column, 'Indexing "[ ]" only works on arrays or text strings.', 'Example: let items = [10, 20]; say items[0]');
      }
      case 'Call': {
        const argValues = expr.args.map((a) => evalExpr(a));
        const builtin = callBuiltin(expr.callee, argValues, expr.line, expr.column);
        if (builtin.handled) return builtin.result;

        // Struct / Class constructor call: Point(3, 4)
        const structDef = structs.get(expr.callee);
        if (structDef) {
          const fields = new Map<string, Value>();
          structDef.fields.forEach((field, idx) => {
            if (idx < argValues.length) {
              fields.set(field.name, argValues[idx]);
            } else if (field.defaultValue) {
              fields.set(field.name, evalExpr(field.defaultValue));
            } else {
              fields.set(field.name, 0);
            }
          });
          const methods = new Map<string, Extract<Statement, { kind: 'Function' }>>();
          for (const m of structDef.methods) methods.set(m.name, m);
          return { __nileType: 'object', typeName: structDef.name, fields, methods };
        }

        const fn = functions.get(expr.callee);
        if (!fn) {
          const allFns = [
            ...functions.keys(),
            ...structs.keys(),
            'len',
            'push',
            'pop',
            'sort',
            'reverse',
            'contains',
            'toUpper',
            'toLower',
            'substr',
            'sqrt',
            'abs',
            'floor',
            'ceil',
            'round',
            'min',
            'max',
            'pow',
            'toNumber',
            'toText',
          ];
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

        return invokeFunction(fn, argValues, expr.line, expr.column);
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
        }
      }
    }
  };

  const assignVariable = (
    name: string,
    op: '=' | '+=' | '-=' | '*=' | '/=' | '%=',
    valueExpr: Expr,
    line: number,
    col: number,
  ): void => {
    const slot = lookupSlot(name);
    if (!slot) {
      const suggestion = findClosestName(name, allVisibleNames());
      throw makeError(
        lines,
        'Runtime',
        line,
        col,
        `Variable "${name}" has not been declared yet.`,
        suggestion ? `Did you mean "${suggestion}"? Or declare it first with: let ${name} = 0` : `Declare it first with: let ${name} = 0`,
      );
    }
    if (slot.isConst) {
      throw makeError(lines, 'Runtime', line, col, `Cannot change "${name}" because it was declared with "const".`, 'Use "let" instead of "const" if this variable needs to change.');
    }
    const rhs = evalExpr(valueExpr);
    const nextVal =
      op === '=' ? rhs : applyBinaryMath(op[0] as '+' | '-' | '*' | '/' | '%', slot.value, rhs, line, col);
    slot.value = enforceType(name, nextVal, slot.typeAnnotation, line, col);
    slot.updatedAtLine = line;
  };

  const execStmt = (stmt: Statement): void => {
    statementsExecuted += 1;
    if (statementsExecuted > MAX_STATEMENTS) {
      throw makeError(
        lines,
        'Runtime',
        stmt.line,
        stmt.column,
        'Program stopped because it ran too many steps.',
        `NileML caps total execution at ${MAX_STATEMENTS.toLocaleString()} steps to prevent browser freezes.`,
      );
    }

    switch (stmt.kind) {
      case 'Function':
        functions.set(stmt.name, stmt);
        break;
      case 'Struct':
        structs.set(stmt.name, stmt);
        break;
      case 'Enum': {
        const fields = new Map<string, Value>();
        let nextVal = 0;
        for (const m of stmt.members) {
          if (m.value) {
            const evaluated = expectNumber(evalExpr(m.value), 'enum', stmt.line, stmt.column);
            nextVal = evaluated;
          }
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
        const rawVal = evalExpr(stmt.value);
        const existing = currentScope().get(stmt.name);
        if (existing && existing.isConst && stmt.isConst) {
          throw makeError(lines, 'Runtime', stmt.line, stmt.column, `Constant "${stmt.name}" is already defined.`, 'Choose a different name or use "let".');
        }
        const checkedVal = enforceType(stmt.name, rawVal, stmt.typeAnnotation, stmt.line, stmt.column);
        currentScope().set(stmt.name, {
          value: checkedVal,
          isConst: stmt.isConst,
          typeAnnotation: stmt.typeAnnotation,
          updatedAtLine: stmt.line,
        });
        break;
      }
      case 'Assign':
        assignVariable(stmt.name, stmt.op, stmt.value, stmt.line, stmt.column);
        break;
      case 'MemberAssign': {
        const target = evalExpr(stmt.target);
        if (!isNileObject(target)) {
          throw makeError(lines, 'Runtime', stmt.line, stmt.column, 'Can only assign fields on a struct or class object.', 'Example: let p = Point(1, 2); p.x = 5');
        }
        if (target.isEnum) {
          throw makeError(lines, 'Runtime', stmt.line, stmt.column, `Cannot modify enum "${target.typeName}".`, 'Enum values are constants.');
        }
        const rhs = evalExpr(stmt.value);
        const cur = target.fields.get(stmt.property) ?? 0;
        const nextVal =
          stmt.op === '=' ? rhs : applyBinaryMath(stmt.op[0] as '+' | '-' | '*' | '/' | '%', cur, rhs, stmt.line, stmt.column);
        target.fields.set(stmt.property, nextVal);
        break;
      }
      case 'MemberUpdate': {
        const target = evalExpr(stmt.target);
        if (!isNileObject(target) || target.isEnum) {
          throw makeError(lines, 'Runtime', stmt.line, stmt.column, 'Can only increment/decrement numeric fields on a struct or class object.', 'Example: p.x++');
        }
        const cur = expectNumber(target.fields.get(stmt.property) ?? 0, stmt.op, stmt.line, stmt.column);
        target.fields.set(stmt.property, stmt.op === '++' ? cur + 1 : cur - 1);
        break;
      }
      case 'IndexAssign': {
        const target = evalExpr(stmt.target);
        const idx = expectNumber(evalExpr(stmt.index), '[]=', stmt.line, stmt.column);
        if (!Array.isArray(target)) {
          throw makeError(lines, 'Runtime', stmt.line, stmt.column, 'Can only assign elements inside an array.', 'Example: let nums = [1, 2]; nums[0] = 9');
        }
        if (!Number.isInteger(idx) || idx < 0 || idx >= target.length) {
          throw makeError(lines, 'Runtime', stmt.line, stmt.column, `Index ${idx} is out of bounds for array of length ${target.length}.`, `Use an index between 0 and ${Math.max(0, target.length - 1)}, or push() to add items.`);
        }
        target[idx] = evalExpr(stmt.value);
        break;
      }
      case 'Update': {
        const slot = lookupSlot(stmt.name);
        if (!slot) throw makeError(lines, 'Runtime', stmt.line, stmt.column, `Variable "${stmt.name}" has not been declared yet.`, `Declare it first with: let ${stmt.name} = 0`);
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
        printLine(formatValue(evalExpr(stmt.expression)));
        break;
      case 'Cout': {
        for (const part of stmt.parts) {
          if (part === 'endl') {
            printLine(coutBuffer);
            coutBuffer = '';
          } else {
            coutBuffer += formatValue(evalExpr(part));
          }
        }
        break;
      }
      case 'Return': {
        if (callDepth === 0) throw makeError(lines, 'Runtime', stmt.line, stmt.column, '"return" can only be used inside a function (fn).', 'Wrap your code inside fn myFunc() { ... }.');
        throw new ReturnSignal(stmt.value ? evalExpr(stmt.value) : 0);
      }
      case 'Break':
        if (loopDepth === 0 && switchDepth === 0) {
          throw makeError(lines, 'Runtime', stmt.line, stmt.column, '"break" can only be used inside a loop or switch.', 'Place "break" inside a repeat, while, do, for, or switch block.');
        }
        throw new BreakSignal();
      case 'Continue':
        if (loopDepth === 0) throw makeError(lines, 'Runtime', stmt.line, stmt.column, '"continue" can only be used inside a loop.', 'Place "continue" inside a repeat, while, do, or for loop.');
        throw new ContinueSignal();
      case 'Repeat': {
        const rawCount = evalExpr(stmt.count);
        if (typeof rawCount !== 'number' || Number.isNaN(rawCount) || !Number.isFinite(rawCount)) {
          throw makeError(lines, 'Runtime', stmt.line, stmt.column, `Loop count must be a number, but got "${formatValue(rawCount)}".`, 'Example: repeat 5 times');
        }
        if (rawCount < 0) throw makeError(lines, 'Runtime', stmt.line, stmt.column, `Loop count cannot be negative (${rawCount}).`, 'Use 0 or a positive whole number.');
        if (!Number.isInteger(rawCount)) throw makeError(lines, 'Runtime', stmt.line, stmt.column, `Loop count must be a whole number, but got ${rawCount}.`, `Try ${Math.floor(rawCount)} instead.`);
        if (rawCount > MAX_LOOP_ITERATIONS) {
          throw makeError(lines, 'Runtime', stmt.line, stmt.column, `Loop count ${rawCount.toLocaleString()} exceeds the safety limit of ${MAX_LOOP_ITERATIONS.toLocaleString()}.`, `Lower the repeat count to ${MAX_LOOP_ITERATIONS.toLocaleString()} or less.`);
        }
        loopDepth += 1;
        try {
          for (let i = 0; i < rawCount; i++) {
            totalIterations += 1;
            if (totalIterations > MAX_TOTAL_ITERATIONS) {
              throw makeError(lines, 'Runtime', stmt.line, stmt.column, `Total loop iterations exceeded the safety limit of ${MAX_TOTAL_ITERATIONS.toLocaleString()}.`, 'Reduce loop counts so the program finishes quickly.');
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
      case 'While': {
        loopDepth += 1;
        try {
          while (isTruthy(evalExpr(stmt.condition))) {
            totalIterations += 1;
            if (totalIterations > MAX_TOTAL_ITERATIONS) {
              throw makeError(lines, 'Runtime', stmt.line, stmt.column, `Loop stopped after reaching the safety limit of ${MAX_TOTAL_ITERATIONS.toLocaleString()} iterations.`, 'Check that your "while" condition eventually becomes false.');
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
      case 'DoWhile': {
        loopDepth += 1;
        try {
          do {
            totalIterations += 1;
            if (totalIterations > MAX_TOTAL_ITERATIONS) {
              throw makeError(lines, 'Runtime', stmt.line, stmt.column, `Loop stopped after reaching the safety limit of ${MAX_TOTAL_ITERATIONS.toLocaleString()} iterations.`, 'Check that your "do ... while" condition eventually becomes false.');
            }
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
            if (totalIterations > MAX_TOTAL_ITERATIONS) {
              throw makeError(lines, 'Runtime', stmt.line, stmt.column, `Loop stopped after reaching the safety limit of ${MAX_TOTAL_ITERATIONS.toLocaleString()} iterations.`, 'Make sure your "for" loop condition eventually becomes false.');
            }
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
            : (() => {
                throw makeError(lines, 'Runtime', stmt.line, stmt.column, 'Range-based "for (let x : target)" requires an array or string.', 'Example: for (let n : [1, 2, 3]) { say n }');
              })();
        loopDepth += 1;
        try {
          for (const item of items) {
            totalIterations += 1;
            if (totalIterations > MAX_TOTAL_ITERATIONS) {
              throw makeError(lines, 'Runtime', stmt.line, stmt.column, `Loop stopped after reaching the safety limit of ${MAX_TOTAL_ITERATIONS.toLocaleString()} iterations.`, 'Reduce the size of your loop.');
            }
            currentScope().set(stmt.itemName, { value: item, isConst: false, updatedAtLine: stmt.line });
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
        if (isTruthy(evalExpr(stmt.condition))) {
          execBlock(stmt.consequent);
        } else if (stmt.alternate) {
          execBlock(stmt.alternate);
        }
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
    return finish(true, null);
  } catch (err) {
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
