import { formatNumber } from '../core/format.ts';
import type { Messages } from '../i18n/index.ts';
import type { AnyProbe } from '../state/probe.ts';

const n = (v: number) => formatNumber(Math.abs(v) < 5e-4 ? 0 : v, 3);
const vec = (v: readonly number[]) => `(${v.map(n).join(', ')})`;

/** Klavyeyle taşınan probun duyurusu: nokta ve türüne göre birkaç temel değer. */
export function probeSpeech(p: AnyProbe, t: Messages): string {
  const parts = [`${t.a11y.probe} ${vec(p.point)}`];
  if (p.kind === 'curve') {
    parts.unshift(`t = ${n(p.t)}`);
    parts.push(`κ = ${n(p.curvature)}`, `τ = ${Number.isFinite(p.torsion) ? n(p.torsion) : '—'}`);
    return parts.join(', ');
  }
  if (p.kind === 'parametric') parts.push(`(u, v) = ${vec(p.uv)}`);
  if (p.kind === 'explicit') parts.push(`${t.a11y.slope} ${n(p.slope)}`);
  if (p.shape) parts.push(`K = ${n(p.shape.K)}`);
  return parts.join(', ');
}
