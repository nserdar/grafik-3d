import type { Bounds } from '../core/bounds.ts';
import type { Entry } from '../core/classify.ts';
import type { Params } from '../core/compile.ts';
import {
  curvatureComb,
  curveSamples,
  darboux,
  evolute,
  osculatingSphere,
  tantrix,
  type CurveExtra,
} from '../core/curveExtras.ts';
import { curveProbe, type CurveJet, type CurveProbe } from '../core/curveProbe.ts';
import { bishopFrames } from '../core/rmf.ts';
import { bindDual, toDualSource } from '../core/dual.ts';
import { isSurfaceFunction } from '../core/functions.ts';
import { pickParams } from '../core/params.ts';
import {
  explicitProbe,
  implicitProbe,
  parametricProbe,
  projectToImplicit,
  projectToParametric,
  type Dual2,
  type Dual3,
  type Probe,
  type SurfaceJet,
  type Vec3,
} from '../core/probe.ts';
import { entryOf, rangeOf, surfaceRanges, type ObjectsResolution } from './analyze.ts';
import type { PlotObject } from './objects.ts';

/** Probun bağlı olduğu nesne: z = f(x, y), F(x, y, z) = 0, r(u, v) yüzeyi ya da r(t) eğrisi. */
export type ProbeSurface =
  | { kind: 'explicit'; f: Dual2 }
  | { kind: 'implicit'; F: Dual3 }
  | { kind: 'parametric'; jet: SurfaceJet }
  | { kind: 'curve'; jet: CurveJet };

/** Eğri boyunca gösterilen çerçeve: T ve iki normal (N, B ya da M₁, M₂). */
export interface FrameSample {
  point: Vec3;
  T: Vec3;
  U: Vec3;
  V: Vec3;
}

/** Eğri probu ve seçilen çerçeveye göre ek değerler. */
export interface CurveView extends CurveProbe {
  frame: 'frenet' | 'bishop';
  /**
   * Bishop çerçevesi ve eğrilikleri: κN = k₁M₁ + k₂M₂; θ, N'nin M₁'den açısı (θ′ = τ|v|).
   * N tanımsızsa (κ ≈ 0) k₁ = k₂ = 0, θ NaN.
   */
  bishop: { M1: Vec3; M2: Vec3; k1: number; k2: number; theta: number } | null;
  /** Eğri boyunca örnek çerçeveler (Frenet'te κ ≈ 0 olan yerler atlanır). */
  along: FrameSample[] | null;
  /** Seçilen ekler (veri koordinatında). */
  extras: CurveExtrasView;
}

export interface CurveExtrasView {
  evolute?: Vec3[][];
  tantrix?: { T: Vec3[]; t: number[] }[];
  comb?: { base: Vec3; tip: Vec3 }[];
  sphere?: { center: Vec3; radius: number } | null;
  darboux?: Vec3 | null;
  /** κ(t), τ(t) örnekleri (tanımsız yerde NaN) */
  plot?: { t: number[]; kappa: number[]; tau: number[] };
}

/** Ekler için eğri boyunca örnek sayısı. */
export const EXTRA_SAMPLES = 240;
/** Tarak dişinin en uzun hali ve evolütün en uzak merkezi, kutu boyuna oranla. */
const COMB_LENGTH = 0.15;
const EVOLUTE_REACH = 2;

/** Yüzey ya da eğri probu. */
export type AnyProbe = Probe | CurveView;

/** Eğri boyunca gösterilen çerçeve sayısı. */
export const ALONG_FRAMES = 24;

/**
 * Prob konabilen türler: z = f(x, y) açık yüzeyi, f(x, y) tanımı, örtük yüzey, parametrik
 * yüzey (silindirik/küresel girişler dahil) ve eğri.
 */
