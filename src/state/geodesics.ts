import type { Bounds } from '../core/bounds.ts';
import { evaluateText } from '../core/boundsText.ts';
import type { Entry } from '../core/classify.ts';
import type { Params } from '../core/compile.ts';
import { bindDual, toDualSource } from '../core/dual.ts';
import { isSurfaceFunction } from '../core/functions.ts';
import { curvatureIntegral, transportAroundCircle } from '../core/parallelTransport.ts';
import {
  connectGeodesic,
  geodesicCircles,
  shootGeodesic,
  tangentAngleDirection,
  type Geodesic,
  type GeodesicOptions,
  type SurfaceJet,
  type Vec3,
} from '../core/geodesic.ts';
import { pickParams } from '../core/params.ts';
import { entryOf, rangeOf, type ObjectsResolution } from './analyze.ts';
import type { PlotObject } from './objects.ts';

/** Jeodezik çemberlerde yelpazedeki jeodezik sayısı ve yarıçaplar (uzunluğun kesirleri). */
export const CIRCLE_SPOKES = 24;
const CIRCLE_FRACTIONS = [1 / 3, 2 / 3, 1];
/**
 * Çemberlerin en büyük yarıçapı, kutunun en uzun kenarına oranla: uzun yarıçapta jeodezikler
 * yüzeyi sarar, çember kendini keser (örneğin torda) ve okunmaz olur.
 */
const CIRCLE_REACH = 0.15;
/** Uzunluk boşsa: kutunun en uzun kenarının bu katı. */
const DEFAULT_LENGTH = 1.5;

export interface SurfaceParam {
  jet: SurfaceJet;
  /** (u, v) tanım bölgesi ve periyotlar. */
  u: readonly [number, number];
  v: readonly [number, number];
  periods: [number, number];
  /** Açık yüzey (u = x, v = y): yön xy düzleminde. */
  explicit: boolean;
}

export interface GeodesicView {
  start: Vec3;
  geodesic: Geodesic | null;
  /** İki nokta kipi: hedef nokta ve çözüm bilgisi (yakınsamadıysa `failed`). */
  connect?: { end: Vec3; chord: number; iterations: number; failed: boolean };
  /** Paralel taşıma kipi: eğri, taşınan vektörler, holonomi ve ∬K dA (yoksa failed). */
  transport?: {
    points: Vec3[];
    vectors: Vec3[];
    holonomy: number;
    curvature: number;
    drift: number;
    failed: boolean;
  };
  circles: { spokes: Vec3[][]; circles: (Vec3 | null)[][] } | null;
}

/** Jeodezik çizilebilen satırlar: z = f(x, y), f(x, y) tanımı ve parametrik yüzey. */
export function geodesicCapable(entry: Entry): boolean {
  if (entry.kind === 'function') return isSurfaceFunction(entry);
  return (entry.kind === 'explicit' && entry.axis === 'z') || entry.kind === 'surface';
}

/** Satırın r(u, v) jeti (ikinci türevler dual sayılarla) ve tanım bölgesi. */
export function surfaceParam(
  obj: PlotObject,
  entry: Entry,
  values: Params,
  bounds: Bounds,
): SurfaceParam | null {
  if (!geodesicCapable(entry) || !('deps' in entry)) return null;
  if (entry.deps.some((d) => !(d in values))) return null;
  const params = pickParams(values, entry.deps);
  if (entry.kind === 'surface') {
    const fs = entry.comps.map((c) => bindDual(toDualSource(c, ['u', 'v'], ['u', 'v'], 2), params));
    const buf = [0, 1, 2].map(() => new Float64Array(6));
    const jet: SurfaceJet = (u, v) => {
      fs.forEach((f, i) => f(u, v, buf[i]!));
      const col = (k: number): Vec3 => [buf[0]![k]!, buf[1]![k]!, buf[2]![k]!];
      const out = [0, 1, 2, 3, 4, 5].map(col);
      return out.every((p) => p.every(Number.isFinite)) ? out : null;
    };
    const u = rangeOf(obj.uRange, values);
    const v = rangeOf(obj.vRange, values);
    if (!u || !v) return null;
    return {
      jet,
      u,
      v,
      periods: [period(jet, u, v, 'u'), period(jet, u, v, 'v')],
      explicit: false,
    };
  }
  const expr = (entry as Extract<Entry, { kind: 'explicit' | 'function' }>).expr;
  const f = bindDual(toDualSource(expr, ['x', 'y'], ['x', 'y'], 2), params);
  const out = new Float64Array(6);
  const jet: SurfaceJet = (u, v) => {
    f(u, v, out);
    if (!out.every(Number.isFinite)) return null;
    return [
      [u, v, out[0]!],
      [1, 0, out[1]!],
      [0, 1, out[2]!],
      [0, 0, out[3]!],
      [0, 0, out[4]!],
      [0, 0, out[5]!],
    ];
  };
  return { jet, u: bounds.x, v: bounds.y, periods: [0, 0], explicit: true };
}

