import type { Bounds } from '../core/bounds.ts';
import { circulation, curlFromJacobian, normalize, type Circulation } from '../core/curl.ts';
import type { Vec3 } from '../core/probe.ts';
import type { CurlSettings } from '../geometry/field.ts';
import { entryOf, type ObjectsResolution } from './analyze.ts';
import { fieldFunction } from './flux.ts';
import type { PlotObject } from './objects.ts';

/** Curl probu: merkezde kesin curl F, çark ekseni, açısal hız ve halka sirkülasyonu. */
export interface CurlView extends Circulation {
  curl: Vec3;
  /** (curl F)·n */
  normalCurl: number;
  /** Çarkın açısal hızı ω = ½ (curl F)·n */
  omega: number;
}

const AXES: Record<'x' | 'y' | 'z', Vec3> = { x: [1, 0, 0], y: [0, 1, 0], z: [0, 0, 1] };

/** Ayardaki eksen; "curl" seçiliyse curl F yönü (sıfırsa z). */
export function curlAxis(axis: CurlSettings['axis'], curl: Vec3): Vec3 {
  if (Array.isArray(axis)) return normalize(axis);
  if (axis === 'curl') return Math.hypot(...curl) > 1e-12 ? normalize(curl) : [0, 0, 1];
  return AXES[axis];
}

const center = (b: Bounds): Vec3 => [
  (b.x[0] + b.x[1]) / 2,
  (b.y[0] + b.y[1]) / 2,
  (b.z[0] + b.z[1]) / 2,
];

export function curlOf(
  obj: PlotObject,
  resolution: ObjectsResolution,
  bounds: Bounds,
): CurlView | null {
  const s = obj.field.curl;
  if (!s.enabled || resolution.issues[obj.id]) return null;
  const field = fieldFunction(
    entryOf(obj, resolution),
    resolution.values,
    resolution.wires[obj.id],
  );
  if (!field) return null;
  const c = s.center ?? center(bounds);
  const curl = curlFromJacobian(field.jacobian(c));
  if (!curl.every(Number.isFinite)) return null;
  const n = curlAxis(s.axis, curl);
  const ring = circulation(field.f, c, n, s.radius);
  if (!ring) return null;
  const normalCurl = curl[0] * n[0] + curl[1] * n[1] + curl[2] * n[2];
  return { ...ring, curl, normalCurl, omega: normalCurl / 2 };
}