export function probeable(entry: Entry): boolean {
  if (entry.kind === 'function') return isSurfaceFunction(entry);
  return (
    (entry.kind === 'explicit' && entry.axis === 'z') ||
    entry.kind === 'implicit' ||
    entry.kind === 'surface' ||
    entry.kind === 'curve'
  );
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
  if (entry.kind === 'curve') {
    const fs = entry.comps.map((c) => bindDual(toDualSource(c, ['t'], ['t'], 2), params));
    const tmp = new Float64Array(3);
    surface = {
      kind: 'curve',
      jet: (t, out) => {
        for (let i = 0; i < 3; i++) {
          fs[i]!(t, tmp);
          out[3 * i] = tmp[0]!;
          out[3 * i + 1] = tmp[1]!;
          out[3 * i + 2] = tmp[2]!;
        }
      },
    };
  } else if (entry.kind === 'surface') {
    const fs = entry.comps.map((c) => bindDual(toDualSource(c, ['u', 'v'], ['u', 'v'], 2), params));
    const tmp = new Float64Array(6);
    surface = {
      kind: 'parametric',
      jet: (u, v, out) => {
        for (let i = 0; i < 3; i++) {
          fs[i]!(u, v, tmp);
          out.set(tmp, 6 * i);
        }
      },
    };
  } else if (entry.kind === 'implicit') {
    // İkinci mertebe: Hessian noktadaki şekil (eğrilikler, asal yönler) için
    const F = bindDual(toDualSource(entry.expr, ['x', 'y', 'z'], ['x', 'y', 'z'], 2), params);
    surface = { kind: 'implicit', F: (x, y, z, out) => F(x, y, z, out) };
  } else {
    const expr = (entry as Extract<Entry, { kind: 'explicit' | 'function' }>).expr;
    const f = bindDual(toDualSource(expr, ['x', 'y'], ['x', 'y'], 2), params);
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
  ranges?: { u: readonly [number, number]; v: readonly [number, number] } | null,
): Probe | null {
  if (surface.kind === 'curve') return null;
  if (surface.kind === 'explicit') return explicitProbe(surface.f, p[0], p[1], angle);
  if (surface.kind === 'parametric') {
    if (!ranges) return null;
    const uv = projectToParametric(surface.jet, p, ranges.u, ranges.v);
    return uv && parametricProbe(surface.jet, uv[0], uv[1]);
  }
  const q = projectToImplicit(surface.F, p, span(bounds) / 4);
  return q ? implicitProbe(surface.F, q) : null;
}

/** Satırın probu (açıksa ve hesaplanabiliyorsa). */
export function probeOf(
  obj: PlotObject,
  resolution: ObjectsResolution,
  bounds: Bounds,
): AnyProbe | null {
  if (!obj.probe.enabled || resolution.issues[obj.id]) return null;
  const surface = probeSurface(entryOf(obj, resolution), resolution.values);
  if (!surface) return null;
  if (surface.kind === 'curve') {
    const range = rangeOf(obj.tRange, resolution.values);
    if (!range) return null;
    const t = clampT(obj.probe.t ?? (range[0] + range[1]) / 2, range);
    const probe = curveProbe(surface.jet, t, range[0]);
    return probe && curveView(probe, surface.jet, range, obj.probe, span(bounds));
  }
  const entry = entryOf(obj, resolution);
  const ranges =
    surface.kind === 'parametric' ? surfaceRanges(obj, entry, resolution.values, bounds) : null;
  return probeAt(surface, obj.probe.at ?? center(bounds), obj.probe.angle, bounds, ranges);
}

export const clampT = (t: number, range: readonly [number, number]) =>
  Math.min(range[1], Math.max(range[0], t));

const dot3 = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

function curveView(
  probe: CurveProbe,
  jet: CurveJet,
  range: readonly [number, number],
  settings: PlotObject['probe'],
  boxSpan: number,
): CurveView {
  const [start, end] = range;
  const samples = settings.along
    ? Array.from(
        { length: ALONG_FRAMES },
        (_, i) => start + ((i + 0.5) * (end - start)) / ALONG_FRAMES,
      )
    : [];

  let bishop: CurveView['bishop'] = null;
  let along: FrameSample[] | null = null;
  if (settings.frame === 'bishop') {
    // Tek taşımada hem prob noktası hem örnekler: t sıraya eklenir.
    const at = [...samples, probe.t].sort((a, b) => a - b);
    const frames = bishopFrames(jet, start, end, at);
    const here = frames.find((f) => f.t === probe.t);
    if (here) {
      const { M1, M2 } = here;
      const N = probe.N;
      bishop = {
        M1,
        M2,
        k1: N ? probe.curvature * dot3(N, M1) : 0,
        k2: N ? probe.curvature * dot3(N, M2) : 0,
        theta: N ? Math.atan2(dot3(N, M2), dot3(N, M1)) : NaN,
      };
    }
    if (settings.along) {
      along = frames
        .filter((f) => f !== here || samples.includes(f.t))
        .map((f) => ({ point: f.point, T: f.T, U: f.M1, V: f.M2 }));
    }
  } else if (settings.along) {
    along = [];
    for (const t of samples) {
      const p = curveProbe(jet, t, start, false);
      if (p?.T && p.N && p.B) along.push({ point: p.point, T: p.T, U: p.N, V: p.B });
    }
  }
  return {
    ...probe,
    frame: settings.frame,
    bishop,
    along,
    extras: curveExtras(probe, jet, range, settings.extras, boxSpan),
  };
}

function curveExtras(
  probe: CurveProbe,
  jet: CurveJet,
  range: readonly [number, number],
  wanted: readonly CurveExtra[],
  boxSpan: number,
): CurveExtrasView {
  if (wanted.length === 0) return {};
  const on = (e: CurveExtra) => wanted.includes(e);
  const samples =
    on('evolute') || on('tantrix') || on('comb') || on('plot')
      ? curveSamples(jet, range, EXTRA_SAMPLES)
      : [];
  return {
    ...(on('evolute') ? { evolute: evolute(samples, EVOLUTE_REACH * boxSpan) } : {}),
    ...(on('tantrix') ? { tantrix: tantrix(samples) } : {}),
    ...(on('comb') ? { comb: curvatureComb(samples, COMB_LENGTH * boxSpan) } : {}),
    ...(on('sphere') ? { sphere: osculatingSphere(jet, probe, range[0]) } : {}),
    ...(on('darboux') ? { darboux: darboux(probe) } : {}),
    ...(on('plot') ? { plot: curvaturePlot(samples, range) } : {}),
  };
}

/** κ(t), τ(t) örnekleri: tekil noktada (|v| = 0) ikisi de, κ ≈ 0'da τ tanımsız (NaN). */
export function curvaturePlot(
  samples: readonly (CurveProbe | null)[],
  range: readonly [number, number],
): { t: number[]; kappa: number[]; tau: number[] } {
  const n = samples.length - 1;
  return {
    t: samples.map((s, i) => s?.t ?? range[0] + ((range[1] - range[0]) * i) / n),
    kappa: samples.map((s) => s?.curvature ?? NaN),
    tau: samples.map((s) => s?.torsion ?? NaN),
  };
}
