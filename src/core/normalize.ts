import type { ConstantNode, FunctionNode, MathNode, OperatorNode, SymbolNode } from 'mathjs';
import { ParseIssue } from './issues.ts';
import { math } from './math.ts';
import { rewritePiecewise } from './text.ts';

/**
 * Desteklenen fonksiyonlar ve kabul ettikleri argüman sayısı [en az, en çok].
 * Adlar math.js adlarıdır; böylece sembolik türev (math.derivative) doğrudan çalışır.
 */
export const FUNCTIONS: Record<string, readonly [number, number]> = {
  sin: [1, 1],
  cos: [1, 1],
  tan: [1, 1],
  sec: [1, 1],
  csc: [1, 1],
  cot: [1, 1],
  asin: [1, 1],
  acos: [1, 1],
  atan: [1, 1],
  atan2: [2, 2],
  sinh: [1, 1],
  cosh: [1, 1],
  tanh: [1, 1],
  asinh: [1, 1],
  acosh: [1, 1],
  atanh: [1, 1],
  exp: [1, 1],
  log: [1, 2], // log(x) doğal logaritma (math.js), log(x, b) b tabanında
  log10: [1, 1],
  log2: [1, 1],
  sqrt: [1, 1],
  cbrt: [1, 1],
  nthRoot: [2, 2],
  abs: [1, 1],
  sign: [1, 1],
  floor: [1, 1],
  ceil: [1, 1],
  round: [1, 1],
  min: [2, 2],
  max: [2, 2],
  mod: [2, 2],
  /** piecewise(k1, d1, k2, d2, …, [varsayılan]) — {k1: d1, …} yazımından üretilir. */
  piecewise: [2, 99],
  // Sembolik türev sonuçlarında çıkabilen hiperbolik fonksiyonlar
  sech: [1, 1],
  csch: [1, 1],
  coth: [1, 1],
  // Vektör analizi işleçleri (functions.ts'te sembolik olarak açılır)
  grad: [1, 1],
  div: [1, 1],
  curl: [1, 1],
  // Koordinat çerçeveleri (frames.ts'te değerlendirilir; yalnızca çerçeve satırlarında)
  rotx: [1, 1],
  roty: [1, 1],
  rotz: [1, 1],
  trans: [3, 3],
  slerp: [3, 3],
  quat: [4, 4],
  rotaxis: [4, 4],
};

/** ∂e/∂v ve F'nin i'inci bileşeni için iç düğüm adları (kullanıcı yazamaz). */
export const PARTIAL = '$d';
export const COMPONENT = '$c';
/** Adlı noktanın i'inci koordinatı (charges(A, q) gibi): liste düzeyinde açılır. */
export const POINT_COMPONENT = '$p';
export const pointComponent = (name: string, i: number): MathNode =>
  new math.FunctionNode(POINT_COMPONENT, [new math.SymbolNode(name), new math.ConstantNode(i)]);
const AXIS_NAMES = ['x', 'y', 'z'] as const;

export const partial = (e: MathNode, v: string): MathNode =>
  new math.FunctionNode(PARTIAL, [e, new math.SymbolNode(v)]);
export const component = (f: MathNode, i: number): MathNode =>
  new math.FunctionNode(COMPONENT, [f, new math.ConstantNode(i)]);

/** div F = ∂P/∂x + ∂Q/∂y + ∂R/∂z (bileşenler açılımda bulunur). */
function divergence(f: MathNode): MathNode {
  const terms = AXIS_NAMES.map((v, i) => partial(component(f, i), v));
  return new math.ParenthesisNode(
    terms.reduce((a, b) => new math.OperatorNode('+', 'add', [a, b])),
  );
}

