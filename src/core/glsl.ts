/**
 * Normalleştirilmiş ifade → GLSL ES 3.0 ifadesi (GPU'da alan değerlendirmesi için).
 * compile.ts ile aynı anlamı hedefler: küçük tam sayı üsler çarpım, tek paydalı kesirli üs
 * gerçel kök, negatif tabanda tam sayı üs işaretli; NaN, sıfıra bölme gibi durumlar GPU'da da
 * NaN/∞ verir (tek duyarlıklı). Parametreler `u_p[i]` tekdüze dizisinden okunur (değer
 * değişince gölgelendirici yeniden derlenmez). Desteklenmeyen düğümde ParseIssue atar.
 */
import type { ConstantNode, FunctionNode, MathNode, OperatorNode, SymbolNode } from 'mathjs';
import { ParseIssue } from './issues.ts';

/** En fazla parametre (tekdüze dizi boyu). */
export const GLSL_MAX_PARAMS = 16;

const FUNCTION_GLSL: Record<string, (a: string[]) => string> = {
  sin: (a) => `sin(${a[0]})`,
  cos: (a) => `cos(${a[0]})`,
  tan: (a) => `tan(${a[0]})`,
  sec: (a) => `(1.0/cos(${a[0]}))`,
  csc: (a) => `(1.0/sin(${a[0]}))`,
  cot: (a) => `(1.0/tan(${a[0]}))`,
  asin: (a) => `asin(${a[0]})`,
  acos: (a) => `acos(${a[0]})`,
  atan: (a) => `atan(${a[0]})`,
  atan2: (a) => `atan(${a[0]},${a[1]})`,
  sinh: (a) => `sinh(${a[0]})`,
  cosh: (a) => `cosh(${a[0]})`,
  tanh: (a) => `tanh(${a[0]})`,
  sech: (a) => `(1.0/cosh(${a[0]}))`,
  csch: (a) => `(1.0/sinh(${a[0]}))`,
  coth: (a) => `(1.0/tanh(${a[0]}))`,
  asinh: (a) => `asinh(${a[0]})`,
  acosh: (a) => `acosh(${a[0]})`,
  atanh: (a) => `atanh(${a[0]})`,
  exp: (a) => `exp(${a[0]})`,
  log: (a) => (a.length === 1 ? `log(${a[0]})` : `(log(${a[0]})/log(${a[1]}))`),
  log10: (a) => `(log(${a[0]})*0.4342944819032518)`,
  log2: (a) => `log2(${a[0]})`,
  sqrt: (a) => `sqrt(${a[0]})`,
  cbrt: (a) => `g_root(${a[0]},1.0,3.0)`,
  nthRoot: (a) => `g_nthRoot(${a[0]},${a[1]})`,
  abs: (a) => `abs(${a[0]})`,
  sign: (a) => `sign(${a[0]})`,
  floor: (a) => `floor(${a[0]})`,
  ceil: (a) => `ceil(${a[0]})`,
  round: (a) => `floor(${a[0]}+0.5)`,
  min: (a) => `min(${a[0]},${a[1]})`,
  max: (a) => `max(${a[0]},${a[1]})`,
  mod: (a) => `g_mod(${a[0]},${a[1]})`,
  piecewise: (a) => {
    let out = a.length % 2 === 1 ? a[a.length - 1]! : 'g_nan()';
    for (let i = a.length - (a.length % 2) - 2; i >= 0; i -= 2)
      out = `(${a[i]}?${a[i + 1]}:${out})`;
    return out;
  },
};

const OPERATOR_GLSL: Record<string, (a: string[]) => string> = {
  add: (a) => `(${a[0]}+${a[1]})`,
  subtract: (a) => `(${a[0]}-${a[1]})`,
  multiply: (a) => `(${a[0]}*${a[1]})`,
  divide: (a) => `(${a[0]}/${a[1]})`,
  mod: (a) => `g_mod(${a[0]},${a[1]})`,
  unaryMinus: (a) => `(-${a[0]})`,
  unaryPlus: (a) => `(${a[0]})`,
  larger: (a) => `(${a[0]}>${a[1]})`,
  smaller: (a) => `(${a[0]}<${a[1]})`,
  largerEq: (a) => `(${a[0]}>=${a[1]})`,
  smallerEq: (a) => `(${a[0]}<=${a[1]})`,
  equal: (a) => `(${a[0]}==${a[1]})`,
  unequal: (a) => `(${a[0]}!=${a[1]})`,
  and: (a) => `(${a[0]}&&${a[1]})`,
  or: (a) => `(${a[0]}||${a[1]})`,
  not: (a) => `(!${a[0]})`,
};

