import { looksLikeFrame, matrixLiterals } from './frames.ts';
import type { FunctionNode, MathNode, SymbolNode } from 'mathjs';
import { ParseIssue, type Issue } from './issues.ts';
import { coulombField, type Source } from './charges.ts';
import { dipoleField, type Dipole } from './dipole.ts';
import { math } from './math.ts';
import {
  isUserCallName,
  normalizeCondition,
  parseExpression,
  pointComponent,
  vectorOperatorComponent,
} from './normalize.ts';
import {
  extractRestrictions,
  preprocess,
  rewritePiecewise,
  splitCall,
  splitTopLevel,
  splitTuple,
} from './text.ts';

export type Axis = 'x' | 'y' | 'z';
export type Vec3<T> = [T, T, T];

/** Listedeki bir satırın anlamı. `deps`: ifadede geçen kullanıcı parametreleri (a, c, …). */
export type Entry =
  | { kind: 'empty' }
  | { kind: 'error'; issue: Issue }
  /** axis = expr(diğer iki koordinat) */
  | { kind: 'explicit'; axis: Axis; expr: MathNode; deps: string[] }
  /** expr(x, y, z) = 0 */
  | { kind: 'implicit'; expr: MathNode; deps: string[] }
  /**
   * coords: silindirik/küresel girişten (r = f(θ, z), z = f(r, θ), ρ = f(θ, φ)) çevrilmiş
   * yüzey; u = θ, v = ikinci değişken. Bkz. POLAR_FORMS.
   */
  | {
      kind: 'surface';
      name?: string;
      comps: Vec3<MathNode>;
      deps: string[];
      coords?: PolarCoords;
    }
  | { kind: 'curve'; name?: string; comps: Vec3<MathNode>; deps: string[] }
  /** sources: charges(…) ile kurulan alanda nokta yükleri (eşpotansiyel ve alan çizgileri için). */
  /**
   * wires: biotsavart(C, I, …) ile kurulan alanda akım taşıyan adlı eğriler. Bu alanın
   * sembolik bileşenleri yoktur (comps sıfır); değerlendirme sayısaldır (core/biotSavart.ts).
   */
  | {
      kind: 'field';
      name?: string;
      comps: Vec3<MathNode>;
      deps: string[];
      sources?: Source[];
      wires?: WireRef[];
    }
  | { kind: 'point'; name?: string; comps: Vec3<MathNode>; deps: string[] }
  /** 4 × 4 homojen dönüşüm (koordinat çerçevesi); deps hem parametre hem çerçeve adları. */
  | { kind: 'frame'; name?: string; expr: MathNode; deps: string[] }
  /**
   * DH tablolu robot ("R = dh"): tablo satırın ayarındadır; hücreler liste düzeyinde
   * ayrıştırılıp `links`'e konur (analyze.ts). Ad varsa uç çerçevesi T₀ₙ o addır.
   */
  | { kind: 'robot'; name?: string; links: RobotLink[]; deps: string[] }
  /** <a,b,c> (orijinden) ya da vector(A, B): A'dan B'ye ok. */
  | { kind: 'vector'; name?: string; from: PointRef; to: PointRef; deps: string[] }
  | { kind: 'segment'; name?: string; from: PointRef; to: PointRef; deps: string[] }
  | { kind: 'parameter'; name: string; expr: MathNode; deps: string[] }
  /** f(x, y) = expr. args: yerel değişkenler; deps: gövdenin kullandığı parametreler. */
  | { kind: 'function'; name: string; args: string[]; expr: MathNode; deps: string[] }
  /**
   * lineint(F, C), flux(F, S), stokes(F, S), gauss(F, S): adlı alan ve adlı eğri/yüzey
   * üzerinde integral. Adlar sınıflandırmada değil, liste düzeyinde çözülür.
   */
  | {
      kind: 'integral';
      name?: string;
      op: IntegralOp;
      field: string;
      target: string;
      /** faraday(B, S, T): taranan kaydırıcının adı (Φ_B(T) ve ε = −dΦ/dT). */
      param?: string;
    }
  /**
   * particle(E, B, P, V, k): E ve B adlı alanlarında (0 = yok) P'den V hızıyla çıkan,
   * yük/kütle oranı k olan parçacığın yörüngesi (Boris itici; süre satırın t aralığı).
   */
  | {
      kind: 'particle';
      name?: string;
      e: string | null;
      b: string | null;
      start: PointRef;
      velocity: PointRef;
      k: MathNode;
      deps: string[];
      /**
       * flow(F, P): x′ = F(x) yörüngesi (yük, hız ve B yok). frenet(κ, τ): eğrilik ve
       * burulmadan eğri (k = κ(s), tau = τ(s); s yay uzunluğu, aralığı satırın t aralığı).
       */
      mode?: 'flow' | 'frenet';
      tau?: MathNode;
    };

