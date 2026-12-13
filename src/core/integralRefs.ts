import type { Entry, IntegralOp } from './classify.ts';
import type { Issue } from './issues.ts';

type Named = Extract<Entry, { kind: 'field' | 'curve' | 'surface' }>;

/** Sabit vektör alanı F = (0, 0, 1) değişken içermediğinden adlı nokta olarak sınıflanır; alan sayılır. */
const accepts = (want: Named['kind'], kind: Entry['kind']) =>
  kind === want || (want === 'field' && kind === 'point');

/** Bir integral satırının çözülmüş başvuruları: alan ve eğri/yüzey satırları. */
export interface IntegralRefs {
  op: IntegralOp;
  fieldId: string;
  targetId: string;
  /** faraday: taranan kaydırıcının satırı. */
  paramId?: string;
}

/**
 * Integral satırlarındaki adları (F, C, S) listedeki adlı alan, eğri ve yüzeylere bağlar.
 * Ad yoksa tanımsız, türü yanlışsa ya da başvurulan satır hatalıysa sorun döner.
 */
export function resolveIntegralRefs(
  rows: readonly { id: string; entry: Entry }[],
  issues: Readonly<Record<string, Issue>>,
): { refs: Record<string, IntegralRefs>; issues: Record<string, Issue> } {
  const byName = new Map<string, { id: string; entry: Entry }[]>();
  for (const row of rows) {
    const e = row.entry;
    const name = 'name' in e ? e.name : undefined;
    if (!name || e.kind === 'integral') continue;
    byName.set(name, [...(byName.get(name) ?? []), row]);
  }

  const refs: Record<string, IntegralRefs> = {};
  const out: Record<string, Issue> = {};
  const find = (rowId: string, name: string, want: Named['kind'], label: string) => {
    const found = byName.get(name);
    if (!found) {
      out[rowId] = { code: 'undefined-symbol', detail: name };
      return null;
    }
    if (found.length > 1) {
      out[rowId] = { code: 'duplicate-name', detail: name };
      return null;
    }
    const row = found[0]!;
    if (!accepts(want, row.entry.kind)) {
      out[rowId] = { code: 'integral-target', detail: `${label}:${name}` };
      return null;
    }
    if (issues[row.id]) {
      out[rowId] = { code: 'integral-target', detail: `broken:${name}` };
      return null;
    }
    return row.id;
  };

  for (const { id, entry } of rows) {
    if (entry.kind !== 'integral') continue;
    const fieldId = find(id, entry.field, 'field', 'field');
    if (!fieldId) continue;
    const want = entry.op === 'lineint' ? 'curve' : 'surface';
    const targetId = find(id, entry.target, want, entry.op);
    if (!targetId) continue;
    if (entry.param !== undefined) {
      const param = rows.find((r) => r.entry.kind === 'parameter' && r.entry.name === entry.param);
      if (!param) {
        out[id] = { code: 'undefined-symbol', detail: entry.param };
        continue;
      }
      refs[id] = { op: entry.op, fieldId, targetId, paramId: param.id };
    } else refs[id] = { op: entry.op, fieldId, targetId };
  }
  return { refs, issues: out };
}

/** Parçacığın alan satırları (E ve/veya B). */
export interface ParticleRefs {
  eId: string | null;
  bId: string | null;
}

/**
 * particle(E, B, …) satırlarındaki alan adlarını çözer: alan ya da sabit alan (adlı nokta)
 * olmalı; satırları hatalıysa sorun döner.
 */
export function resolveParticleRefs(
  rows: readonly { id: string; entry: Entry }[],
  issues: Readonly<Record<string, Issue>>,
): { refs: Record<string, ParticleRefs>; issues: Record<string, Issue> } {
  const byName = new Map<string, { id: string; entry: Entry }[]>();
  for (const row of rows) {
    const e = row.entry;
    const name = 'name' in e ? e.name : undefined;
    if (name) byName.set(name, [...(byName.get(name) ?? []), row]);
  }
  const refs: Record<string, ParticleRefs> = {};
  const out: Record<string, Issue> = {};
  const find = (rowId: string, name: string | null): string | null | false => {
    if (name === null) return null;
    const found = byName.get(name);
    if (!found) out[rowId] = { code: 'undefined-symbol', detail: name };
    else if (found.length > 1) out[rowId] = { code: 'duplicate-name', detail: name };
    else if (!accepts('field', found[0]!.entry.kind)) {
      out[rowId] = { code: 'integral-target', detail: `field:${name}` };
    } else if (issues[found[0]!.id])
      out[rowId] = { code: 'integral-target', detail: `broken:${name}` };
    else return found[0]!.id;
    return false;
  };
  for (const { id, entry } of rows) {
    if (entry.kind !== 'particle') continue;
    const eId = find(id, entry.e);
    if (eId === false) continue;
    const bId = find(id, entry.b);
    if (bId === false) continue;
    refs[id] = { eId, bId };
  }
  return { refs, issues: out };
}

/**
 * biotsavart(C, I, …) alanlarındaki eğri adlarını listedeki adlı eğri satırlarına bağlar.
 * Eğri yoksa tanımsız, türü yanlışsa ya da eğri satırı hatalıysa sorun döner.
 */
export function resolveWireRefs(
  rows: readonly { id: string; entry: Entry }[],
  issues: Readonly<Record<string, Issue>>,
): { refs: Record<string, string[]>; issues: Record<string, Issue> } {
  const byName = new Map<string, { id: string; entry: Entry }[]>();
  for (const row of rows) {
    const e = row.entry;
    const name = 'name' in e ? e.name : undefined;
    if (name) byName.set(name, [...(byName.get(name) ?? []), row]);
  }
  const refs: Record<string, string[]> = {};
  const out: Record<string, Issue> = {};
  for (const { id, entry } of rows) {
    if (entry.kind !== 'field' || !entry.wires) continue;
    const ids: string[] = [];
    for (const w of entry.wires) {
      const found = byName.get(w.curve);
      let issue: Issue | null = null;
      if (!found) issue = { code: 'undefined-symbol', detail: w.curve };
      else if (found.length > 1) issue = { code: 'duplicate-name', detail: w.curve };
      else if (found[0]!.entry.kind !== 'curve') {
        issue = { code: 'integral-target', detail: `lineint:${w.curve}` };
      } else if (issues[found[0]!.id])
        issue = { code: 'integral-target', detail: `broken:${w.curve}` };
      if (issue) {
        out[id] = issue;
        break;
      }
      ids.push(found![0]!.id);
    }
    if (!out[id]) refs[id] = ids;
  }
  return { refs, issues: out };
}