const RELATION_GLSL: Record<string, string> = {
  larger: '>',
  smaller: '<',
  largerEq: '>=',
  smallerEq: '<=',
  equal: '==',
  unequal: '!=',
};

const CONSTANT_GLSL: Record<string, string> = {
  pi: '3.141592653589793',
  e: '2.718281828459045',
};

/** Gövdelerin kullandığı yardımcılar (gölgelendiriciye bir kez eklenir). */
export const GLSL_PRELUDE = `
float g_nan() { return uintBitsToFloat(0x7fc00000u); }
float g_sq(float t) { return t * t; }
float g_cube(float t) { return t * t * t; }
float g_root(float b, float p, float q) {
  float r = pow(abs(b), p / q);
  return (b < 0.0 && mod(p, 2.0) != 0.0) ? -r : r;
}
float g_nthRoot(float r, float n) {
  return (r < 0.0 && mod(n, 2.0) == 1.0) ? -pow(-r, 1.0 / n) : pow(r, 1.0 / n);
}
float g_mod(float m, float n) { return m - n * floor(m / n); }
float g_pow(float b, float e) {
  if (b > 0.0) return pow(b, e);
  if (b == 0.0) return e > 0.0 ? 0.0 : (e == 0.0 ? 1.0 : 1.0 / b);
  if (floor(e) != e) return g_nan();
  float r = pow(-b, e);
  return mod(e, 2.0) == 0.0 ? r : -r;
}
`;

/**
 * WGSL (WebGPU) lehçesinde aynı ifadeler: ternary yerine select, atan2, parametreler
 * `u_p[i/4][i%4]` (tekdüze dizide 16 bayt adım), ∞ ve NaN özel değişkendeki bit kalıbından
 * (WGSL'de sabit ifadede 1.0/0.0 ya da sabit bitcast ile NaN derleme hatasıdır).
 */
const FUNCTION_WGSL: Record<string, (a: string[]) => string> = {
  ...FUNCTION_GLSL,
  atan2: (a) => `atan2(${a[0]},${a[1]})`,
  piecewise: (a) => {
    let out = a.length % 2 === 1 ? a[a.length - 1]! : 'g_nan()';
    for (let i = a.length - (a.length % 2) - 2; i >= 0; i -= 2)
      out = `select(${out},${a[i + 1]},${a[i]})`;
    return out;
  },
};

/** WGSL yardımcıları (GLSL_PRELUDE ile aynı anlam). */
export const WGSL_PRELUDE = `
var<private> g_nanBits: u32 = 0x7fc00000u;
var<private> g_infBits: u32 = 0x7f800000u;
fn g_nan() -> f32 { return bitcast<f32>(g_nanBits); }
fn g_inf() -> f32 { return bitcast<f32>(g_infBits); }
fn g_sq(t: f32) -> f32 { return t * t; }
fn g_cube(t: f32) -> f32 { return t * t * t; }
fn g_mod(m: f32, n: f32) -> f32 { return m - n * floor(m / n); }
fn g_root(b: f32, p: f32, q: f32) -> f32 {
  let r = pow(abs(b), p / q);
  return select(r, -r, b < 0.0 && g_mod(p, 2.0) != 0.0);
}
fn g_nthRoot(r: f32, n: f32) -> f32 {
  let a = pow(abs(r), 1.0 / n);
  if (r < 0.0) { if (g_mod(n, 2.0) == 1.0) { return -a; } return g_nan(); }
  return a;
}
fn g_pow(b: f32, e: f32) -> f32 {
  if (b > 0.0) { return pow(b, e); }
  if (b == 0.0) { if (e > 0.0) { return 0.0; } if (e == 0.0) { return 1.0; } return 1.0 / b; }
  if (floor(e) != e) { return g_nan(); }
  let r = pow(-b, e);
  return select(-r, r, g_mod(e, 2.0) == 0.0);
}
/** Sonlu mu (bit kalıbıyla: hızlı matematik NaN karşılaştırmasını silemez). */
fn g_finite(v: f32) -> bool { return (bitcast<u32>(v) & 0x7f800000u) != 0x7f800000u; }
`;

function wgslFloat(v: number): string {
  if (Number.isNaN(v)) return 'g_nan()';
  if (!Number.isFinite(v)) return v > 0 ? 'g_inf()' : '(-g_inf())';
  return glslFloat(v);
}

