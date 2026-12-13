import { type Entry } from '../core/classify.ts';
import type { Params } from '../core/compile.ts';
import { formatNumber } from '../core/format.ts';
import { ISSUE_CATEGORY, type Issue, type IssueCategory } from '../core/issues.ts';
import { issueMessage, type Messages } from '../i18n/index.ts';
import { markerEnds, rangesValid } from '../state/analyze.ts';
import { isSurfaceFunction } from '../core/functions.ts';
import type { Point } from '../core/params.ts';
import { type PlotObject } from '../state/objects.ts';

/** Satırın durum satırı (tür, değer ya da hata); sahne özetinde de kullanılır. */
export function statusOf(
  t: Messages,
  obj: PlotObject,
  entry: Entry,
  issue: Issue | undefined,
  values: Params,
  points: Readonly<Record<string, Point>>,
  failed: boolean,
): { text: string; error: boolean; category?: IssueCategory | 'compute' } {
  if (issue) {
    return { text: issueMessage(issue, t), error: true, category: ISSUE_CATEGORY[issue.code] };
  }
  // Integral satırının sonucu kendi panelinde gösterilir.
  if (entry.kind === 'empty' || entry.kind === 'integral') return { text: '', error: false };
  if (failed) return { text: t.computeFailed, error: true, category: 'compute' };
  if (entry.kind === 'parameter') {
    // Kaydırıcısı olan sabit parametrede değer zaten görünüyor; türetilmişte değeri göster.
    if (entry.deps.length === 0) return { text: '', error: false };
    return { text: `= ${formatNumber(values[entry.name]!, 6)}`, error: false };
  }
  if (!rangesValid(obj, entry, values)) {
    const text = entry.kind === 'field' ? t.invalidSlice : t.invalidRange;
    return { text, error: true, category: 'value' };
  }
  if (entry.kind === 'point' || entry.kind === 'vector' || entry.kind === 'segment') {
    return { text: markerReadout(t, entry, values, points), error: false };
  }
  if (entry.kind === 'function') {
    const label = t.kinds.function;
    return {
      text: isSurfaceFunction(entry) ? `${label} · z = ${entry.name}(x, y)` : label,
      error: false,
    };
  }
  if (entry.kind === 'robot') {
    const joints = obj.dh.rows.filter((r) => r.joint !== 'F').length;
    return { text: `${t.kinds.robot} · ${t.dh.joints(joints)}`, error: false };
  }
  if (entry.kind === 'particle' && entry.mode === 'flow')
    return { text: t.flowLabel, error: false };
  if (entry.kind === 'particle' && entry.mode === 'frenet')
    return { text: t.frenetLabel, error: false };
  if (entry.kind === 'surface' && entry.coords) {
    return { text: t.polarLabels[entry.coords], error: false };
  }
  const drawn = ['explicit', 'implicit', 'surface', 'curve', 'field', 'particle', 'frame'].includes(
    entry.kind,
  );
  const label = t.kinds[entry.kind];
  return { text: drawn ? label : `${label} · ${t.notDrawnYet}`, error: false };
}

/** Parametreler ve çizilmeyen fonksiyonlar sahnede görünmez: renk ve göster/gizle yok. */
export function hasColor(entry: Entry): boolean {
  // Çerçevenin eksen renkleri sabit (x kırmızı, y yeşil, z mavi)
  if (
    entry.kind === 'parameter' ||
    entry.kind === 'integral' ||
    entry.kind === 'frame' ||
    entry.kind === 'robot'
  )
    return false;
  if (entry.kind === 'function') return isSurfaceFunction(entry);
  return true;
}

/** Nokta: koordinatlar; vektör: bileşenler ve uzunluk; doğru parçası: uzunluk. */
export function markerReadout(
  t: Messages,
  entry: Extract<Entry, { kind: 'point' | 'vector' | 'segment' }>,
  values: Params,
  points: Readonly<Record<string, Point>>,
): string {
  const label = t.kinds[entry.kind];
  const ends = markerEnds(entry, values, points);
  if (!ends) return label;
  const [a, b] = ends;
  const n = (v: number) => formatNumber(v, 4);
  if (entry.kind === 'point') return `${label} (${a.map(n).join(', ')})`;
  const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const length = n(Math.hypot(d[0]!, d[1]!, d[2]!));
  if (entry.kind === 'segment') return `${label} · ${t.length} ${length}`;
  const name = entry.name ?? 'v';
  return `${label} ⟨${d.map(n).join(', ')}⟩ · |${name}| = ${length}`;
}
