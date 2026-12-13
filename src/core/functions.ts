import type { ConstantNode, FunctionNode, MathNode, SymbolNode } from 'mathjs';
import { ARC, depsOf, depsOfRefs, type Entry, type PointRef, type Vec3 } from './classify.ts';
import { ParseIssue, type Issue } from './issues.ts';
import { math } from './math.ts';
import {
  COMPONENT,
  FUNCTIONS,
  isUserCall,
  PARTIAL,
  POINT_COMPONENT,
  vectorOperatorComponent,
} from './normalize.ts';

type FunctionEntry = Extract<Entry, { kind: 'function' }>;
type FieldEntry = Extract<Entry, { kind: 'field' }>;

/** Açılımın sembol tablosu: kullanıcı fonksiyonları ve adlı vektör alanları. */
interface Context {
  functions: Map<string, FunctionEntry>;
  fields: Map<string, FieldEntry>;
  /** Adlı noktalar: charges(A, q) içindeki koordinatlar için. */
  points: Map<string, Extract<Entry, { kind: 'point' }>>;
}

/**
 * Kullanıcı fonksiyonlarını liste düzeyinde açar: her çağrının yerine gövde konur
 * (argümanlar parantez içinde yerleştirilir). Sonuçta hiçbir satırda kullanıcı çağrısı kalmaz;
 * kod üretimi, türevler ve sınıflandırma açılmış ifadeyle değişmeden çalışır.
 *
 * Çağrı/çarpım belirsizliği sembol tablosuyla çözülür: `a(x+1)` — a tanımlı bir fonksiyonsa
 * çağrı, değilse a·(x+1) çarpımı (a parametre olur, "kaydırıcı ekle" önerilir).
 *
 * Vektör analizi işleçleri de burada açılır: ∂e/∂v sembolik türevle (math.js), F'nin
 * bileşenleri adlı alan tablosundan; div F, grad f, curl F ve div(grad f) gibi bileşimler.
 *
 * Hatalar ilgili satıra yazılır: argüman sayısı, döngüsel tanım (f → g → f), tanımsız çok
 * argümanlı çağrı, alan olmayan div/curl argümanı. Açılımdan sonra bağımlılıklar yeniden hesaplanır.
 */
export function expandFunctions(rows: readonly { id: string; entry: Entry }[]): {
  entries: Record<string, Entry>;
  issues: Record<string, Issue>;
} {
  const nameOf = (e: Entry) =>
    e.kind === 'function' || (e.kind === 'field' && e.name) ? e.name : undefined;
  const count = new Map<string, number>();
  for (const { entry } of rows) {
    const name = nameOf(entry);
    if (name) count.set(name, (count.get(name) ?? 0) + 1);
  }
  // Aynı adla iki tanım: hiçbiri kullanılmaz (çift tanım hatası resolveParams'ta).
  const ctx: Context = { functions: new Map(), fields: new Map(), points: new Map() };
  const pointCount = new Map<string, number>();
  for (const { entry } of rows) {
    if (entry.kind === 'point' && entry.name) {
      pointCount.set(entry.name, (pointCount.get(entry.name) ?? 0) + 1);
    }
  }
  for (const { entry } of rows) {
    if (entry.kind === 'point' && entry.name && pointCount.get(entry.name) === 1) {
      ctx.points.set(entry.name, entry);
    }
  }
  for (const { entry } of rows) {
    const name = nameOf(entry);
    if (!name || count.get(name) !== 1) continue;
    if (entry.kind === 'function') ctx.functions.set(name, entry);
    if (entry.kind === 'field') ctx.fields.set(name, entry);
  }

  const entries: Record<string, Entry> = {};
  const issues: Record<string, Issue> = {};
  for (const { id, entry } of rows) {
    try {
      const name = nameOf(entry);
      const stack = name ? [name] : [];
      entries[id] = expandEntry(entry, (n) => expand(n, ctx, stack));
    } catch (e) {
      if (!(e instanceof ParseIssue)) throw e;
      issues[id] = e.toIssue();
      entries[id] = { kind: 'error', issue: e.toIssue() };
    }
  }
  return { entries, issues };
}