/** Yüzey o parametrede kapalıysa (r(u₀, v) = r(u₁, v)) periyot, değilse 0. */
function period(
  jet: SurfaceJet,
  u: readonly [number, number],
  v: readonly [number, number],
  which: 'u' | 'v',
): number {
  const [a, b] = which === 'u' ? u : v;
  const other = which === 'u' ? v : u;
  for (const k of [0.25, 0.5, 0.75]) {
    const o = other[0] + k * (other[1] - other[0]);
    const p = which === 'u' ? jet(a, o)?.[0] : jet(o, a)?.[0];
    const q = which === 'u' ? jet(b, o)?.[0] : jet(o, b)?.[0];
    if (
      !p ||
      !q ||
      Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) > 1e-7 * (1 + Math.hypot(...p))
    ) {
      return 0;
    }
  }
  return b - a;
}

/** Paralel taşıma çemberinin varsayılan yarıçapı: dar parametre aralığının oranı. */
const TRANSPORT_RADIUS = 0.15;

/** Satırın jeodeziği ve (istenirse) jeodezik çemberleri. */
export function geodesicOf(
  obj: PlotObject,
  resolution: ObjectsResolution,
  bounds: Bounds,
): GeodesicView | null {
  if (!obj.geodesic.enabled || resolution.issues[obj.id]) return null;
  const s = surfaceParam(obj, entryOf(obj, resolution), resolution.values, bounds);
  if (!s) return null;
  const g = obj.geodesic;
  const span = Math.max(
    bounds.x[1] - bounds.x[0],
    bounds.y[1] - bounds.y[0],
    bounds.z[1] - bounds.z[0],
  );
  const mid = (r: readonly [number, number]) => (r[0] + r[1]) / 2;
  const num = (text: string, fallback: number) => {
    const x = text.trim() ? evaluateText(text) : NaN;
    return Number.isFinite(x) ? x : fallback;
  };
  // Açık yüzeyde prob açıksa: probun noktası ve yönü (sürükleyerek nişan)
  const fromProbe = s.explicit && obj.probe.enabled && obj.probe.at;
  const u0 = fromProbe ? obj.probe.at![0] : num(g.u, mid(s.u));
  const v0 = fromProbe ? obj.probe.at![1] : num(g.v, mid(s.v));
  const angle = fromProbe ? obj.probe.angle : (g.angle * Math.PI) / 180;
  const length = Math.max(1e-6, num(g.length, DEFAULT_LENGTH * span));
  const start = s.jet(u0, v0)?.[0];
  if (!start) return null;

  const inBox = (p: Vec3) =>
    (['x', 'y', 'z'] as const).every((a, i) => p[i]! >= bounds[a][0] && p[i]! <= bounds[a][1]);
  const [pu, pv] = s.periods;
  const inDomain = (u: number, v: number) =>
    (pu > 0 || (u >= s.u[0] && u <= s.u[1])) && (pv > 0 || (v >= s.v[0] && v <= s.v[1]));
  const opts: Omit<GeodesicOptions, 'length'> = { inBox, inDomain, periods: [pu, pv] };
  if (g.mode === 'connect') {
    const u1 = num(g.u2, s.u[0] + 0.75 * (s.u[1] - s.u[0]));
    const v1 = num(g.v2, s.v[0] + 0.75 * (s.v[1] - s.v[0]));
    const end = s.jet(u1, v1)?.[0];
    if (!end) return null;
    const c = connectGeodesic(s.jet, [u0, v0], [u1, v1], { ...opts, grid: { u: s.u, v: s.v } });
    return {
      start,
      geodesic: c?.geodesic ?? null,
      circles: null,
      connect: {
        end,
        chord: Math.hypot(end[0] - start[0], end[1] - start[1], end[2] - start[2]),
        iterations: c?.iterations ?? 0,
        failed: !c,
      },
    };
  }
  const dir = s.explicit
    ? ([Math.cos(angle), Math.sin(angle)] as [number, number])
    : tangentAngleDirection(s.jet, u0, v0, angle);
  if (g.mode === 'transport') {
    const rho = Math.abs(
      num(g.radius, TRANSPORT_RADIUS * Math.min(s.u[1] - s.u[0], s.v[1] - s.v[0])),
    );
    const t =
      dir && rho > 0 ? transportAroundCircle(s.jet, [u0, v0], rho, dir, { inDomain }) : null;
    return {
      start,
      geodesic: null,
      circles: null,
      transport: t
        ? { ...t, curvature: curvatureIntegral(s.jet, [u0, v0], rho), failed: false }
        : { points: [], vectors: [], holonomy: NaN, curvature: NaN, drift: NaN, failed: true },
    };
  }
  const geodesic = dir ? shootGeodesic(s.jet, u0, v0, dir[0], dir[1], { ...opts, length }) : null;
  const circles = g.circles
    ? geodesicCircles(
        s.jet,
        u0,
        v0,
        CIRCLE_FRACTIONS.map((k) => k * Math.min(length / 2, CIRCLE_REACH * span)),
        CIRCLE_SPOKES,
        opts,
      )
    : null;
  return { start, geodesic, circles };
}
