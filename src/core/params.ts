import type { Entry } from './classify.ts';
import { compile, type Params } from './compile.ts';
import type { Issue } from './issues.ts';

export interface ParamResolution {
  /** Hesaplanabilen tüm parametrelerin değerleri. */
  values: Params;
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
  const duplicates = new Set<string>();

  for (const row of rows) {
    if (row.entry.kind !== 'parameter') continue;
    const name = row.entry.name;
    if (defs.has(name)) duplicates.add(name);
    else defs.set(name, { id: row.id, entry: row.entry });
  }
  for (const row of rows) {
    if (row.entry.kind === 'parameter' && duplicates.has(row.entry.name)) {
      issues[row.id] = { code: 'duplicate-name', detail: row.entry.name };
    }
  }
  for (const name of duplicates) defs.delete(name);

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

  // Parametre olmayan satırlar: kullandıkları adlar tanımlı mı?
  for (const row of rows) {
    const e = row.entry;
    if (e.kind === 'parameter' || !('deps' in e) || issues[row.id]) continue;
    const missing = e.deps.filter((d) => !(d in values));
    if (missing.length > 0)
      issues[row.id] = { code: 'undefined-symbol', detail: missing.join(',') };
  }

  return { values, issues };
}

/** Bir satırın yalnızca kullandığı parametreler: başka bir kaydırıcı oynarken iş değişmesin. */
export function pickParams(values: Params, deps: readonly string[]): Params {
  const out: Record<string, number> = {};
  for (const d of deps) if (d in values) out[d] = values[d]!;
  return out;
}
