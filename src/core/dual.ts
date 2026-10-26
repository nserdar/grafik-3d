import type { ConstantNode, FunctionNode, MathNode, OperatorNode, SymbolNode } from 'mathjs';
import { paramDeclarations, PRELUDE, type Params } from './compile.ts';
import { ParseIssue } from './issues.ts';

/**
 * İleri yönlü otomatik türev (dual / jet sayıları) için kod üretimi.
 *
 * Aynı ifade ağacından, değerle birlikte seçilen değişkenlere göre gradyanı (order 1) ve
 * Hessian'ı (order 2) hesaplayan düz JS üretir. Her ara değer ve türevi ayrı bir skaler yereldir
 * (nesne yok); sıfır olduğu bilinen türevler (sabitler, parametreler) hiç kod üretmez.
 * Normaller, ∇f, div/curl, eğrilikler (κ, τ, K, H) ve robot Jacobian'ı bu tek yoldan beslenir.
 *
 * Çıktı düzeni (out dizisi): [f, ∂f/∂w₀, …, ∂f/∂wₙ₋₁, H₀₀, H₀₁, …, H₀ₙ₋₁, H₁₁, …] —
 * Hessian'ın üst üçgeni satır satır (yalnızca order 2).
 */
export interface DualSource {
  args: readonly string[];
  /** Türev alınan değişkenler (args'ın alt kümesi). */
  wrt: readonly string[];
  order: 1 | 2;
  body: string;
  params: readonly string[];
}

export type DualFn = (...argsThenOut: [...number[], Float64Array]) => number;

/** out dizisinin uzunluğu. */
export function dualSize(n: number, order: 1 | 2): number {
  return 1 + n + (order === 2 ? (n * (n + 1)) / 2 : 0);
}

/** Hessian'ın (i, j) elemanının out'taki yeri (i, j sırası önemsiz). */
export function hessianIndex(n: number, i: number, j: number): number {
  const [a, b] = i <= j ? [i, j] : [j, i];
  return 1 + n + a * n - (a * (a - 1)) / 2 + (b - a);
}

/** Bir ara değer: değer kodu, türev kodları (null = sıfır) ve Hessian (üst üçgen). */
interface D {
  v: string;
  d: (string | null)[];
  h: (string | null)[][];
}

const CONSTANTS: Record<string, string> = { pi: 'Math.PI', e: 'Math.E' };

/**
 * Tekli fonksiyon: değer, birinci ve ikinci türev. `u` argümanın, `v` sonucun, `k1` birinci
 * türevin yereli. `flat`: türev her yerde sıfır (floor, sign…).
 */
interface Unary {
  v: (u: string) => string;
  d1?: (u: string, v: string) => string;
  d2?: (u: string, v: string, k1: string) => string;
  flat?: boolean;
}