/** Biot–Savart teli: adlı eğri ve akım ifadesi. */
export interface WireRef {
  curve: string;
  current: MathNode;
}

export type IntegralOp = 'lineint' | 'flux' | 'stokes' | 'gauss' | 'faraday';
export const INTEGRAL_OPS: readonly IntegralOp[] = [
  'lineint',
  'flux',
  'stokes',
  'gauss',
  'faraday',
];

export type EntryKind = Entry['kind'];

/** cylindrical: r = f(θ, z); polar: z = f(r, θ); spherical: ρ = f(θ, φ) (φ: kutup açısı). */
export type PolarCoords = 'cylindrical' | 'polar' | 'spherical';

/**
 * Silindirik/küresel giriş biçimleri: sol taraf, satırı bu biçime sokan sağ taraf adları,
 * u ve v'ye karşılık gelen adlar. θ, φ ve r yalnızca bu satırlarda değişkendir; başka
 * satırlarda parametre adı olarak kullanılabilirler (θ = π/4).
 */
const POLAR_FORMS: Record<
  string,
  { coords: PolarCoords; triggers: string[]; u: string; v: string }
> = {
  r: { coords: 'cylindrical', triggers: ['theta', 'z'], u: 'theta', v: 'z' },
  z: { coords: 'polar', triggers: ['theta'], u: 'theta', v: 'r' },
  rho: { coords: 'spherical', triggers: ['theta', 'phi'], u: 'theta', v: 'phi' },
};

/** Nokta argümanı: doğrudan bir üçlü ya da adlı bir nokta (p). */
export type PointRef = { tuple: Vec3<MathNode> } | { name: string };

const ORIGIN = (): PointRef => ({
  tuple: [new math.ConstantNode(0), new math.ConstantNode(0), new math.ConstantNode(0)],
});

const COORDS = ['x', 'y', 'z'] as const;
/** Nesne türünü belirleyen değişkenler. */
const VARIABLES = new Set(['x', 'y', 'z', 'u', 'v', 't']);
/** İfadelerde serbestçe kullanılabilen sabitler. */
const CONSTANTS = new Set(['pi', 'e']);
/** Kullanıcının parametre adı olarak seçemeyeceği adlar. */
const RESERVED = new Set([...VARIABLES, ...CONSTANTS, 'i']);

/** Adlandırma kuralı: tek harf ya da Yunan harf adı, isteğe bağlı alt indisle. */
const NAME_RE = /^(\p{L}|[A-Za-z]+)(_\w+)?$/u;

/** Bir giriş satırını sınıflandırır. Hata fırlatmaz; sorunları `error` girdisi olarak döndürür. */
export function classify(text: string): Entry {
  const s = preprocess(text);
  if (!s) return { kind: 'empty' };
  try {
    return classifyUnsafe(s);
  } catch (e) {
    if (e instanceof ParseIssue) return { kind: 'error', issue: e.toIssue() };
    throw e;
  }
}

function classifyUnsafe(line: string): Entry {
  // Satır sonundaki {koşul} kısıtları bütün nesneye uygulanır (Desmos'taki gibi).
  const { body: s, conditions } = extractRestrictions(line);
  if (!s) throw new ParseIssue('syntax', 'empty');
  const entry = classifyBody(s);
  return conditions.length > 0 ? restrict(entry, conditions.map(parseCondition)) : entry;
}