/** grad f ya da curl F'nin i'inci bileşeni. */
export function vectorOperatorComponent(op: 'grad' | 'curl', arg: MathNode, i: number): MathNode {
  if (op === 'grad') return partial(arg, AXIS_NAMES[i]!);
  // curl F = (∂R/∂y − ∂Q/∂z, ∂P/∂z − ∂R/∂x, ∂Q/∂x − ∂P/∂y)
  const [a, b] = [(i + 1) % 3, (i + 2) % 3];
  return new math.OperatorNode('-', 'subtract', [
    partial(component(arg, b), AXIS_NAMES[a]!),
    partial(component(arg, a), AXIS_NAMES[b]!),
  ]);
}

/** Kullanıcının yazabileceği diğer adlar → math.js adı. */
const ALIASES: Record<string, string> = {
  ln: 'log',
  arcsin: 'asin',
  arccos: 'acos',
  arctan: 'atan',
  tg: 'tan',
  ctg: 'cot',
  cotg: 'cot',
  cosec: 'csc',
  arcsinh: 'asinh',
  arccosh: 'acosh',
  arctanh: 'atanh',
  root: 'nthRoot',
  sgn: 'sign',
};

/**
 * Tek harften uzun olup bölünmeyen semboller. `xi`, `nu`, `eta` bilerek yok:
 * `xi` çoğunlukla x·i, `eta` ise e·t·a diye yazılmış olabilir.
 */
const MULTI_LETTER_SYMBOLS = [
  'alpha',
  'beta',
  'gamma',
  'delta',
  'epsilon',
  'zeta',
  'theta',
  'iota',
  'kappa',
  'lambda',
  'mu',
  'rho',
  'sigma',
  'tau',
  'upsilon',
  'phi',
  'chi',
  'psi',
  'omega',
  'Gamma',
  'Delta',
  'Theta',
  'Lambda',
  'Sigma',
  'Phi',
  'Psi',
  'Omega',
  'pi',
].sort((a, b) => b.length - a.length); // en uzun eşleşme önce

const ALLOWED_OPERATORS = new Set([
  'add',
  'subtract',
  'multiply',
  'divide',
  'pow',
  'unaryMinus',
  'unaryPlus',
  'mod',
]);

/** Metni ayrıştırır ve uygulamanın kurallarına göre normalleştirir. */
export function parseExpression(text: string): MathNode {
  if (!text.trim()) throw new ParseIssue('syntax', 'empty');
  const rewritten = rewritePiecewise(text);
  if (rewritten === null) throw new ParseIssue('misplaced-restriction');
  let node: MathNode;
  try {
    node = math.parse(rewritten);
  } catch (e) {
    throw new ParseIssue('syntax', e instanceof Error ? e.message : String(e));
  }
  return normalize(node);
}

function normalize(n: MathNode): MathNode {
  switch (n.type) {
    case 'ConstantNode': {
      const value = (n as ConstantNode).value;
      if (typeof value !== 'number') throw new ParseIssue('unsupported', typeof value);
      return n;
    }
    case 'SymbolNode':
      return splitSymbol((n as SymbolNode).name);
    case 'ParenthesisNode':
      return new math.ParenthesisNode(normalize((n as unknown as { content: MathNode }).content));
    case 'FunctionNode': {
      const fn = n as FunctionNode;
      if (fn.fn.type !== 'SymbolNode') throw new ParseIssue('unsupported', fn.fn.type);
      if (fn.fn.name === 'piecewise') return normalizePiecewise(fn.args);
      return normalizeCall(fn.fn.name, fn.args.map(normalize));
    }
    case 'OperatorNode': {
      const op = n as OperatorNode;
      if (COMPARISONS.has(op.fn) || LOGIC.has(op.fn)) throw new ParseIssue('invalid-condition');
      if (!ALLOWED_OPERATORS.has(op.fn)) throw new ParseIssue('unsupported', op.fn);
      if (op.fn === 'multiply' && op.implicit) return normalizeImplicitProduct(op);
      return new math.OperatorNode(
        op.op as never,
        op.fn as never,
        op.args.map(normalize),
        op.implicit,
      );
    }
    case 'RelationalNode':
      throw new ParseIssue('invalid-condition');
    case 'ArrayNode': {
      // Matris değişmezi [[…], …] (yalnızca iki boyutlu): çerçeve satırlarına ulaşır (classify
      // ayırır). Tek boyutlu [1, 2] desteklenmez; vektörler (1, 2, 3) diye yazılır.
      const rows = (n as unknown as { items: MathNode[] }).items;
      if (!rows.every((r) => r.type === 'ArrayNode')) throw new ParseIssue('unsupported', n.type);
      return new math.ArrayNode(
        rows.map(
          (r) => new math.ArrayNode((r as unknown as { items: MathNode[] }).items.map(normalize)),
        ),
      );
    }
    default:
      throw new ParseIssue('unsupported', n.type);
  }
}

