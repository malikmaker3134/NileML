/**
 * Pure C++ core helpers for NileML: numeric literal parsing, printf formatting,
 * math/character utilities, and standard constant definitions.
 */

export const CPP_CONSTANTS: Record<string, number> = {
  M_PI: Math.PI,
  M_E: Math.E,
  M_SQRT2: Math.SQRT2,
  M_LN2: Math.LN2,
  M_LN10: Math.LN10,
  INT_MAX: 2147483647,
  INT_MIN: -2147483648,
  UINT_MAX: 4294967295,
  LONG_MAX: 9007199254740991,
  LONG_MIN: -9007199254740991,
  RAND_MAX: 32767,
  EXIT_SUCCESS: 0,
  EXIT_FAILURE: 1,
  npos: -1,
};

export const CPP_TYPE_MODIFIERS = new Set([
  'unsigned',
  'signed',
  'short',
  'long',
  'static',
  'constexpr',
  'inline',
  'extern',
  'mutable',
  'volatile',
  'register',
  'virtual',
  'explicit',
]);

export const CPP_BASE_TYPES = new Set([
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
  'int8_t',
  'int16_t',
  'int32_t',
  'int64_t',
  'uint8_t',
  'uint16_t',
  'uint32_t',
  'uint64_t',
]);

export const CPP_CONTAINER_TYPES = new Set([
  'vector',
  'map',
  'unordered_map',
  'set',
  'unordered_set',
  'pair',
  'deque',
  'list',
  'stack',
  'queue',
  'array',
  'string_view',
]);

export const CPP_EXCEPTION_TYPES = new Set([
  'exception',
  'runtime_error',
  'logic_error',
  'invalid_argument',
  'out_of_range',
  'overflow_error',
  'underflow_error',
  'domain_error',
  'range_error',
  'length_error',
]);

export function normalizeCppNumber(raw: string): number {
  const cleaned = raw.replace(/'/g, '');
  if (/^0[xX]/.test(cleaned)) return parseInt(cleaned.replace(/[uUlL]+$/, '').slice(2), 16);
  if (/^0[bB]/.test(cleaned)) return parseInt(cleaned.replace(/[uUlL]+$/, '').slice(2), 2);
  if (/^0[oO]/.test(cleaned)) return parseInt(cleaned.replace(/[uUlL]+$/, '').slice(2), 8);
  return Number(cleaned.replace(/[uUlLfF]+$/, ''));
}

export function cppGcd(a: number, b: number): number {
  let x = Math.abs(Math.trunc(a));
  let y = Math.abs(Math.trunc(b));
  while (y !== 0) {
    const t = y;
    y = x % y;
    x = t;
  }
  return x;
}

export function cppLcm(a: number, b: number): number {
  if (a === 0 || b === 0) return 0;
  return Math.abs(Math.trunc(a) * Math.trunc(b)) / cppGcd(a, b);
}

export function formatPrintf(
  fmt: string,
  args: Array<number | string | boolean | null>,
  stringify: (v: number | string | boolean | null) => string,
): string {
  let argIdx = 0;
  return fmt.replace(
    /%([+\- 0]*)(\d*)(?:\.(\d+))?(?:hh|h|ll|l|z|L)?([diuoxXfFeEgGcsbp%])/g,
    (match, flags: string, widthStr: string, precStr: string | undefined, spec: string) => {
      if (spec === '%') return '%';
      const rawVal = argIdx < args.length ? args[argIdx++] : '';
      const width = widthStr ? parseInt(widthStr, 10) : 0;
      const prec = precStr !== undefined ? parseInt(precStr, 10) : undefined;
      const leftAlign = flags.includes('-');
      const zeroPad = flags.includes('0') && !leftAlign;
      const showPlus = flags.includes('+');

      let out = '';
      switch (spec) {
        case 'd':
        case 'i': {
          const n = Math.trunc(Number(rawVal) || 0);
          out = (n >= 0 && showPlus ? '+' : '') + String(n);
          break;
        }
        case 'u': {
          const n = Math.max(0, Math.trunc(Number(rawVal) || 0));
          out = String(n);
          break;
        }
        case 'x':
          out = Math.trunc(Number(rawVal) || 0).toString(16);
          break;
        case 'X':
          out = Math.trunc(Number(rawVal) || 0).toString(16).toUpperCase();
          break;
        case 'o':
          out = Math.trunc(Number(rawVal) || 0).toString(8);
          break;
        case 'b':
          out = Math.trunc(Number(rawVal) || 0).toString(2);
          break;
        case 'f':
        case 'F': {
          const n = Number(rawVal) || 0;
          const fixed = n.toFixed(prec ?? 6);
          out = n >= 0 && showPlus ? `+${fixed}` : fixed;
          break;
        }
        case 'e':
        case 'E': {
          const n = Number(rawVal) || 0;
          const exp = n.toExponential(prec ?? 6);
          out = spec === 'E' ? exp.toUpperCase() : exp;
          break;
        }
        case 'g':
        case 'G': {
          const n = Number(rawVal) || 0;
          const g = prec !== undefined ? n.toPrecision(Math.max(1, prec)) : String(parseFloat(n.toPrecision(6)));
          out = spec === 'G' ? g.toUpperCase() : g;
          break;
        }
        case 'c': {
          if (typeof rawVal === 'number') out = String.fromCharCode(rawVal);
          else out = stringify(rawVal).charAt(0);
          break;
        }
        case 's': {
          out = stringify(rawVal);
          if (prec !== undefined) out = out.slice(0, prec);
          break;
        }
        case 'p': {
          out = rawVal === null ? '0x0' : `0x${Math.abs(Math.trunc(Number(rawVal) || 0)).toString(16)}`;
          break;
        }
        default:
          return match;
      }

      if (width > out.length) {
        const padChar = zeroPad && !'sc%'.includes(spec) ? '0' : ' ';
        const padding = padChar.repeat(width - out.length);
        if (zeroPad && (out.startsWith('-') || out.startsWith('+'))) {
          out = out[0] + padding + out.slice(1);
        } else {
          out = leftAlign ? out + padding : padding + out;
        }
      }
      return out;
    },
  );
}

export function cppTypeByteSize(typeName: string): number {
  switch (typeName) {
    case 'bool':
    case 'char':
    case 'int8_t':
    case 'uint8_t':
      return 1;
    case 'short':
    case 'int16_t':
    case 'uint16_t':
      return 2;
    case 'int':
    case 'float':
    case 'int32_t':
    case 'uint32_t':
    case 'unsigned':
    case 'signed':
      return 4;
    case 'double':
    case 'long':
    case 'int64_t':
    case 'uint64_t':
    case 'size_t':
      return 8;
    case 'string':
      return 32;
    default:
      return 8;
  }
}

export function createSeededRng(seed: number): () => number {
  let state = Math.trunc(seed) >>> 0;
  if (state === 0) state = 1;
  return () => {
    state = (Math.imul(state, 1103515245) + 12345) & 0x7fffffff;
    return state % 32768;
  };
}
