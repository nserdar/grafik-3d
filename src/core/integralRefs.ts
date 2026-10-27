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
    if (targetId) refs[id] = { op: entry.op, fieldId, targetId };
  }
  return { refs, issues: out };
}
