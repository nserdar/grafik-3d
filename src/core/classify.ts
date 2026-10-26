import type { MathNode, SymbolNode } from 'mathjs';
import { ParseIssue, type Issue } from './issues.ts';
import { math } from './math.ts';
import { parseExpression } from './normalize.ts';
import { preprocess, splitCall, splitTopLevel, splitTuple } from './text.ts';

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
  | { kind: 'surface'; name?: string; comps: Vec3<MathNode>; deps: string[] }
  | { kind: 'curve'; name?: string; comps: Vec3<MathNode>; deps: string[] }
  | { kind: 'field'; name?: string; comps: Vec3<MathNode>; deps: string[] }
  | { kind: 'point'; name?: string; comps: Vec3<MathNode>; deps: string[] }
  /** <a,b,c> (orijinden) ya da vector(A, B): A'dan B'ye ok. */
  | { kind: 'vector'; name?: string; from: PointRef; to: PointRef; deps: string[] }
  | { kind: 'segment'; name?: string; from: PointRef; to: PointRef; deps: string[] }
  | { kind: 'parameter'; name: string; expr: MathNode; deps: string[] };

export type EntryKind = Entry['kind'];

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

function classifyUnsafe(s: string): Entry {
  const sides = splitTopLevel(s, '=');
  if (sides.length > 2) throw new ParseIssue('multiple-equals');

  if (sides.length === 1) return classifyBare(s);

  const [lhs, rhs] = [sides[0]!.trim(), sides[1]!.trim()];
  if (!lhs || !rhs) throw new ParseIssue('syntax', 'empty side');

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

/** Eşitliksiz satır: üçlü, vektör ya da z = f(x, y) kısaltması. */
function classifyBare(s: string): Entry {
  const call = classifyCall(s);
  if (call) return call;
  const tuple = splitTuple(s);
  if (tuple) return classifyTuple(tuple);

  const expr = parseExpression(s);
  const vars = variablesIn(expr);
  if (vars.has('z')) throw new ParseIssue('needs-equation');
  rejectVariables(vars, ['x', 'y']);
  if (vars.size === 0) throw new ParseIssue('not-an-object');
  return { kind: 'explicit', axis: 'z', expr, deps: depsOf([expr]) };
}

function classifyNamed(name: string, rhs: string): Entry {
  const call = classifyCall(rhs);
  if (call) return { ...call, name };
  const tuple = splitTuple(rhs);
  if (tuple) return { ...classifyTuple(tuple), name };

  const expr = parseExpression(rhs);
  if (variablesIn(expr).size > 0) throw new ParseIssue('named-expression', name);
  return { kind: 'parameter', name, expr, deps: depsOf([expr]) };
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

function depsOfRefs(refs: PointRef[]): string[] {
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

function depsOf(nodes: MathNode[]): string[] {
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