/**
 * math.js "2 sin x"'i (2·sin)·x diye okur. Örtük çarpım zincirini düzleştirip
 * bir fonksiyon adını hemen ardındaki çarpanla çağrıya çevirir: 2·sin(x).
 */
function normalizeImplicitProduct(op: OperatorNode): MathNode {
  const factors: MathNode[] = [];
  const collect = (n: MathNode) => {
    const o = n as OperatorNode;
    if (n.type === 'OperatorNode' && o.fn === 'multiply' && o.implicit) o.args.forEach(collect);
    else factors.push(n);
  };
  collect(op);

  const out: MathNode[] = [];
  for (let i = 0; i < factors.length; i++) {
    const f = factors[i]!;
    const next = factors[i + 1];
    // "-sin x" math.js'te (−sin)·x olarak gelir: işaret fonksiyon adının etrafındadır.
    const sign = f.type === 'OperatorNode' ? (f as OperatorNode) : null;
    const signed =
      sign &&
      (sign.fn === 'unaryMinus' || sign.fn === 'unaryPlus') &&
      sign.args[0]?.type === 'SymbolNode'
        ? (sign.args[0] as SymbolNode)
        : null;
    const symbol = f.type === 'SymbolNode' ? (f as SymbolNode) : signed;
    const name = symbol ? canonicalFunction(symbol.name) : null;
    if (name && next) {
      const call = normalizeCall(symbol!.name, [normalize(next)]);
      out.push(signed ? new math.OperatorNode(sign!.op as never, sign!.fn as never, [call]) : call);
      i++;
    } else {
      out.push(normalize(f));
    }
  }
  return implicitProduct(out);
}

function canonicalFunction(name: string): string | null {
  const canonical = ALIASES[name] ?? name;
  return canonical in FUNCTIONS ? canonical : null;
}

function normalizeCall(rawName: string, args: MathNode[]): MathNode {
  const name = canonicalFunction(rawName);
  if (name) {
    // Okul kuralı: log tek başına 10 tabanı, ln doğal logaritma.
    const fnName = rawName === 'log' && args.length === 1 ? 'log10' : name;
    const [min, max] = FUNCTIONS[fnName]!;
    if (args.length < min || args.length > max) throw new ParseIssue('arity', rawName);
    if (fnName === 'div') return divergence(args[0]!);
    return new math.FunctionNode(fnName, args);
  }

  // "xsin(y)" → x·sin(y): sonu bilinen bir fonksiyon olan en uzun ek.
  for (let k = 1; k < rawName.length; k++) {
    const suffix = rawName.slice(k);
    if (canonicalFunction(suffix)) {
      return implicitProduct([splitSymbol(rawName.slice(0, k)), normalizeCall(suffix, args)]);
    }
  }

  // Tek adlık çağrı (f(…), g_1(…), θ(…)): kullanıcı fonksiyonu olabilir. Karar liste düzeyinde
  // verilir (functions.ts): tanımlıysa açılır, değilse tek argümanda f·(…) çarpımına döner.
  if (isUserCallName(rawName)) return new math.FunctionNode(rawName, args);

  // "x(y+1)" → x·(y+1)
  if (args.length === 1) {
    return implicitProduct([splitSymbol(rawName), new math.ParenthesisNode(args[0]!)]);
  }
  throw new ParseIssue('unknown-function', rawName);
}