function classifyBody(s: string): Entry {
  const sides = splitTopLevel(s, '=');
  if (sides.length > 2) throw new ParseIssue('multiple-equals');
  if (ROBOT_RE.test(sides[sides.length - 1]!.trim())) return classifyRobot(sides);
  if (looksLikeFrame(s)) return classifyFrame(sides);

  if (sides.length === 1) return classifyBare(s);

  const [lhs, rhs] = [sides[0]!.trim(), sides[1]!.trim()];
  if (!lhs || !rhs) throw new ParseIssue('syntax', 'empty side');

  // Fonksiyon tanımı: f(x, y) = …, r(t) = (…)
  const def = functionHead(lhs);
  if (def) return classifyFunction(def.name, def.args, rhs);

  // Silindirik/küresel: r = f(θ, z), z = f(r, θ), ρ = f(θ, φ)
  const polar = classifyPolar(lhs, rhs);
  if (polar) return polar;

  // Adlı tanım: F = (…), u = <…>, a = 2
  if (NAME_RE.test(lhs) && !COORDS.includes(lhs as Axis) && isSingleSymbol(lhs)) {
    if (RESERVED.has(lhs)) throw new ParseIssue('reserved-name', lhs);
    return classifyNamed(lhs, rhs);
  }

  if (splitTuple(lhs) || splitTuple(rhs)) throw new ParseIssue('invalid-equation');

  const left = parseExpression(lhs);
  const right = parseExpression(rhs);
  const rightVars = variablesIn(right);

  // z = f(x, y) (ve x = …, y = …): sağ taraf eksenin kendisini içermiyorsa açık yüzey
  if (COORDS.includes(lhs as Axis) && !rightVars.has(lhs)) {
    const axis = lhs as Axis;
    rejectVariables(
      rightVars,
      COORDS.filter((c) => c !== axis),
    );
    return { kind: 'explicit', axis, expr: right, deps: depsOf([right]) };
  }

  const expr = new math.OperatorNode('-', 'subtract', [left, new math.ParenthesisNode(right)]);
  const vars = variablesIn(expr);
  rejectVariables(vars, COORDS);
  if (vars.size === 0) throw new ParseIssue('not-an-object');
  return { kind: 'implicit', expr, deps: depsOf([expr]) };
}

/**
 * Silindirik/küresel satırı u, v parametrik yüzeyine çevirir. Sağ tarafta θ (ya da biçimin
 * ikinci değişkeni) yoksa null: r = 2 ve ρ = 1 gibi satırlar parametre olarak kalır.
 */
function classifyPolar(lhs: string, rhs: string): Extract<Entry, { kind: 'surface' }> | null {
  const form = POLAR_FORMS[lhs];
  if (!form || splitTuple(rhs)) return null;
  const expr = parseExpression(rhs);
  const symbols = symbolsIn(expr);
  if (!form.triggers.some((n) => symbols.has(n))) return null;
  // Biçimin kendi adları dışında koordinat değişkeni olamaz (r = xθ anlamsız).
  rejectVariables(
    variablesIn(expr),
    [form.u, form.v].filter((n) => VARIABLES.has(n)),
  );
  const f = new math.ParenthesisNode(polarToUV(expr, form.coords));
  const u = new math.SymbolNode('u');
  const v = new math.SymbolNode('v');
  const op = (o: string, fn: string, a: MathNode, b: MathNode) =>
    new math.OperatorNode(o as '*', fn as 'multiply', [a, b]);
  const call = (name: string, a: MathNode) => new math.FunctionNode(name, [a]);
  let comps: Vec3<MathNode>;
  if (form.coords === 'cylindrical') {
    comps = [op('*', 'multiply', f, call('cos', u)), op('*', 'multiply', f, call('sin', u)), v];
  } else if (form.coords === 'polar') {
    comps = [op('*', 'multiply', v, call('cos', u)), op('*', 'multiply', v, call('sin', u)), f];
  } else {
    const s = op('*', 'multiply', f, call('sin', v));
    comps = [
      op('*', 'multiply', s, call('cos', u)),
      op('*', 'multiply', s, call('sin', u)),
      op('*', 'multiply', f, call('cos', v)),
    ];
  }
  return { kind: 'surface', comps, deps: depsOf(comps), coords: form.coords };
}

/** θ → u ve biçimin ikinci değişkeni → v. */
function polarToUV(node: MathNode, coords: PolarCoords): MathNode {
  const form = Object.values(POLAR_FORMS).find((f) => f.coords === coords)!;
  return node.transform((n) => {
    if (n.type !== 'SymbolNode') return n;
    const name = (n as SymbolNode).name;
    if (name === form.u) return new math.SymbolNode('u');
    if (name === form.v) return new math.SymbolNode('v');
    return n;
  });
}

