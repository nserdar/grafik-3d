import type { Bounds } from '../core/bounds.ts';
import { parametricProbe, type Vec3 } from '../core/probe.ts';
import { entryOf, rangeOf, surfaceRanges, type ObjectsResolution } from './analyze.ts';
import type { PlotObject } from './objects.ts';
import { clampT, probeOf, probeSurface, type AnyProbe } from './probe.ts';

/** Kaba adım: kutunun en uzun kenarının 1/50'si; eğride ve (u, v)'de aralığın 1/100'ü. */
const STEP = 1 / 50;
const PARAM_STEP = 1 / 100;

const unit = (v: Vec3): Vec3 => {
  const n = Math.hypot(...v);
  return [v[0] / n, v[1] / n, v[2] / n];
};
const cross = (a: Vec3, b: Vec3): Vec3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];

/**
 * Teğet düzlemde iki yön: x ekseninin düzleme izdüşümü ve n × onu (x normale neredeyse
 * paralelse y ekseni). Örtük yüzeyde J/L, I/K bunlar boyunca taşır.
 */
export function tangentBasis(n: Vec3): [Vec3, Vec3] {
  const axis: Vec3 = Math.abs(n[0]) > 0.9 ? [0, 1, 0] : [1, 0, 0];
  const d = axis[0] * n[0] + axis[1] * n[1] + axis[2] * n[2];
  const e1 = unit([axis[0] - d * n[0], axis[1] - d * n[1], axis[2] - d * n[2]]);
  return [e1, cross(n, e1)];
}

/**
 * Klavye adımı (dx, dy ∈ birim adımın katları; Shift ile kesirli): açık yüzeyde x, y; örtükte
 * teğet düzlemde (yüzeye yeniden izdüşürülür); parametrikte u, v; eğride t (dx + dy).
 * `turn` z = f(x, y)'de yön açısına eklenir. Prob yoksa null.
 */
export function stepProbe(
  obj: PlotObject,
  resolution: ObjectsResolution,
  bounds: Bounds,
  move: { dx: number; dy: number; turn: number },
): PlotObject['probe'] | null {
  const probe = probeOf(obj, resolution, bounds);
  if (!probe) return null;
  const settings = obj.probe;
  const { dx, dy, turn } = move;
  if (probe.kind === 'curve') {
    const range = rangeOf(obj.tRange, resolution.values);
    if (!range) return null;
    const t = clampT(probe.t + (dx + dy) * PARAM_STEP * (range[1] - range[0]), range);
    return { ...settings, t };
  }
  const span = Math.max(bounds.x[1] - bounds.x[0], bounds.y[1] - bounds.y[0]);
  const step = STEP * Math.max(span, bounds.z[1] - bounds.z[0]);
  const p = probe.point;
  if (probe.kind === 'explicit') {
    const clamp = (v: number, r: readonly [number, number]) => Math.min(r[1], Math.max(r[0], v));
    return {
      ...settings,
      at: [clamp(p[0] + dx * step, bounds.x), clamp(p[1] + dy * step, bounds.y), p[2]],
      angle: settings.angle + turn,
    };
  }
  if (probe.kind === 'implicit') {
    const [e1, e2] = tangentBasis(probe.normal);
    return {
      ...settings,
      at: [0, 1, 2].map((i) => p[i]! + step * (dx * e1[i]! + dy * e2[i]!)) as Vec3,
    };
  }
  const entry = entryOf(obj, resolution);
  const surface = probeSurface(entry, resolution.values);
  const ranges = surfaceRanges(obj, entry, resolution.values, bounds);
  if (surface?.kind !== 'parametric' || !ranges) return null;
  const clamp = (v: number, r: readonly [number, number]) => Math.min(r[1], Math.max(r[0], v));
  const u = clamp(probe.uv[0] + dx * PARAM_STEP * (ranges.u[1] - ranges.u[0]), ranges.u);
  const v = clamp(probe.uv[1] + dy * PARAM_STEP * (ranges.v[1] - ranges.v[0]), ranges.v);
  const next = parametricProbe(surface.jet, u, v);
  return next ? { ...settings, at: next.point } : null;
}

/** Klavyenin taşıyacağı prob: açık ve görünür ilk satırınki. */
export function keyboardProbe(
  objects: readonly PlotObject[],
  resolution: ObjectsResolution,
  bounds: Bounds,
): { obj: PlotObject; probe: AnyProbe } | null {
  for (const obj of objects) {
    if (!obj.visible || !obj.probe.enabled) continue;
    const probe = probeOf(obj, resolution, bounds);
    if (probe) return { obj, probe };
  }
  return null;
}
