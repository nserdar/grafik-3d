import type { Entry, PointRef, Vec3 } from './classify.ts';
import { compile, type Params } from './compile.ts';
import type { Issue } from './issues.ts';

export type Point = Vec3<number>;

export interface ParamResolution {
  /** Hesaplanabilen tüm parametrelerin değerleri. */
  values: Params;
  /** Adlı noktaların konumları (p = (1, 2, a) gibi). */
  points: Readonly<Record<string, Point>>;
  /** Listede tanımı olan tüm adlar (hesaplanamasalar bile): "kaydırıcı ekle" bunları önermez. */
  defined: ReadonlySet<string>;
  /** Satır kimliği → sorun (tanımsız ad, döngü, çift tanım…). */
  issues: Record<string, Issue>;
}

/**
 * Listedeki parametre tanımlarını (a = 2, k = 2a) bağımlılık sırasıyla hesaplar ve
 * her satırın kullandığı adların tanımlı olup olmadığını denetler.
 *
 * - Aynı ad birden çok satırda tanımlıysa hiçbiri geçerli sayılmaz.
 * - Dairesel bağımlılıktaki (a = b, b = a) tüm satırlar 'cycle' alır.
 * - Tanımsız bir ada bağlı parametre de tanımsız sayılır; hata zinciri yukarı taşınır.
 */
export function resolveParams(rows: readonly { id: string; entry: Entry }[]): ParamResolution {
  const issues: Record<string, Issue> = {};
  const defs = new Map<string, { id: string; entry: Extract<Entry, { kind: 'parameter' }> }>();
  const pointDefs = new Map<string, { id: string; entry: Extract<Entry, { kind: 'point' }> }>();

  // Parametre ve nokta adları aynı ad uzayını paylaşır: aynı ad iki kez tanımlanamaz.
  const nameOf = (e: Entry) =>
    e.kind === 'parameter' || e.kind === 'function' || (e.kind === 'point' && e.name)
      ? e.name
      : undefined;
  const count = new Map<string, number>();
  for (const row of rows) {
    const name = nameOf(row.entry);
    if (name) count.set(name, (count.get(name) ?? 0) + 1);
  }
  for (const row of rows) {
    const name = nameOf(row.entry);
    if (!name) continue;
    if (count.get(name)! > 1) {
      issues[row.id] = { code: 'duplicate-name', detail: name };
    } else if (row.entry.kind === 'parameter') {
      defs.set(name, { id: row.id, entry: row.entry });
    } else if (row.entry.kind === 'point') {
      pointDefs.set(name, { id: row.id, entry: row.entry });
    }
  }

  const values: Record<string, number> = {};
  const state = new Map<string, 'visiting' | 'done' | 'failed'>();

  /** Adın değerini hesaplar; başarısızsa false döner. */
  const evaluate = (name: string, stack: string[]): boolean => {
    const s = state.get(name);
    if (s === 'done') return true;
    if (s === 'failed') return false;
    const def = defs.get(name);
    if (!def) return false;
    if (s === 'visiting') {
      // Döngüdeki tüm adlar: yığında `name`'den sonrakiler.
      for (const n of stack.slice(stack.indexOf(name))) {
        state.set(n, 'failed');
        const d = defs.get(n);
        if (d) issues[d.id] = { code: 'cycle', detail: n };
      }
      return false;
    }

    state.set(name, 'visiting');
    stack.push(name);
    const missing = def.entry.deps.filter((dep) => !evaluate(dep, stack));
    stack.pop();
    if (state.get(name) === 'failed') return false; // döngüde işaretlendi

    if (missing.length > 0) {
      state.set(name, 'failed');
      issues[def.id] ??= { code: 'undefined-symbol', detail: missing.join(',') };
      return false;
    }
    const value = compile(def.entry.expr, [])(values);
    if (!Number.isFinite(value)) {
      state.set(name, 'failed');
      issues[def.id] = { code: 'invalid-value', detail: name };
      return false;
    }
    values[name] = value;
    state.set(name, 'done');
    return true;
  };

  for (const name of defs.keys()) evaluate(name, []);

  // Adlı noktalar: bileşenleri yalnızca parametrelere bağlı olabilir.
  const points: Record<string, Point> = {};
  for (const [name, { id, entry }] of pointDefs) {
    const missing = entry.deps.filter((d) => !(d in values));
    if (missing.length > 0) {
      issues[id] = { code: 'undefined-symbol', detail: missing.join(',') };
      continue;
    }
    const p = entry.comps.map((c) => compile(c, [])(values)) as Point;
    if (p.every(Number.isFinite)) points[name] = p;
    else issues[id] = { code: 'invalid-value', detail: name };
  }

  // Diğer satırlar: kullandıkları adlar (parametre ya da nokta) tanımlı mı?
  for (const row of rows) {
    const e = row.entry;
    if (e.kind === 'parameter' || !('deps' in e) || issues[row.id]) continue;
    if (e.kind === 'point' && e.name) continue; // yukarıda denetlendi
    const missing = e.deps.filter((d) => !(d in values) && !(d in points));
    if (missing.length > 0) {
      issues[row.id] = { code: 'undefined-symbol', detail: missing.join(',') };
    }
  }

  return { values, points, issues, defined: new Set(count.keys()) };
}

/** Nokta argümanının konumu; tanımsızsa ya da sayı değilse null. */
export function resolvePoint(
  ref: PointRef,
  values: Params,
  points: Readonly<Record<string, Point>>,
): Point | null {
  if ('name' in ref) return points[ref.name] ?? null;
  const p = ref.tuple.map((c) => compile(c, [])(values)) as Point;
  return p.every(Number.isFinite) ? p : null;
}

/** Bir satırın yalnızca kullandığı parametreler: başka bir kaydırıcı oynarken iş değişmesin. */
export function pickParams(values: Params, deps: readonly string[]): Params {
  const out: Record<string, number> = {};
  for (const d of deps) if (d in values) out[d] = values[d]!;
  return out;
}