/** Eşitliksiz satır: üçlü, vektör ya da z = f(x, y) kısaltması. */
function classifyBare(s: string): Entry {
  const call = classifyCall(s);
  if (call) return call;
  const integral = classifyIntegral(s);
  if (integral) return integral;
  const charges = classifyCharges(s);
  if (charges) return charges;
  const dipoles = classifyDipoles(s);
  if (dipoles) return dipoles;
  const wires = classifyWires(s);
  if (wires) return wires;
  const particle = classifyParticle(s) ?? classifyFlow(s) ?? classifyFrenet(s);
  if (particle) return particle;
  const tuple = splitTuple(s);
  if (tuple) return classifyTuple(tuple);

  const expr = parseExpression(s);
  const field = vectorOperator(expr);
  if (field) return { kind: 'field', comps: field, deps: depsOf(field) };
  const vars = variablesIn(expr);
  if (vars.has('z')) throw new ParseIssue('needs-equation');
  rejectVariables(vars, ['x', 'y']);
  if (vars.size === 0) throw new ParseIssue('not-an-object');
  return { kind: 'explicit', axis: 'z', expr, deps: depsOf([expr]) };
}

/** "dh" anahtar sözcüğü (MathLive harf harf "d h" verebilir). */
const ROBOT_RE = /^d\s*h$/i;

export interface RobotLink {
  theta: MathNode;
  d: MathNode;
  a: MathNode;
  alpha: MathNode;
  convention: 'std' | 'mdh';
}

function classifyRobot(sides: string[]): Entry {
  if (sides.length === 1) return { kind: 'robot', links: [], deps: [] };
  const lhs = sides[0]!.trim();
  if (!NAME_RE.test(lhs) || !isSingleSymbol(lhs) || COORDS.includes(lhs as Axis))
    throw new ParseIssue('invalid-equation');
  if (RESERVED.has(lhs)) throw new ParseIssue('reserved-name', lhs);
  return { kind: 'robot', name: lhs, links: [], deps: [] };
}

/** T = rotz(θ)·trans(1, 0, 0), T = [[…]] ya da adsız çerçeve ifadesi. */
function classifyFrame(sides: string[]): Entry {
  let name: string | undefined;
  if (sides.length === 2) {
    const lhs = sides[0]!.trim();
    if (!NAME_RE.test(lhs) || !isSingleSymbol(lhs) || COORDS.includes(lhs as Axis))
      throw new ParseIssue('invalid-equation');
    if (RESERVED.has(lhs)) throw new ParseIssue('reserved-name', lhs);
    name = lhs;
  }
  const rhs = sides[sides.length - 1]!.trim();
  if (!rhs) throw new ParseIssue('syntax', 'empty side');
  const expr = parseExpression(matrixLiterals(rhs));
  rejectVariables(variablesIn(expr), []);
  return { kind: 'frame', ...(name ? { name } : {}), expr, deps: depsOf([expr]) };
}

function classifyNamed(name: string, rhs: string): Entry {
  const call = classifyCall(rhs);
  if (call) return { ...call, name };
  const integral = classifyIntegral(rhs);
  if (integral) return { ...integral, name };
  const charges = classifyCharges(rhs);
  if (charges) return { ...charges, name };
  const dipoles = classifyDipoles(rhs);
  if (dipoles) return { ...dipoles, name };
  const wires = classifyWires(rhs);
  if (wires) return { ...wires, name };
  const particle = classifyParticle(rhs) ?? classifyFlow(rhs) ?? classifyFrenet(rhs);
  if (particle) return { ...particle, name };
  const tuple = splitTuple(rhs);
  if (tuple) return { ...classifyTuple(tuple), name };

  const expr = parseExpression(rhs);
  const field = vectorOperator(expr);
  if (field) return { kind: 'field', name, comps: field, deps: depsOf(field) };
  if (variablesIn(expr).size > 0) throw new ParseIssue('named-expression', name);
  return { kind: 'parameter', name, expr, deps: depsOf([expr]) };
}