function expand(node: MathNode, ctx: Context, stack: string[]): MathNode {
  if (node.type === 'FunctionNode') {
    const fn = node as FunctionNode;
    const name = fn.fn.name;
    if (name === COMPONENT) {
      return componentOf(fn.args[0]!, (fn.args[1] as ConstantNode).value as number, ctx, stack);
    }
    if (name === POINT_COMPONENT) {
      const pname = (fn.args[0] as SymbolNode).name;
      const point = ctx.points.get(pname);
      if (!point) throw new ParseIssue('invalid-point', pname);
      const i = (fn.args[1] as ConstantNode).value as number;
      return new math.ParenthesisNode(expand(point.comps[i]!, ctx, stack));
    }
    if (name === PARTIAL) {
      return derivativeOf(fn.args[0]!, (fn.args[1] as SymbolNode).name, ctx, stack);
    }
    if (name === 'grad' || name === 'curl') throw new ParseIssue('vector-in-scalar');
  }
  if (isUserCall(node)) {
    const call = node as FunctionNode;
    const name = call.fn.name;
    const args = call.args.map((a) => expand(a, ctx, stack));
    const def = ctx.functions.get(name);
    if (def) {
      if (stack.includes(name)) throw new ParseIssue('cycle', name);
      if (def.args.length !== args.length) throw new ParseIssue('arity', name);
      const body = substitute(def.expr, def.args, args);
      return new math.ParenthesisNode(expand(body, ctx, [...stack, name]));
    }
    if (args.length === 1) {
      return new math.OperatorNode('*', 'multiply', [
        new math.SymbolNode(name),
        new math.ParenthesisNode(args[0]!),
      ]);
    }
    throw new ParseIssue('unknown-function', name);
  }
  // Çocukları aç; FunctionNode'un `fn` alanı (yerleşik fonksiyon adı) dokunulmadan kalır.
  return node.map((child, path) => (path === 'fn' ? child : expand(child, ctx, stack)));
}

const unwrap = (n: MathNode): MathNode =>
  n.type === 'ParenthesisNode' ? unwrap((n as unknown as { content: MathNode }).content) : n;

/** F'nin i'inci bileşeni: adlı alandan ya da grad/curl tanımından. */
function componentOf(arg: MathNode, i: number, ctx: Context, stack: string[]): MathNode {
  const a = unwrap(arg);
  if (a.type === 'SymbolNode') {
    const name = (a as SymbolNode).name;
    const field = ctx.fields.get(name);
    // Biot–Savart alanının sembolik bileşeni yok: div/curl/bileşen sayısal olarak (problarla) incelenir.
    if (field?.wires) throw new ParseIssue('unsupported', 'biotsavart');
    if (!field) throw new ParseIssue('not-a-field', name);
    if (stack.includes(name)) throw new ParseIssue('cycle', name);
    return new math.ParenthesisNode(expand(field.comps[i]!, ctx, [...stack, name]));
  }
  if (a.type === 'FunctionNode') {
    const op = (a as FunctionNode).fn.name;
    if (op === 'grad' || op === 'curl') {
      return expand(vectorOperatorComponent(op, (a as FunctionNode).args[0]!, i), ctx, stack);
    }
  }
  throw new ParseIssue('not-a-field');
}

/**
 * ∂e/∂v, sembolik. `e` bir fonksiyon adıysa (grad f) kendi argümanlarıyla çağrılır: f(x, y).
 * Türev açılmış ifadeden alınır ve sadeleştirilir; sonuçta yalnızca desteklenen fonksiyonlar kalmalı.
 */