/** Karşılaştırmalar ve mantık işleçleri: yalnızca koşul yerlerinde geçerli. */
const COMPARISONS = new Set(['larger', 'smaller', 'largerEq', 'smallerEq', 'equal', 'unequal']);
const LOGIC = new Set(['and', 'or', 'not']);

/** piecewise(k1, d1, k2, d2, …, [varsayılan]): çift sıradakiler koşul, diğerleri değer. */
function normalizePiecewise(args: MathNode[]): MathNode {
  const out = args.map((a, i) => {
    const isCondition = i % 2 === 0 && i < args.length - (args.length % 2 === 1 ? 1 : 0);
    return isCondition ? normalizeCondition(a) : normalize(a);
  });
  return new math.FunctionNode('piecewise', out);
}

/** Koşul: karşılaştırma (zincirli 0<x<2 dahil) ya da onların and/or/not birleşimi. */
export function normalizeCondition(n: MathNode): MathNode {
  if (n.type === 'ParenthesisNode') {
    return new math.ParenthesisNode(
      normalizeCondition((n as unknown as { content: MathNode }).content),
    );
  }
  if (n.type === 'RelationalNode') {
    const r = n as unknown as { conditionals: string[]; params: MathNode[] };
    if (!r.conditionals.every((c) => COMPARISONS.has(c))) throw new ParseIssue('invalid-condition');
    return new math.RelationalNode(r.conditionals, r.params.map(normalize));
  }
  const op = n as OperatorNode;
  if (n.type === 'OperatorNode' && COMPARISONS.has(op.fn)) {
    return new math.OperatorNode(op.op as never, op.fn as never, op.args.map(normalize));
  }
  if (n.type === 'OperatorNode' && LOGIC.has(op.fn)) {
    return new math.OperatorNode(op.op as never, op.fn as never, op.args.map(normalizeCondition));
  }
  throw new ParseIssue('invalid-condition');
}

/** Koordinat ve sabit adları fonksiyon olamaz: x(y+1) her zaman çarpımdır. */
const NOT_CALLABLE = new Set(['x', 'y', 'z', 'u', 'v', 't', 'e', 'pi', 'i']);

/** Tek bir ad (tek harf, Yunan harfi, alt indisli) ve koordinat/sabit değil. */
export function isUserCallName(name: string): boolean {
  const tokens = tokenizeName(name);
  return tokens.length === 1 && !/^\d/.test(name) && !NOT_CALLABLE.has(name);
}

/** Kullanıcı fonksiyonu çağrısı mı (yerleşik fonksiyon değil)? */
export function isUserCall(node: MathNode): node is FunctionNode {
  return node.type === 'FunctionNode' && !((node as FunctionNode).fn.name in FUNCTIONS);
}

/**
 * Değişken adları tek harftir: "xy" → x·y, "x2" → x·2, "atheta" → a·theta.
 * Alt indisli adlar (a_1) ve Yunan harf adları bütün kalır.
 */
export function splitSymbol(name: string): MathNode {
  return implicitProduct(tokenizeName(name).map(toNode));
}

function toNode(token: string): MathNode {
  return /^\d/.test(token) ? new math.ConstantNode(Number(token)) : new math.SymbolNode(token);
}

export function tokenizeName(name: string): string[] {
  const tokens: string[] = [];
  let i = 0;
  while (i < name.length) {
    const rest = name.slice(i);
    const digits = /^\d+(\.\d+)?/.exec(rest)?.[0];
    let token = digits ?? MULTI_LETTER_SYMBOLS.find((s) => rest.startsWith(s)) ?? [...rest][0]!;
    // Alt indis harfe bağlıdır: a_1, x_0, theta_k
    if (!digits) token += /^_\w+/.exec(rest.slice(token.length))?.[0] ?? '';
    tokens.push(token);
    i += token.length;
  }
  return tokens;
}

function implicitProduct(factors: MathNode[]): MathNode {
  return factors.reduce((acc, f) => new math.OperatorNode('*', 'multiply', [acc, f], true));
}
