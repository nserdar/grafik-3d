import type { ConstantNode, FunctionNode, MathNode, OperatorNode, SymbolNode } from 'mathjs';
import { ParseIssue } from './issues.ts';

/** Kullanıcı parametrelerinin değerleri: { a: 1.5, c: 2 }. */
export type Params = Readonly<Record<string, number>>;

/**
 * Derlenmiş ifadenin taşınabilir hali. Fonksiyonlar worker'a gönderilemez,
 * kaynak metni gönderilir ve orada `instantiate` ile yeniden kurulur.
 */
export interface CompiledSource {
  args: readonly string[];
  body: string;
  /** Gövdede `$p0, $p1…` olarak geçen parametre adları, sırasıyla. */
  params: readonly string[];
}

export type ScalarFn = (...argsThenParams: [...number[], Params]) => number;

/** math.js fonksiyonu → JS ifadesi. `a` derlenmiş argümanlardır. */
const FUNCTION_JS: Record<string, (a: string[]) => string> = {
  sin: (a) => `Math.sin(${a[0]})`,
  cos: (a) => `Math.cos(${a[0]})`,
  tan: (a) => `Math.tan(${a[0]})`,
  sec: (a) => `(1/Math.cos(${a[0]}))`,
  csc: (a) => `(1/Math.sin(${a[0]}))`,
  cot: (a) => `(1/Math.tan(${a[0]}))`,
  asin: (a) => `Math.asin(${a[0]})`,
  acos: (a) => `Math.acos(${a[0]})`,
  atan: (a) => `Math.atan(${a[0]})`,
  atan2: (a) => `Math.atan2(${a[0]},${a[1]})`,
  sinh: (a) => `Math.sinh(${a[0]})`,
  cosh: (a) => `Math.cosh(${a[0]})`,
  tanh: (a) => `Math.tanh(${a[0]})`,
  sech: (a) => `(1/Math.cosh(${a[0]}))`,
  csch: (a) => `(1/Math.sinh(${a[0]}))`,
  coth: (a) => `(1/Math.tanh(${a[0]}))`,
  asinh: (a) => `Math.asinh(${a[0]})`,
  acosh: (a) => `Math.acosh(${a[0]})`,
  atanh: (a) => `Math.atanh(${a[0]})`,
  exp: (a) => `Math.exp(${a[0]})`,
  log: (a) => (a.length === 1 ? `Math.log(${a[0]})` : `(Math.log(${a[0]})/Math.log(${a[1]}))`),
  log10: (a) => `Math.log10(${a[0]})`,
  log2: (a) => `Math.log2(${a[0]})`,
  sqrt: (a) => `Math.sqrt(${a[0]})`,
  cbrt: (a) => `Math.cbrt(${a[0]})`,
  // Tek dereceli köklerde negatif tabanı da kabul et: nthRoot(-8, 3) = -2
  nthRoot: (a) => `$nthRoot(${a[0]},${a[1]})`,
  abs: (a) => `Math.abs(${a[0]})`,
  sign: (a) => `Math.sign(${a[0]})`,
  floor: (a) => `Math.floor(${a[0]})`,
  ceil: (a) => `Math.ceil(${a[0]})`,
  round: (a) => `Math.round(${a[0]})`,
  min: (a) => `Math.min(${a[0]},${a[1]})`,
  max: (a) => `Math.max(${a[0]},${a[1]})`,
  mod: (a) => `$mod(${a[0]},${a[1]})`,
  // k1 ? d1 : k2 ? d2 : … : varsayılan (yoksa NaN)
  piecewise: (a) => {
    let out = a.length % 2 === 1 ? a[a.length - 1]! : 'NaN';
    for (let i = a.length - (a.length % 2) - 2; i >= 0; i -= 2)
      out = `(${a[i]}?${a[i + 1]}:${out})`;
    return out;
  },
};