function derivativeOf(arg: MathNode, v: string, ctx: Context, stack: string[]): MathNode {
  let e = arg;
  const a = unwrap(arg);
  if (a.type === 'SymbolNode') {
    const name = (a as SymbolNode).name;
    const def = ctx.functions.get(name);
    if (def)
      e = new math.FunctionNode(
        name,
        def.args.map((s) => new math.SymbolNode(s)),
      );
    else if (ctx.fields.has(name)) throw new ParseIssue('vector-in-scalar');
  }
  const expanded = expand(e, ctx, stack);
  let d: MathNode;
  try {
    d = math.derivative(expanded, v);
  } catch {
    throw new ParseIssue('unsupported', 'derivative');
  }
  d.traverse((n) => {
    if (n.type === 'FunctionNode' && !((n as FunctionNode).fn.name in FUNCTIONS)) {
      throw new ParseIssue('unsupported', 'derivative');
    }
  });
  return new math.ParenthesisNode(d);
}

/** Gövdedeki argüman adlarını verilen ifadelerle değiştirir (her biri parantez içinde). */
function substitute(body: MathNode, params: readonly string[], args: readonly MathNode[]) {
  return body.transform((n, path) => {
    if (n.type !== 'SymbolNode' || path === 'fn') return n;
    const i = params.indexOf((n as SymbolNode).name);
    return i < 0 ? n : new math.ParenthesisNode(args[i]!);
  });
}

/** Girdideki tüm ifadelere `f` uygular ve bağımlılıkları yeniden hesaplar. */
function expandEntry(entry: Entry, f: (n: MathNode) => MathNode): Entry {
  const vec = (c: Vec3<MathNode>) => c.map(f) as Vec3<MathNode>;
  const ref = (r: PointRef): PointRef => ('name' in r ? r : { tuple: vec(r.tuple) });
  switch (entry.kind) {
    case 'empty':
    case 'error':
    case 'integral':
    case 'robot':
      return entry;
    case 'explicit':
    case 'implicit':
    case 'parameter':
    case 'frame': {
      const expr = f(entry.expr);
      return { ...entry, expr, deps: depsOf([expr]) };
    }
    case 'function': {
      const expr = f(entry.expr);
      return { ...entry, expr, deps: depsOf([expr]).filter((d) => !entry.args.includes(d)) };
    }
    case 'field': {
      if (entry.wires) {
        const wires = entry.wires.map((w) => ({ ...w, current: f(w.current) }));
        return { ...entry, wires, deps: depsOf(wires.map((w) => w.current)) };
      }
      const comps = vec(entry.comps);
      const sources = entry.sources?.map((s) => ({ p: vec(s.p), q: f(s.q) }));
      return { ...entry, comps, deps: depsOf(comps), ...(sources ? { sources } : {}) };
    }
    case 'surface':
    case 'curve':
    case 'point': {
      const comps = vec(entry.comps);
      return { ...entry, comps, deps: depsOf(comps) };
    }
    case 'particle': {
      const start = ref(entry.start);
      const velocity = ref(entry.velocity);
      const k = f(entry.k);
      if (entry.mode === 'frenet' && entry.tau) {
        const tau = f(entry.tau);
        return { ...entry, k, tau, deps: depsOf([k, tau]).filter((d) => d !== ARC) };
      }
      const deps = new Set([...depsOfRefs([start, velocity]), ...depsOf([k])]);
      return { ...entry, start, velocity, k, deps: [...deps].sort() };
    }
    case 'vector':
    case 'segment': {
      const from = ref(entry.from);
      const to = ref(entry.to);
      return { ...entry, from, to, deps: depsOfRefs([from, to]) };
    }
  }
}

/** (x, y) fonksiyonu: Desmos'taki gibi tanımı z = f(x, y) yüzeyi olarak da çizilir. */
export function isSurfaceFunction(entry: Entry): entry is FunctionEntry {
  return entry.kind === 'function' && entry.args.join(',') === 'x,y';
}
