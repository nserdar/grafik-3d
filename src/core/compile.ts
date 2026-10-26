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
  nthRoot: (a) => `((r,n)=>r<0&&n%2===1?-Math.pow(-r,1/n):Math.pow(r,1/n))(${a[0]},${a[1]})`,
  abs: (a) => `Math.abs(${a[0]})`,
  sign: (a) => `Math.sign(${a[0]})`,
  floor: (a) => `Math.floor(${a[0]})`,
  ceil: (a) => `Math.ceil(${a[0]})`,
  round: (a) => `Math.round(${a[0]})`,
  min: (a) => `Math.min(${a[0]},${a[1]})`,
  max: (a) => `Math.max(${a[0]},${a[1]})`,
  mod: (a) => `((m,n)=>((m%n)+n)%n)(${a[0]},${a[1]})`,
};

const OPERATOR_JS: Record<string, (a: string[]) => string> = {
  add: (a) => `(${a[0]}+${a[1]})`,
  subtract: (a) => `(${a[0]}-${a[1]})`,
  multiply: (a) => `(${a[0]}*${a[1]})`,
  divide: (a) => `(${a[0]}/${a[1]})`,
  pow: (a) => `Math.pow(${a[0]},${a[1]})`,
  mod: (a) => FUNCTION_JS.mod!(a),
  unaryMinus: (a) => `(-${a[0]})`,
  unaryPlus: (a) => `(+${a[0]})`,
};

const CONSTANT_JS: Record<string, string> = { pi: 'Math.PI', e: 'Math.E' };

/**
 * Normalleştirilmiş ifadeyi JS kaynağına çevirir. `args` adlı semboller fonksiyon
 * argümanı olur; diğer semboller `p` nesnesinden okunan parametrelerdir.
 */
export function toSource(node: MathNode, args: readonly string[]): CompiledSource {
  const argSet = new Set(args);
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
        return `p[${JSON.stringify(name)}]`;
      }
      case 'ParenthesisNode':
        return emit((n as unknown as { content: MathNode }).content);
      case 'OperatorNode': {
        const op = n as OperatorNode;
        const gen = OPERATOR_JS[op.fn];
        if (!gen) throw new ParseIssue('unsupported', op.fn);
        return gen(op.args.map(emit));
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
  return { args, body: emit(node) };
}

/** Kaynaktan çalıştırılabilir fonksiyon kurar: f(...args, params). */
export function instantiate(src: CompiledSource): ScalarFn {
  return new Function(...src.args, 'p', `"use strict"; return ${src.body};`) as ScalarFn;
}

export function compile(node: MathNode, args: readonly string[]): ScalarFn {
  return instantiate(toSource(node, args));
}