const OPERATOR_JS: Record<string, (a: string[]) => string> = {
  add: (a) => `(${a[0]}+${a[1]})`,
  subtract: (a) => `(${a[0]}-${a[1]})`,
  multiply: (a) => `(${a[0]}*${a[1]})`,
  divide: (a) => `(${a[0]}/${a[1]})`,
  mod: (a) => FUNCTION_JS.mod!(a),
  unaryMinus: (a) => `(-${a[0]})`,
  unaryPlus: (a) => `(+${a[0]})`,
  // Koşullar (yalnızca piecewise içinde; normalize.ts başka yerde reddeder)
  larger: (a) => `(${a[0]}>${a[1]})`,
  smaller: (a) => `(${a[0]}<${a[1]})`,
  largerEq: (a) => `(${a[0]}>=${a[1]})`,
  smallerEq: (a) => `(${a[0]}<=${a[1]})`,
  equal: (a) => `(${a[0]}===${a[1]})`,
  unequal: (a) => `(${a[0]}!==${a[1]})`,
  and: (a) => `(${a[0]}&&${a[1]})`,
  or: (a) => `(${a[0]}||${a[1]})`,
  not: (a) => `(!${a[0]})`,
};

const RELATION_JS: Record<string, string> = {
  larger: '>',
  smaller: '<',
  largerEq: '>=',
  smallerEq: '<=',
  equal: '===',
  unequal: '!==',
};

const CONSTANT_JS: Record<string, string> = { pi: 'Math.PI', e: 'Math.E' };

/**
 * Üretilen fonksiyonun dış kapsamındaki yardımcılar: her çağrıda yeniden kurulmazlar,
 * küçük oldukları için motor tarafından satır içine alınırlar.
 */
export const PRELUDE = `
const $sq = (t) => t * t;
const $cube = (t) => t * t * t;
const $root = (b, p, q) => { const r = Math.pow(Math.abs(b), p / q); return b < 0 && p % 2 !== 0 ? -r : r; };
const $nthRoot = (r, n) => (r < 0 && n % 2 === 1 ? -Math.pow(-r, 1 / n) : Math.pow(r, 1 / n));
const $mod = (m, n) => ((m % n) + n) % n;
const $rp = (b, p, q) => (q % 2 === 1 ? $root(b, p, q) : Math.pow(b, p / q));
`;

/**
 * Üs için JS. Math.pow yerine:
 * - küçük tam sayı üsler çarpım olur (x² → $sq(x)); Math.pow'dan belirgin hızlı,
 * - paydası tek olan sabit kesirli üsler gerçel kök verir: (-8)^(1/3) = -2, (-8)^(2/3) = 4.
 *   Math.pow negatif tabanda kesirli üs için NaN döndürür.
 */
function powSource(base: string, exponent: MathNode, emit: (n: MathNode) => string): string {
  const k = literalValue(exponent);
  if (k !== null && Number.isInteger(k)) {
    if (k === 1) return base;
    if (k === 2) return `$sq(${base})`;
    if (k === 3) return `$cube(${base})`;
    if (k === 4) return `$sq($sq(${base}))`;
    if (k === -1) return `(1/${base})`;
    if (k === -2) return `(1/$sq(${base}))`;
  }
  const frac = literalFraction(exponent);
  if (frac) {
    const [p, q] = frac;
    if (q > 1 && q % 2 === 1) return `$root(${base},${p},${q})`;
  }
  return `Math.pow(${base},${emit(exponent)})`;
}

function unwrap(n: MathNode): MathNode {
  return n.type === 'ParenthesisNode' ? unwrap((n as unknown as { content: MathNode }).content) : n;
}

/** Sabit sayı (işaretiyle) ise değeri. */
function literalValue(node: MathNode): number | null {
  const n = unwrap(node);
  if (n.type === 'ConstantNode') return (n as ConstantNode).value as number;
  const op = n as OperatorNode;
  if (n.type === 'OperatorNode' && op.fn === 'unaryMinus') {
    const v = literalValue(op.args[0]!);
    return v === null ? null : -v;
  }
  return null;
}

/** "p/q" biçiminde iki tam sayının bölümü ise sadeleştirilmiş [p, q] (q > 0). */
function literalFraction(node: MathNode): [number, number] | null {
  const n = unwrap(node);
  const op = n as OperatorNode;
  if (n.type === 'OperatorNode' && op.fn === 'unaryMinus') {
    const f = literalFraction(op.args[0]!);
    return f ? [-f[0], f[1]] : null;
  }
  if (n.type !== 'OperatorNode' || op.fn !== 'divide') return null;
  let p = literalValue(op.args[0]!);
  let q = literalValue(op.args[1]!);
  if (p === null || q === null || !Number.isInteger(p) || !Number.isInteger(q) || q === 0) {
    return null;
  }
  if (q < 0) [p, q] = [-p, -q];
  const g = gcd(Math.abs(p), q);
  return [p / g, q / g];
}

