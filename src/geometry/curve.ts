import type { Bounds } from '../core/bounds.ts';

export type Point3 = [number, number, number];
export type CurveFn = (t: number) => Point3;

/** Başlangıçtaki eşit aralıklı örnek sayısı. */
const INITIAL_SAMPLES = 256;
/** Bir aralığın en fazla kaç kez ikiye bölüneceği (256 · 2⁶ ≈ 16 bin noktaya kadar). */
const MAX_DEPTH = 6;
/** Tanım sınırını bulmak için ikiye bölme adımı. */
const BOUNDARY_STEPS = 20;

/**
 * r(t), t ∈ [t0, t1] eğrisini uyarlamalı örnekler ve kopuk parçalara (polyline) böler.
 *
 * - Bir aralığın orta noktası kirişin ortasından `tol`'dan fazla sapıyorsa aralık bölünür:
 *   düz kısımlar az, kıvrımlı kısımlar çok noktayla çizilir.
 * - Tanımsız (NaN, ±∞) ya da kutunun çok dışındaki noktalar eğriyi koparır; kopma
 *   noktası ikiye bölmeyle bulunur, böylece parça tanım sınırına kadar uzanır.
 */
export function sampleCurve(f: CurveFn, t0: number, t1: number, bounds: Bounds): Point3[][] {
  const span = Math.max(
    bounds.x[1] - bounds.x[0],
    bounds.y[1] - bounds.y[0],
    bounds.z[1] - bounds.z[0],
  );
  const tol = span * 2e-4;
  const inRange = (p: Point3) =>
    (['x', 'y', 'z'] as const).every((a, i) => {
      const v = p[i]!;
      const [lo, hi] = bounds[a];
      return Number.isFinite(v) && v >= lo - span && v <= hi + span;
    });
  const evalAt = (t: number): Point3 | null => {
    const p = f(t);
    return inRange(p) ? p : null;
  };

  const pieces: Point3[][] = [];
  let current: Point3[] = [];
  const flush = () => {
    if (current.length >= 2) pieces.push(current);
    current = [];
  };

  /** (ta, pa) noktası zaten eklendi; (ta, tb] aralığını ekler. */
  const refine = (ta: number, pa: Point3 | null, tb: number, pb: Point3 | null, depth: number) => {
    if (pa && pb) {
      const tm = (ta + tb) / 2;
      const pm = evalAt(tm);
      const deviation = pm
        ? Math.hypot(
            pm[0] - (pa[0] + pb[0]) / 2,
            pm[1] - (pa[1] + pb[1]) / 2,
            pm[2] - (pa[2] + pb[2]) / 2,
          )
        : Infinity;
      if (depth < MAX_DEPTH && deviation > tol) {
        refine(ta, pa, tm, pm, depth + 1);
        refine(tm, pm, tb, pb, depth + 1);
        return;
      }
      if (!pm) {
        // Aralığın içinde kısa bir tanımsız bölge: iki ucu ayrı ayrı sınıra kadar uzat.
        refine(ta, pa, tm, null, MAX_DEPTH);
        refine(tm, null, tb, pb, MAX_DEPTH);
        return;
      }
      current.push(pb);
      return;
    }
    if (pa && !pb) {
      const edge = boundary(ta, tb);
      if (edge) current.push(edge);
      flush();
      return;
    }
    if (!pa && pb) {
      const edge = boundary(tb, ta);
      flush();
      if (edge) current.push(edge);
      current.push(pb);
    }
    // İkisi de tanımsız: atla.
  };

  /** tIn tanımlı, tOut tanımsız: tanımlı kalan en uç nokta. */
  const boundary = (tIn: number, tOut: number): Point3 | null => {
    let last: Point3 | null = null;
    for (let s = 0; s < BOUNDARY_STEPS; s++) {
      const tm = (tIn + tOut) / 2;
      const pm = evalAt(tm);
      if (pm) {
        tIn = tm;
        last = pm;
      } else tOut = tm;
    }
    return last;
  };

  const n = INITIAL_SAMPLES;
  let tPrev = t0;
  let pPrev = evalAt(t0);
  if (pPrev) current.push(pPrev);
  for (let i = 1; i <= n; i++) {
    const t = i === n ? t1 : t0 + ((t1 - t0) * i) / n;
    const p = evalAt(t);
    refine(tPrev, pPrev, t, p, 0);
    tPrev = t;
    pPrev = p;
  }
  flush();
  return pieces;
}