const UNARY: Record<string, Unary> = {
  sin: { v: (u) => `Math.sin(${u})`, d1: (u) => `Math.cos(${u})`, d2: (_, v) => `-${v}` },
  cos: { v: (u) => `Math.cos(${u})`, d1: (u) => `-Math.sin(${u})`, d2: (_, v) => `-${v}` },
  tan: {
    v: (u) => `Math.tan(${u})`,
    d1: (_, v) => `(1+${v}*${v})`,
    d2: (_, v, k1) => `2*${v}*${k1}`,
  },
  sec: {
    v: (u) => `(1/Math.cos(${u}))`,
    d1: (u, v) => `${v}*Math.tan(${u})`,
    d2: (u, v) => `${v}*(Math.tan(${u})**2+${v}*${v})`,
  },
  csc: {
    v: (u) => `(1/Math.sin(${u}))`,
    d1: (u, v) => `(-${v}/Math.tan(${u}))`,
    d2: (u, v) => `${v}*(1/Math.tan(${u})**2+${v}*${v})`,
  },
  cot: {
    v: (u) => `(1/Math.tan(${u}))`,
    d1: (_, v) => `(-(1+${v}*${v}))`,
    d2: (_, v) => `2*${v}*(1+${v}*${v})`,
  },
  asin: {
    v: (u) => `Math.asin(${u})`,
    d1: (u) => `(1/Math.sqrt(1-${u}*${u}))`,
    d2: (u) => `(${u}/Math.pow(1-${u}*${u},1.5))`,
  },
  acos: {
    v: (u) => `Math.acos(${u})`,
    d1: (u) => `(-1/Math.sqrt(1-${u}*${u}))`,
    d2: (u) => `(-${u}/Math.pow(1-${u}*${u},1.5))`,
  },
  atan: {
    v: (u) => `Math.atan(${u})`,
    d1: (u) => `(1/(1+${u}*${u}))`,
    d2: (u) => `(-2*${u}/((1+${u}*${u})*(1+${u}*${u})))`,
  },
  sinh: { v: (u) => `Math.sinh(${u})`, d1: (u) => `Math.cosh(${u})`, d2: (_, v) => v },
  cosh: { v: (u) => `Math.cosh(${u})`, d1: (u) => `Math.sinh(${u})`, d2: (_, v) => v },
  tanh: {
    v: (u) => `Math.tanh(${u})`,
    d1: (_, v) => `(1-${v}*${v})`,
    d2: (_, v, k1) => `(-2*${v}*${k1})`,
  },
  sech: {
    v: (u) => `(1/Math.cosh(${u}))`,
    d1: (u, v) => `(-${v}*Math.tanh(${u}))`,
    d2: (u, v) => `${v}*(Math.tanh(${u})**2-${v}*${v})`,
  },
  csch: {
    v: (u) => `(1/Math.sinh(${u}))`,
    d1: (u, v) => `(-${v}/Math.tanh(${u}))`,
    d2: (u, v) => `${v}*(1/Math.tanh(${u})**2+${v}*${v})`,
  },
  coth: {
    v: (u) => `(1/Math.tanh(${u}))`,
    d1: (_, v) => `(1-${v}*${v})`,
    d2: (_, v, k1) => `(-2*${v}*${k1})`,
  },
  asinh: {
    v: (u) => `Math.asinh(${u})`,
    d1: (u) => `(1/Math.sqrt(${u}*${u}+1))`,
    d2: (u) => `(-${u}/Math.pow(${u}*${u}+1,1.5))`,
  },
  acosh: {
    v: (u) => `Math.acosh(${u})`,
    d1: (u) => `(1/Math.sqrt(${u}*${u}-1))`,
    d2: (u) => `(-${u}/Math.pow(${u}*${u}-1,1.5))`,
  },
  atanh: {
    v: (u) => `Math.atanh(${u})`,
    d1: (u) => `(1/(1-${u}*${u}))`,
    d2: (u) => `(2*${u}/((1-${u}*${u})*(1-${u}*${u})))`,
  },
  exp: { v: (u) => `Math.exp(${u})`, d1: (_, v) => v, d2: (_, v) => v },
  log: {
    v: (u) => `Math.log(${u})`,
    d1: (u) => `(1/${u})`,
    d2: (u) => `(-1/(${u}*${u}))`,
  },
  log10: {
    v: (u) => `Math.log10(${u})`,
    d1: (u) => `(1/(${u}*Math.LN10))`,
    d2: (u) => `(-1/(${u}*${u}*Math.LN10))`,
  },
  log2: {
    v: (u) => `Math.log2(${u})`,
    d1: (u) => `(1/(${u}*Math.LN2))`,
    d2: (u) => `(-1/(${u}*${u}*Math.LN2))`,
  },
  sqrt: {
    v: (u) => `Math.sqrt(${u})`,
    d1: (_, v) => `(0.5/${v})`,
    d2: (_, v) => `(-0.25/(${v}*${v}*${v}))`,
  },
  cbrt: {
    v: (u) => `Math.cbrt(${u})`,
    d1: (_, v) => `(1/(3*${v}*${v}))`,
    d2: (_, v) => `(-2/(9*${v}*${v}*${v}*${v}*${v}))`,
  },
  abs: { v: (u) => `Math.abs(${u})`, d1: (u) => `Math.sign(${u})`, d2: () => '0' },
  sign: { v: (u) => `Math.sign(${u})`, flat: true },
  floor: { v: (u) => `Math.floor(${u})`, flat: true },
  ceil: { v: (u) => `Math.ceil(${u})`, flat: true },
  round: { v: (u) => `Math.round(${u})`, flat: true },
};

const COMPARE_JS: Record<string, string> = {
  larger: '>',
  smaller: '<',
  largerEq: '>=',
  smallerEq: '<=',
  equal: '===',
  unequal: '!==',
};

/**
 * Normalleştirilmiş ifade için dual kaynak üretir. `args` fonksiyon argümanları, `wrt` türev
 * alınacak argümanlar; diğer semboller parametredir (türevleri sıfır).
 */