/** Sayı → GLSL kayan nokta sabiti ("3" → "3.0"). */
export function glslFloat(v: number): string {
  if (Number.isNaN(v)) return 'g_nan()';
  if (!Number.isFinite(v)) return v > 0 ? '(1.0/0.0)' : '(-1.0/0.0)';
  const s = String(Math.abs(v));
  const lit = /[.e]/.test(s) ? s : `${s}.0`;
  return v < 0 ? `(-${lit})` : lit;
}

function unwrap(n: MathNode): MathNode {
  return n.type === 'ParenthesisNode' ? unwrap((n as unknown as { content: MathNode }).content) : n;
}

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
  if (p === null || q === null || !Number.isInteger(p) || !Number.isInteger(q) || q === 0)
    return null;
  if (q < 0) [p, q] = [-p, -q];
  const g = gcd(Math.abs(p), q);
  return [p / g, q / g];
}

function gcd(a: number, b: number): number {
  return b === 0 ? a : gcd(b, a % b);
}

function powGlsl(base: string, exponent: MathNode, emit: (n: MathNode) => string): string {
  const k = literalValue(exponent);
  if (k !== null && Number.isInteger(k)) {
    if (k === 0) return '1.0';
    if (k === 1) return base;
    if (k === 2) return `g_sq(${base})`;
    if (k === 3) return `g_cube(${base})`;
    if (k === 4) return `g_sq(g_sq(${base}))`;
    if (k === -1) return `(1.0/${base})`;
    if (k === -2) return `(1.0/g_sq(${base}))`;
    if (k === -3) return `(1.0/g_cube(${base}))`;
  }
  const frac = literalFraction(exponent);
  if (frac && frac[1] > 1 && frac[1] % 2 === 1)
    return `g_root(${base},${glslFloat(frac[0])},${glslFloat(frac[1])})`;
  return `g_pow(${base},${emit(exponent)})`;
}

export interface GlslSource {
  /** Her bileşenin GLSL ifadesi (argümanlar ad olarak geçer). */
  bodies: string[];
  /** `u_p[i]` sırasıyla parametre adları. */
  params: string[];
}

/**
 * İfadeleri GLSL'e çevirir; `args` adlı semboller (ör. x, y, z) yerel değişken olarak kalır.
 * Desteklenmeyen düğüm ya da çok fazla parametrede ParseIssue.
 */
export function toGlsl(
  nodes: readonly MathNode[],
  args: readonly string[],
  dialect: 'glsl' | 'wgsl' = 'glsl',
): GlslSource {
  const wgsl = dialect === 'wgsl';
  const functions = wgsl ? FUNCTION_WGSL : FUNCTION_GLSL;
  const argSet = new Set(args);
  const params: string[] = [];
  const emit = (n: MathNode): string => {
    switch (n.type) {
      case 'ConstantNode': {
        const v = (n as ConstantNode).value;
        if (typeof v !== 'number') throw new ParseIssue('unsupported', 'constant');
        return wgsl ? wgslFloat(v) : glslFloat(v);
      }
      case 'SymbolNode': {
        const name = (n as SymbolNode).name;
        if (argSet.has(name)) return name;
        if (name in CONSTANT_GLSL) return CONSTANT_GLSL[name]!;
        let i = params.indexOf(name);
        if (i < 0) i = params.push(name) - 1;
        if (i >= GLSL_MAX_PARAMS) throw new ParseIssue('unsupported', 'params');
        return wgsl ? `u_p[${i >> 2}][${i & 3}]` : `u_p[${i}]`;
      }
      case 'ParenthesisNode':
        return emit((n as unknown as { content: MathNode }).content);
      case 'OperatorNode': {
        const op = n as OperatorNode;
        if (op.fn === 'pow') return powGlsl(emit(op.args[0]!), op.args[1]!, emit);
        const gen = OPERATOR_GLSL[op.fn];
        if (!gen) throw new ParseIssue('unsupported', op.fn);
        return gen(op.args.map(emit));
      }
      case 'RelationalNode': {
        const r = n as unknown as { conditionals: string[]; params: MathNode[] };
        const p = r.params.map(emit);
        const parts = r.conditionals.map((c, i) => `(${p[i]}${RELATION_GLSL[c]}${p[i + 1]})`);
        return `(${parts.join('&&')})`;
      }
      case 'FunctionNode': {
        const fn = n as FunctionNode;
        const gen = functions[fn.fn.name];
        if (!gen) throw new ParseIssue('unknown-function', fn.fn.name);
        return gen(fn.args.map(emit));
      }
      default:
        throw new ParseIssue('unsupported', n.type);
    }
  };
  for (const a of args) if (!/^[A-Za-z_]\w*$/.test(a)) throw new Error(`geçersiz ad: ${a}`);
  return { bodies: nodes.map(emit), params };
}
