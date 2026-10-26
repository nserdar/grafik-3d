import type { Axis } from '../core/classify.ts';
import type { Bounds } from '../core/bounds.ts';
import { linspace } from './grid.ts';
import { gridMesh, type MeshData } from './mesh.ts';

/**
 * Her eksen için fonksiyonun iki girdisi (a, b). Sıra döngüseldir (z: x→y, x: y→z, y: z→x);
 * böylece ∂P/∂a × ∂P/∂b normali her zaman eksenin + yönüne bakar.
 */
export const EXPLICIT_INPUTS: Record<Axis, readonly [Axis, Axis]> = {
  z: ['x', 'y'],
  x: ['y', 'z'],
  y: ['z', 'x'],
};

/** Tanım sınırını bulmak için ikiye bölme adımı: hücre kenarının 1/4096'sı. */
const BISECTION_STEPS = 12;

/**
 * axis = f(a, b) yüzeyini n × n ızgarada örnekler.
 *
 * Kutunun çok dışına çıkan değerler (ör. 1/(x²+y²) kutbu) bir kutu boyu payla
 * kırpılır: dev üçgenler oluşmaz, kutu sınırındaki kesimi sahnedeki kesme düzlemleri yapar.
 * Tanım kümesinin kenarı (ör. sqrt(16 - x² - y²)) ikiye bölmeyle bulunur.
 */
export function explicitSurface(
  f: (a: number, b: number) => number,
  axis: Axis,
  bounds: Bounds,
  n: number,
): MeshData {
  const [ia, ib] = EXPLICIT_INPUTS[axis];
  const as = linspace(bounds[ia][0], bounds[ia][1], n);
  const bs = linspace(bounds[ib][0], bounds[ib][1], n);
  const [lo, hi] = bounds[axis];
  const margin = hi - lo;
  const offset = { x: 0, y: 1, z: 2 } as const;

  /** ±∞ ve NaN tanımsızdır; sonlu ama aşırı değerler kırpılır. */
  const sample = (a: number, b: number) => {
    const w = f(a, b);
    return Number.isFinite(w) ? Math.min(hi + margin, Math.max(lo - margin, w)) : NaN;
  };
  const toXyz = (a: number, b: number, w: number) => {
    const p: [number, number, number] = [0, 0, 0];
    p[offset[ia]] = a;
    p[offset[ib]] = b;
    p[offset[axis]] = w;
    return p;
  };

  const points = new Float64Array(n * n * 3);
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      points.set(toXyz(as[i]!, bs[j]!, sample(as[i]!, bs[j]!)), 3 * (i + j * n));
    }
  }

  return gridMesh(points, n, n, (from, to) => {
    const a0 = as[from % n]!;
    const b0 = bs[Math.floor(from / n)]!;
    const a1 = as[to % n]!;
    const b1 = bs[Math.floor(to / n)]!;
    // t = 0 tanımlı, t = 1 tanımsız; tanımlı kalan en büyük t'yi ara.
    let tIn = 0;
    let tOut = 1;
    let w = points[3 * from + offset[axis]]!;
    for (let s = 0; s < BISECTION_STEPS; s++) {
      const t = (tIn + tOut) / 2;
      const v = sample(a0 + t * (a1 - a0), b0 + t * (b1 - b0));
      if (Number.isNaN(v)) tOut = t;
      else {
        tIn = t;
        w = v;
      }
    }
    return toXyz(a0 + tIn * (a1 - a0), b0 + tIn * (b1 - b0), w);
  });
}