export function toDualSource(
  node: MathNode,
  args: readonly string[],
  wrt: readonly string[],
  order: 1 | 2,
): DualSource {
  for (const a of args) {
    if (!/^[A-Za-z_$][\w$]*$/.test(a)) throw new Error(`geçersiz argüman adı: ${a}`);
  }
  const n = wrt.length;
  const lines: string[] = [];
  const params: string[] = [];
  let counter = 0;

  const tmp = (expr: string): string => {
    const name = `$t${counter++}`;
    lines.push(`const ${name}=${expr};`);
    return name;
  };
  const tmpOrNull = (expr: string | null) => (expr === null ? null : tmp(expr));
  const sum = (terms: (string | null | false | undefined)[]) => {
    const t = terms.filter((x): x is string => typeof x === 'string');
    return t.length === 0 ? null : t.join('+');
  };
  const zeros = (): D => ({
    v: '0',
    d: Array<null>(n).fill(null),
    h: Array.from({ length: n }, () => Array<null>(n).fill(null)),
  });
  const constant = (v: string): D => ({ ...zeros(), v });
  const isConstant = (a: D) => a.d.every((x) => x === null);
  /** Hessian'ın üst üçgeni: (i ≤ j) için hesapla, alt üçgen aynı yereli gösterir. */
  const hessian = (f: (i: number, j: number) => string | null): (string | null)[][] => {
    const h = Array.from({ length: n }, () => Array<string | null>(n).fill(null));
    if (order === 1) return h;
    for (let i = 0; i < n; i++) {
      for (let j = i; j < n; j++) {
        const e = tmpOrNull(f(i, j));
        h[i]![j] = e;
        h[j]![i] = e;
      }
    }
    return h;
  };

  const add = (a: D, b: D, sign: 1 | -1): D => {
    const op = sign === 1 ? '+' : '-';
    const neg = (x: string | null) => (x === null ? null : sign === 1 ? x : `-${x}`);
    return {
      v: tmp(`${a.v}${op}${b.v}`),
      d: a.d.map((ad, i) => tmpOrNull(sum([ad, neg(b.d[i]!)]))),
      h: hessian((i, j) => sum([a.h[i]![j]!, neg(b.h[i]![j]!)])),
    };
  };

  const neg = (a: D): D => ({
    v: tmp(`-${a.v}`),
    d: a.d.map((x) => (x === null ? null : tmp(`-${x}`))),
    h: hessian((i, j) => (a.h[i]![j] ? `-${a.h[i]![j]}` : null)),
  });

  const mul = (a: D, b: D): D => ({
    v: tmp(`${a.v}*${b.v}`),
    d: a.d.map((ad, i) => tmpOrNull(sum([ad && `${ad}*${b.v}`, b.d[i] && `${a.v}*${b.d[i]}`]))),
    h: hessian((i, j) =>
      sum([
        a.h[i]![j] && `${a.h[i]![j]}*${b.v}`,
        a.d[i] && b.d[j] && `${a.d[i]}*${b.d[j]}`,
        a.d[j] && b.d[i] && `${a.d[j]}*${b.d[i]}`,
        b.h[i]![j] && `${a.v}*${b.h[i]![j]}`,
      ]),
    ),
  });

  const unary = (u: D, spec: Unary): D => {
    const v = tmp(spec.v(u.v));
    if (spec.flat || isConstant(u)) return constant(v);
    const k1 = tmp(spec.d1!(u.v, v));
    const k2 = order === 2 ? tmp(spec.d2!(u.v, v, k1)) : '';
    return {
      v,
      d: u.d.map((x) => (x === null ? null : tmp(`${k1}*${x}`))),
      h: hessian((i, j) =>
        sum([u.d[i] && u.d[j] && `${k2}*${u.d[i]}*${u.d[j]}`, u.h[i]![j] && `${k1}*${u.h[i]![j]}`]),
      ),
    };
  };

  const recip = (u: D) =>
    unary(u, {
      v: (x) => `(1/${x})`,
      d1: (_, v) => `(-${v}*${v})`,
      d2: (_, v) => `(2*${v}*${v}*${v})`,
    });

  /** u^(p/q), sabit üs; tek paydalı kesirlerde gerçel kök (compile.ts ile aynı anlam). */
  const powConst = (u: D, p: number, q: number): D => {
    const e = p / q;
    if (p === 2 && q === 1) {
      return unary(u, { v: (x) => `${x}*${x}`, d1: (x) => `2*${x}`, d2: () => '2' });
    }
    return unary(u, {
      v: (x) => `$rp(${x},${p},${q})`,
      d1: (x) => `${e}*$rp(${x},${p - q},${q})`,
      d2: (x) => `${e * (e - 1)}*$rp(${x},${p - 2 * q},${q})`,
    });
  };

  /** Seçim: koşul doğruysa a, değilse b (türevler de seçilen daldan). */
  const select = (cond: string, a: D, b: D): D => ({
    v: tmp(`${cond}?${a.v}:${b.v}`),
    d: a.d.map((ad, i) =>
      ad === null && b.d[i] === null ? null : tmp(`${cond}?${ad ?? 0}:${b.d[i] ?? 0}`),
    ),
    h: hessian((i, j) => {
      const x = a.h[i]![j];
      const y = b.h[i]![j];
      return x === null && y === null ? null : `${cond}?${x ?? 0}:${y ?? 0}`;
    }),
  });

  const unwrap = (m: MathNode): MathNode =>
    m.type === 'ParenthesisNode' ? unwrap((m as unknown as { content: MathNode }).content) : m;
  const literal = (m: MathNode): number | null => {
    const x = unwrap(m);
    if (x.type === 'ConstantNode') return (x as ConstantNode).value as number;
    const op = x as OperatorNode;
    if (x.type === 'OperatorNode' && op.fn === 'unaryMinus') {
      const v = literal(op.args[0]!);
      return v === null ? null : -v;
    }
    return null;
  };
  const fraction = (m: MathNode): [number, number] | null => {
    const k = literal(m);
    if (k !== null) return Number.isInteger(k) ? [k, 1] : null;
    const x = unwrap(m);
    const op = x as OperatorNode;
    if (x.type === 'OperatorNode' && op.fn === 'unaryMinus') {
      const f = fraction(op.args[0]!);
      return f ? [-f[0], f[1]] : null;
    }
    if (x.type !== 'OperatorNode' || op.fn !== 'divide') return null;
    let p = literal(op.args[0]!);
    let q = literal(op.args[1]!);
    if (p === null || q === null || !Number.isInteger(p) || !Number.isInteger(q) || q === 0) {
      return null;
    }
    if (q < 0) [p, q] = [-p, -q];
    const g = gcd(Math.abs(p), q);
    return [p / g, q / g];
  };

  const cond = (m: MathNode): string => {
    const x = unwrap(m);
    if (x.type === 'RelationalNode') {
      const r = x as unknown as { conditionals: string[]; params: MathNode[] };
      const p = r.params.map((q) => emit(q).v);
      return `(${r.conditionals.map((c, i) => `(${p[i]}${COMPARE_JS[c]}${p[i + 1]})`).join('&&')})`;
    }
    const op = x as OperatorNode;
    if (x.type === 'OperatorNode' && op.fn in COMPARE_JS) {
      return `(${emit(op.args[0]!).v}${COMPARE_JS[op.fn]}${emit(op.args[1]!).v})`;
    }
    if (x.type === 'OperatorNode' && op.fn === 'and')
      return `(${cond(op.args[0]!)}&&${cond(op.args[1]!)})`;
    if (x.type === 'OperatorNode' && op.fn === 'or')
      return `(${cond(op.args[0]!)}||${cond(op.args[1]!)})`;
    if (x.type === 'OperatorNode' && op.fn === 'not') return `(!${cond(op.args[0]!)})`;
    throw new ParseIssue('invalid-condition');
  };

  const emit = (m: MathNode): D => {
    switch (m.type) {
      case 'ConstantNode': {
        const v = (m as ConstantNode).value as number;
        return constant(v < 0 ? `(${v})` : String(v));
      }
      case 'SymbolNode': {
        const name = (m as SymbolNode).name;
        const k = wrt.indexOf(name);
        if (k >= 0) {
          const d = zeros();
          d.v = name;
          d.d[k] = '1';
          return d;
        }
        if (args.includes(name)) return constant(name);
        if (name in CONSTANTS) return constant(CONSTANTS[name]!);
        let i = params.indexOf(name);
        if (i < 0) i = params.push(name) - 1;
        return constant(`$p${i}`);
      }
      case 'ParenthesisNode':
        return emit((m as unknown as { content: MathNode }).content);
      case 'OperatorNode': {
        const op = m as OperatorNode;
        const [x, y] = op.args;
        switch (op.fn) {
          case 'add':
            return add(emit(x!), emit(y!), 1);
          case 'subtract':
            return add(emit(x!), emit(y!), -1);
          case 'unaryMinus':
            return neg(emit(x!));
          case 'unaryPlus':
            return emit(x!);
          case 'multiply':
            return mul(emit(x!), emit(y!));
          case 'divide':
            return mul(emit(x!), recip(emit(y!)));
          case 'pow': {
            const base = emit(x!);
            const f = fraction(y!);
            if (f) return powConst(base, f[0], f[1]);
            const ex = emit(y!);
            if (isConstant(ex)) {
              // Sabit ama kesir olmayan üs (ör. parametre): u^c
              return unary(base, {
                v: (u) => `Math.pow(${u},${ex.v})`,
                d1: (u) => `${ex.v}*Math.pow(${u},${ex.v}-1)`,
                d2: (u) => `${ex.v}*(${ex.v}-1)*Math.pow(${u},${ex.v}-2)`,
              });
            }
            // a^b = exp(b·ln a)
            return unary(mul(ex, unary(base, UNARY.log!)), UNARY.exp!);
          }
          case 'mod':
            return modDual(emit(x!), emit(y!));
          default:
            throw new ParseIssue('unsupported', op.fn);
        }
      }
      case 'FunctionNode': {
        const fn = m as FunctionNode;
        const name = fn.fn.name;
        const a = fn.args;
        // İki argümanlı log tabandır; tekli fonksiyon tablosundaki log'dan önce ele alınmalı.
        if (name in UNARY && !(name === 'log' && a.length === 2)) {
          return unary(emit(a[0]!), UNARY[name]!);
        }
        switch (name) {
          case 'log': // log(x, b) = ln x / ln b
            return mul(unary(emit(a[0]!), UNARY.log!), recip(unary(emit(a[1]!), UNARY.log!)));
          case 'atan2': {
            // Türev atan(y/x) ile aynı; değer çeyreği doğru veren atan2'den.
            const yv = emit(a[0]!);
            const xv = emit(a[1]!);
            const viaAtan = unary(mul(yv, recip(xv)), UNARY.atan!);
            return { ...viaAtan, v: tmp(`Math.atan2(${yv.v},${xv.v})`) };
          }
          case 'nthRoot': {
            const k = literal(a[1]!);
            if (k !== null && Number.isInteger(k) && k !== 0) {
              return powConst(emit(a[0]!), k < 0 ? -1 : 1, Math.abs(k));
            }
            const base = emit(a[0]!);
            const nn = emit(a[1]!).v;
            return unary(base, {
              v: (u) => `$nthRoot(${u},${nn})`,
              d1: (u, v) => `(${v}/(${nn}*${u}))`,
              d2: (u, v) => `(${v}*(1-${nn})/(${nn}*${nn}*${u}*${u}))`,
            });
          }
          case 'min':
          case 'max': {
            const p = emit(a[0]!);
            const q = emit(a[1]!);
            const c = tmp(`${p.v}${name === 'min' ? '<=' : '>='}${q.v}`);
            return select(c, p, q);
          }
          case 'mod':
            return modDual(emit(a[0]!), emit(a[1]!));
          case 'piecewise': {
            const hasDefault = a.length % 2 === 1;
            let out = hasDefault ? emit(a[a.length - 1]!) : constant('NaN');
            for (let i = a.length - (hasDefault ? 1 : 0) - 2; i >= 0; i -= 2) {
              const c = tmp(cond(a[i]!));
              out = select(c, emit(a[i + 1]!), out);
            }
            return out;
          }
          default:
            throw new ParseIssue('unknown-function', name);
        }
      }
      default:
        throw new ParseIssue('unsupported', m.type);
    }
  };

  /** mod(a, b) = a − b·floor(a/b) (b > 0 için $mod ile aynı). */
  const modDual = (a: D, b: D): D => add(a, mul(b, unary(mul(a, recip(b)), UNARY.floor!)), -1);

  const r = emit(node);
  const outs = [`out[0]=${r.v};`];
  r.d.forEach((x, i) => outs.push(`out[${1 + i}]=${x ?? 0};`));
  if (order === 2) {
    for (let i = 0; i < n; i++) {
      for (let j = i; j < n; j++) outs.push(`out[${hessianIndex(n, i, j)}]=${r.h[i]![j] ?? 0};`);
    }
  }
  return { args, wrt, order, params, body: `${lines.join('')}${outs.join('')}return ${r.v};` };
}

/** Parametreleri sabitleyerek dual fonksiyon kurar: f(...args, out) → değer; out doldurulur. */
export function bindDual(src: DualSource, p: Params): DualFn {
  const factory = new Function(
    'p',
    `"use strict";${PRELUDE}${paramDeclarations(src)} return function (${[...src.args, 'out'].join(', ')}) { ${src.body} };`,
  );
  return factory(p) as DualFn;
}

function gcd(a: number, b: number): number {
  return b === 0 ? a : gcd(b, a % b);
}
