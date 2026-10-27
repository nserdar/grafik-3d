import type { Bounds } from '../core/bounds.ts';
import type { Entry } from '../core/classify.ts';
import type { Params } from '../core/compile.ts';
import { bindDual, toDualSource } from '../core/dual.ts';
import { isSurfaceFunction } from '../core/functions.ts';
import { pickParams } from '../core/params.ts';
import {
  explicitProbe,
  implicitProbe,
  projectToImplicit,
  type Dual2,
  type Dual3,
  type Probe,
  type Vec3,
} from '../core/probe.ts';
import { entryOf, type ObjectsResolution } from './analyze.ts';
import type { PlotObject } from './objects.ts';

/** Probun bağlı olduğu yüzey: z = f(x, y) ya da F(x, y, z) = 0. */
export type ProbeSurface = { kind: 'explicit'; f: Dual2 } | { kind: 'implicit'; F: Dual3 };

/** Prob konabilen türler: z = f(x, y) açık yüzeyi, f(x, y) tanımı ve örtük yüzey. */
export function probeable(entry: Entry): boolean {
  if (entry.kind === 'function') return isSurfaceFunction(entry);
  return (entry.kind === 'explicit' && entry.axis === 'z') || entry.kind === 'implicit';
}

/** Derlenmiş türev fonksiyonları girdiye göre önbellekte (girdi nesnesi kimliğiyle). */
const cache = new WeakMap<Entry, { key: string; surface: ProbeSurface }>();

export function probeSurface(entry: Entry, values: Params): ProbeSurface | null {
  if (!probeable(entry) || !('deps' in entry)) return null;
  if (entry.deps.some((d) => !(d in values))) return null;
  const params = pickParams(values, entry.deps);
  const key = JSON.stringify(params);
  const hit = cache.get(entry);
  if (hit?.key === key) return hit.surface;

  let surface: ProbeSurface;
  if (entry.kind === 'implicit') {
    const F = bindDual(toDualSource(entry.expr, ['x', 'y', 'z'], ['x', 'y', 'z'], 1), params);
    surface = { kind: 'implicit', F: (x, y, z, out) => F(x, y, z, out) };
  } else {
    const expr = (entry as Extract<Entry, { kind: 'explicit' | 'function' }>).expr;
    const f = bindDual(toDualSource(expr, ['x', 'y'], ['x', 'y'], 1), params);
    surface = { kind: 'explicit', f: (x, y, out) => f(x, y, out) };
  }
  cache.set(entry, { key, surface });
  return surface;
}

const center = (b: Bounds): Vec3 => [
  (b.x[0] + b.x[1]) / 2,
  (b.y[0] + b.y[1]) / 2,
  (b.z[0] + b.z[1]) / 2,
];

const span = (b: Bounds) => Math.max(b.x[1] - b.x[0], b.y[1] - b.y[0], b.z[1] - b.z[0]);

/**
 * Yüzeyin `p`'ye en yakın noktasındaki prob. Açık yüzeyde (x, y) korunur, z = f(x, y);
 * örtük yüzeyde nokta Newton adımlarıyla yüzeye taşınır.
 */
export function probeAt(
  surface: ProbeSurface,
  p: Vec3,
  angle: number,
  bounds: Bounds,
): Probe | null {
  if (surface.kind === 'explicit') return explicitProbe(surface.f, p[0], p[1], angle);
  const q = projectToImplicit(surface.F, p, span(bounds) / 4);
  return q ? implicitProbe(surface.F, q) : null;
}

/** Satırın probu (açıksa ve hesaplanabiliyorsa). */
export function probeOf(
  obj: PlotObject,
  resolution: ObjectsResolution,
  bounds: Bounds,
): Probe | null {
  if (!obj.probe.enabled || resolution.issues[obj.id]) return null;
  const surface = probeSurface(entryOf(obj, resolution), resolution.values);
  if (!surface) return null;
  return probeAt(surface, obj.probe.at ?? center(bounds), obj.probe.angle, bounds);
}