function gcd(a: number, b: number): number {
  return b === 0 ? a : gcd(b, a % b);
}

/**
 * Normalleştirilmiş ifadeyi JS kaynağına çevirir. `args` adlı semboller fonksiyon
 * argümanı olur; diğer semboller `p` nesnesinden okunan parametrelerdir.
 */
export function toSource(node: MathNode, args: readonly string[]): CompiledSource {
  const argSet = new Set(args);
  const params: string[] = [];
  const emit = (n: MathNode): string => {
    switch (n.type) {
      case 'ConstantNode': {
        const v = (n as ConstantNode).value as number;
        return v < 0 ? `(${v})` : String(v);
      }
      case 'SymbolNode': {
        const name = (n as SymbolNode).name;
        if (argSet.has(name)) return name;
        if (name in CONSTANT_JS) return CONSTANT_JS[name]!;
        let i = params.indexOf(name);
        if (i < 0) i = params.push(name) - 1;
        return `$p${i}`;
      }
      case 'ParenthesisNode':
        return emit((n as unknown as { content: MathNode }).content);
      case 'OperatorNode': {
        const op = n as OperatorNode;
        if (op.fn === 'pow') return powSource(emit(op.args[0]!), op.args[1]!, emit);
        const gen = OPERATOR_JS[op.fn];
        if (!gen) throw new ParseIssue('unsupported', op.fn);
        return gen(op.args.map(emit));
      }
      case 'RelationalNode': {
        // 0 < x < 2 → (0<x)&&(x<2)
        const r = n as unknown as { conditionals: string[]; params: MathNode[] };
        const p = r.params.map(emit);
        const parts = r.conditionals.map((c, i) => `(${p[i]}${RELATION_JS[c]}${p[i + 1]})`);
        return `(${parts.join('&&')})`;
      }
      case 'FunctionNode': {
        const fn = n as FunctionNode;
        const gen = FUNCTION_JS[fn.fn.name];
        if (!gen) throw new ParseIssue('unknown-function', fn.fn.name);
        return gen(fn.args.map(emit));
      }
      default:
        throw new ParseIssue('unsupported', n.type);
    }
  };
  for (const a of args) {
    if (!/^[A-Za-z_$][\w$]*$/.test(a)) throw new Error(`geçersiz argüman adı: ${a}`);
  }
  return { args, body: emit(node), params };
}

/** `const $p0 = p["a"], …;` — parametreleri p nesnesinden okuyan bildirim. */
export function paramDeclarations(src: { params: readonly string[] }): string {
  if (src.params.length === 0) return '';
  const list = src.params.map((name, i) => `$p${i} = p[${JSON.stringify(name)}]`);
  return `const ${list.join(', ')};`;
}

/**
 * Kaynaktan çalıştırılabilir fonksiyon kurar: f(...args, params). Parametreler her
 * çağrıda okunur; aynı parametrelerle çok sayıda değerlendirme için `bind` daha hızlıdır.
 */
export function instantiate(src: CompiledSource): ScalarFn {
  const factory = new Function(
    `"use strict";${PRELUDE}return function (${[...src.args, 'p'].join(', ')}) { ${paramDeclarations(src)} return ${src.body}; };`,
  );
  return factory() as ScalarFn;
}

/**
 * Parametreleri sabitleyerek fonksiyon kurar: f(...args). Parametreler bir kez okunur ve
 * kapanışta sabit kalır; ızgara gibi sıcak döngülerde nesneden okumaktan ~2 kat hızlı
 * (eval.bench.ts).
 */
export function bind(src: CompiledSource, p: Params): (...args: number[]) => number {
  const factory = new Function(
    'p',
    `"use strict";${PRELUDE}${paramDeclarations(src)} return function (${src.args.join(', ')}) { return ${src.body}; };`,
  );
  return factory(p) as (...args: number[]) => number;
}

export function compile(node: MathNode, args: readonly string[]): ScalarFn {
  return instantiate(toSource(node, args));
}