/**
 * "f(x, y)" biçiminde bir tanım başlığı ise ad ve argümanlar. Argümanların her biri tek bir ad
 * olmalı ve birbirinden farklı olmalı; değilse (a(x+1) gibi) tanım değil, çarpımdır.
 */
function functionHead(lhs: string): { name: string; args: string[] } | null {
  const m = /^(\p{L}[\p{L}\w]*)\s*\(/u.exec(lhs);
  if (!m || !isUserCallName(m[1]!)) return null;
  const call = splitCall(lhs, [m[1]!]);
  if (!call) return null;
  const args = call.args;
  const valid = args.every(
    (a) => NAME_RE.test(a) && isSingleSymbol(a) && !CONSTANTS.has(a) && a !== 'i',
  );
  if (!valid || new Set(args).size !== args.length || args.length === 0) return null;
  return call;
}

function classifyFunction(name: string, args: string[], rhs: string): Entry {
  const tuple = splitTuple(rhs);
  if (tuple) {
    // r(t) = (…) adlı eğri, S(u, v) = (…) adlı yüzey; diğer vektör değerli fonksiyonlar yok.
    const sorted = [...args].sort().join(',');
    if (tuple.brackets === '()' && (sorted === 't' || sorted === 'u,v')) {
      return { ...classifyTuple(tuple), name };
    }
    throw new ParseIssue('unsupported', 'vector-function');
  }
  const expr = parseExpression(rhs);
  // Gövde yalnızca kendi argümanlarını değişken olarak kullanabilir.
  rejectVariables(
    variablesIn(expr),
    args.filter((a) => VARIABLES.has(a)),
  );
  const deps = depsOf([expr]).filter((d) => !args.includes(d));
  return { kind: 'function', name, args, expr, deps };
}

type CallEntry = Extract<Entry, { kind: 'segment' | 'vector' }>;

/** segment(A, B) ve vector(A, B); A, B üçlü ya da adlı nokta. */
function classifyCall(s: string): CallEntry | null {
  const call = splitCall(s, ['segment', 'vector']);
  if (!call) return null;
  if (call.args.length !== 2) throw new ParseIssue('arity', call.name);
  const [from, to] = call.args.map(pointRef) as [PointRef, PointRef];
  const deps = depsOfRefs([from, to]);
  return { kind: call.name as 'segment' | 'vector', from, to, deps };
}

/** lineint(F, C) gibi integral çağrısı; argümanlar ad olmalı (faraday(B, S, T) üç argümanlı). */
function classifyIntegral(s: string): Extract<Entry, { kind: 'integral' }> | null {
  const call = splitCall(s, [...INTEGRAL_OPS]);
  if (!call) return null;
  const faraday = call.name === 'faraday';
  if (call.args.length !== (faraday ? 3 : 2)) throw new ParseIssue('arity', call.name);
  const [field, target, param] = call.args.map((a) => a.trim());
  for (const a of [field!, target!, ...(faraday ? [param!] : [])]) {
    if (!NAME_RE.test(a) || !isSingleSymbol(a) || RESERVED.has(a)) {
      throw new ParseIssue('integral-argument', a);
    }
  }
  return {
    kind: 'integral',
    op: call.name as IntegralOp,
    field: field!,
    target: target!,
    ...(faraday ? { param: param! } : {}),
  };
}

/**
 * charges(A, q₁, B, q₂, …): nokta–yük çiftleri. Nokta adlı (A) ya da üçlü; yük sabit ya da
 * parametre ifadesi. Adlı noktanın koordinatları liste düzeyinde açılır.
 */
function classifyCharges(s: string): Extract<Entry, { kind: 'field' }> | null {
  const call = splitCall(s, ['charges']);
  if (!call) return null;
  if (call.args.length < 2 || call.args.length % 2 !== 0) throw new ParseIssue('arity', 'charges');
  const sources: Source[] = [];
  for (let i = 0; i < call.args.length; i += 2) {
    const ref = pointRef(call.args[i]!);
    const q = parseExpression(call.args[i + 1]!);
    rejectVariables(variablesIn(q), []);
    const p =
      'name' in ref
        ? ([0, 1, 2].map((k) => pointComponent(ref.name, k)) as Vec3<MathNode>)
        : ref.tuple;
    sources.push({ p, q });
  }
  const comps = coulombField(sources);
  return { kind: 'field', comps, deps: depsOf(comps), sources };
}

/**
 * dipole(P, m, …): manyetik dipol konumu–momenti çiftleri. Konum ve moment adlı nokta ya da
 * üçlü (parametre içerebilir: hareketli mıknatıs P = (0, 0, T)).
 */
function classifyDipoles(s: string): Extract<Entry, { kind: 'field' }> | null {
  const call = splitCall(s, ['dipole']);
  if (!call) return null;
  if (call.args.length < 2 || call.args.length % 2 !== 0) throw new ParseIssue('arity', 'dipole');
  const vec = (arg: string) => {
    const ref = pointRef(arg);
    return 'name' in ref
      ? ([0, 1, 2].map((k) => pointComponent(ref.name, k)) as Vec3<MathNode>)
      : ref.tuple;
  };
  const dipoles: Dipole[] = [];
  for (let i = 0; i < call.args.length; i += 2) {
    dipoles.push({ p: vec(call.args[i]!), m: vec(call.args[i + 1]!) });
  }
  const comps = dipoleField(dipoles);
  return { kind: 'field', comps, deps: depsOf(comps) };
}

/** biotsavart(C, I, …): adlı eğri–akım çiftleri. Eğriler liste düzeyinde çözülür. */
function classifyWires(s: string): Extract<Entry, { kind: 'field' }> | null {
  const call = splitCall(s, ['biotsavart']);
  if (!call) return null;
  if (call.args.length < 2 || call.args.length % 2 !== 0) {
    throw new ParseIssue('arity', 'biotsavart');
  }
  const wires: WireRef[] = [];
  for (let i = 0; i < call.args.length; i += 2) {
    const curve = call.args[i]!.trim();
    if (!NAME_RE.test(curve) || !isSingleSymbol(curve) || RESERVED.has(curve)) {
      throw new ParseIssue('integral-argument', curve);
    }
    const current = parseExpression(call.args[i + 1]!);
    rejectVariables(variablesIn(current), []);
    wires.push({ curve, current });
  }
  const zero = () => new math.ConstantNode(0);
  return {
    kind: 'field',
    comps: [zero(), zero(), zero()],
    deps: depsOf(wires.map((w) => w.current)),
    wires,
  };
}

/** particle(E, B, P, V, k); alan yerine 0 yazılabilir. */
function classifyParticle(s: string): Extract<Entry, { kind: 'particle' }> | null {
  const call = splitCall(s, ['particle']);
  if (!call) return null;
  if (call.args.length !== 5) throw new ParseIssue('arity', 'particle');
  const field = (a: string) => {
    const t = a.trim();
    if (t === '0') return null;
    if (!NAME_RE.test(t) || !isSingleSymbol(t) || RESERVED.has(t)) {
      throw new ParseIssue('integral-argument', t);
    }
    return t;
  };
  const e = field(call.args[0]!);
  const b = field(call.args[1]!);
  const start = pointRef(call.args[2]!);
  const velocity = pointRef(call.args[3]!);
  const k = parseExpression(call.args[4]!);
  rejectVariables(variablesIn(k), []);
  const deps = new Set([...depsOfRefs([start, velocity]), ...depsOf([k])]);
  return { kind: 'particle', e, b, start, velocity, k, deps: [...deps].sort() };
}

/** flow(F, P): F alanının P'den geçen yörüngesi, x′ = F(x); süre satırın t aralığı. */
function classifyFlow(s: string): Extract<Entry, { kind: 'particle' }> | null {
  const call = splitCall(s, ['flow']);
  if (!call) return null;
  if (call.args.length !== 2) throw new ParseIssue('arity', 'flow');
  const name = call.args[0]!.trim();
  if (!NAME_RE.test(name) || !isSingleSymbol(name) || RESERVED.has(name)) {
    throw new ParseIssue('integral-argument', name);
  }
  const start = pointRef(call.args[1]!);
  return {
    kind: 'particle',
    mode: 'flow',
    e: name,
    b: null,
    start,
    velocity: ORIGIN(),
    k: new math.ConstantNode(1),
    deps: depsOfRefs([start]),
  };
}

/** Frenet kipinde yay uzunluğu değişkeni (VARIABLES'ta değil: yalnızca burada serbest). */
export const ARC = 's';

/** frenet(κ, τ): κ(s) ve τ(s) ifadeleri; s dışında x, y, z, t, u, v kullanılamaz. */
function classifyFrenet(s: string): Extract<Entry, { kind: 'particle' }> | null {
  const call = splitCall(s, ['frenet']);
  if (!call) return null;
  if (call.args.length !== 2) throw new ParseIssue('arity', 'frenet');
  const [k, tau] = call.args.map((a) => parseExpression(a)) as [MathNode, MathNode];
  rejectVariables(variablesIn(k), []);
  rejectVariables(variablesIn(tau), []);
  return {
    kind: 'particle',
    mode: 'frenet',
    e: null,
    b: null,
    start: ORIGIN(),
    velocity: ORIGIN(),
    k,
    tau,
    deps: depsOf([k, tau]).filter((d) => d !== ARC),
  };
}

function pointRef(arg: string): PointRef {
  const tuple = splitTuple(arg);
  if (tuple && tuple.brackets === '()') {
    if (tuple.parts.length !== 3) throw new ParseIssue('tuple-size', String(tuple.parts.length));
    const comps = tuple.parts.map((p) => parseExpression(p.trim())) as Vec3<MathNode>;
    for (const c of comps) rejectVariables(variablesIn(c), []);
    return { tuple: comps };
  }
  if (NAME_RE.test(arg) && isSingleSymbol(arg) && !RESERVED.has(arg)) return { name: arg };
  throw new ParseIssue('invalid-point', arg);
}

export function depsOfRefs(refs: PointRef[]): string[] {
  const deps = new Set<string>();
  for (const r of refs) {
    if ('name' in r) deps.add(r.name);
    else for (const d of depsOf(r.tuple)) deps.add(d);
  }
  return [...deps].sort();
}

type TupleEntry = Extract<Entry, { kind: 'surface' | 'curve' | 'field' | 'point' | 'vector' }>;

function classifyTuple(tuple: NonNullable<ReturnType<typeof splitTuple>>): TupleEntry {
  if (tuple.parts.length !== 3) throw new ParseIssue('tuple-size', String(tuple.parts.length));
  const comps = tuple.parts.map((p) => parseExpression(p.trim())) as Vec3<MathNode>;
  const vars = new Set(comps.flatMap((c) => [...variablesIn(c)]));
  const deps = depsOf(comps);

  if (tuple.brackets === '<>') {
    rejectVariables(vars, []);
    return { kind: 'vector', from: ORIGIN(), to: { tuple: comps }, deps };
  }
  if (vars.size === 0) return { kind: 'point', comps, deps };

  const has = (names: string[]) => names.some((n) => vars.has(n));
  const groups = [has(['u', 'v']), has(['t']), has([...COORDS])].filter(Boolean).length;
  if (groups > 1) throw new ParseIssue('mixed-variables', [...vars].sort().join(','));
  if (has(['u', 'v'])) return { kind: 'surface', comps, deps };
  if (has(['t'])) return { kind: 'curve', comps, deps };
  return { kind: 'field', comps, deps };
}

function isSingleSymbol(text: string): boolean {
  try {
    return parseExpression(text).type === 'SymbolNode';
  } catch {
    return false;
  }
}

/** İfadede geçen tüm sembol adları (fonksiyon adları hariç). */
export function symbolsIn(node: MathNode): Set<string> {
  const names = new Set<string>();
  node.traverse((n, path) => {
    if (n.type === 'SymbolNode' && path !== 'fn') names.add((n as SymbolNode).name);
  });
  return names;
}

function variablesIn(node: MathNode): Set<string> {
  return new Set([...symbolsIn(node)].filter((n) => VARIABLES.has(n)));
}

export function depsOf(nodes: MathNode[]): string[] {
  const deps = new Set<string>();
  for (const n of nodes) {
    for (const name of symbolsIn(n)) {
      if (!VARIABLES.has(name) && !CONSTANTS.has(name)) deps.add(name);
    }
  }
  return [...deps].sort();
}

function rejectVariables(found: Set<string>, allowed: readonly string[]) {
  for (const v of found) {
    if (!allowed.includes(v)) throw new ParseIssue('unexpected-variable', v);
  }
}

/** "{0 < x < 2}" içeriğini koşul olarak ayrıştırır. */
function parseCondition(text: string): MathNode {
  const rewritten = rewritePiecewise(text);
  if (rewritten === null) throw new ParseIssue('misplaced-restriction');
  let node: MathNode;
  try {
    node = math.parse(rewritten);
  } catch (e) {
    throw new ParseIssue('syntax', e instanceof Error ? e.message : String(e));
  }
  return normalizeCondition(node);
}

/** Koşullar sağlanmadığında NaN: piecewise(k1, piecewise(k2, ifade)). */
function guard(expr: MathNode, conditions: MathNode[]): MathNode {
  return conditions.reduceRight<MathNode>(
    (acc, c) => new math.FunctionNode('piecewise', [c, acc]),
    expr,
  );
}

/**
 * Kısıtları girdiye uygular. Koşullar yalnızca nesnenin kendi değişkenlerini kullanabilir
 * (yüzeyde u, v; eğride t; örtük yüzeyde x, y, z). Açık yüzeyde eksenin kendisi de
 * kullanılabilir: z = x² {z < 3} — z yerine ifade konur.
 */
function restrict(entry: Entry, conditions: MathNode[]): Entry {
  const check = (allowed: readonly string[]) => {
    for (const c of conditions) rejectVariables(variablesIn(c), allowed);
  };
  const withDeps = (deps: string[]) => [...new Set([...deps, ...depsOf(conditions)])].sort();
  switch (entry.kind) {
    case 'explicit': {
      const axis = entry.axis;
      const conds = conditions.map((c) =>
        c.transform((n) =>
          n.type === 'SymbolNode' && (n as SymbolNode).name === axis
            ? new math.ParenthesisNode(entry.expr)
            : n,
        ),
      );
      for (const c of conds) rejectVariables(variablesIn(c), EXPLICIT_INPUTS_OF[axis]);
      return { ...entry, expr: guard(entry.expr, conds), deps: withDeps(entry.deps) };
    }
    case 'implicit':
      check(COORDS);
      return { ...entry, expr: guard(entry.expr, conditions), deps: withDeps(entry.deps) };
    case 'function':
      check(entry.args.filter((a) => VARIABLES.has(a)));
      return { ...entry, expr: guard(entry.expr, conditions), deps: withDeps(entry.deps) };
    case 'surface':
    case 'curve':
    case 'field': {
      // Silindirik/küresel satırın kısıtında θ ve ikinci değişken kullanılır: ρ = 1 {φ < π/2}
      const conds =
        entry.kind === 'surface' && entry.coords
          ? conditions.map((c) => polarToUV(c, entry.coords!))
          : conditions;
      for (const c of conds) {
        rejectVariables(
          variablesIn(c),
          entry.kind === 'surface' ? ['u', 'v'] : entry.kind === 'curve' ? ['t'] : COORDS,
        );
      }
      const comps = entry.comps.map((c) => guard(c, conds)) as Vec3<MathNode>;
      return { ...entry, comps, deps: [...new Set([...entry.deps, ...depsOf(conds)])].sort() };
    }
    case 'empty':
    case 'error':
      return entry;
    default:
      // Parametre, nokta, vektör, doğru parçası: kısıt anlamsız.
      throw new ParseIssue('unsupported', 'restriction');
  }
}

/** Açık yüzeyde koşulların kullanabileceği girdiler. */
const EXPLICIT_INPUTS_OF: Record<Axis, readonly string[]> = {
  z: ['x', 'y'],
  x: ['y', 'z'],
  y: ['x', 'z'],
};

/** Satırın tamamı grad(f) ya da curl(F) ise vektör alanının bileşenleri. */
function vectorOperator(expr: MathNode): Vec3<MathNode> | null {
  let n = expr;
  while (n.type === 'ParenthesisNode') n = (n as unknown as { content: MathNode }).content;
  if (n.type !== 'FunctionNode') return null;
  const fn = n as FunctionNode;
  const op = fn.fn.name;
  if (op !== 'grad' && op !== 'curl') return null;
  return [0, 1, 2].map((i) => vectorOperatorComponent(op, fn.args[0]!, i)) as Vec3<MathNode>;
}
