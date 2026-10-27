import type { Bounds } from '../core/bounds.ts';
import type { Point3 } from './curve.ts';
import { linspace } from './grid.ts';
import { gridMesh, type MeshData } from './mesh.ts';

/** Tanım sınırını bulmak için ikiye bölme adımı: hücre kenarının 1/4096'sı. */
const BISECTION_STEPS = 12;
/** Kapanma (dikiş) denetiminde tolerans, kutu boyuna oranla. */
const SEAM_TOLERANCE = 1e-6;

/**
 * r(u, v), u ∈ [u0, u1], v ∈ [v0, v1] yüzeyini nu × nv ızgarada örnekler.
 *
 * - Tanımsız (NaN, ±∞) ya da kutunun bir kutu boyundan fazla dışındaki noktalar atlanır;
 *   tanım sınırı (u, v) uzayında ikiye bölmeyle bulunur (açık yüzeylerdeki gibi).
 * - Kendi üzerine kapanan yönler (tor, silindir) otomatik algılanır; normaller dikişte sürekli.
 * - Tek noktaya büzülen satırlar (kürenin kutupları) mesh.ts'te düzeltilir.
 */
export function parametricSurface(
  f: (u: number, v: number) => Point3,
  uRange: readonly [number, number],
  vRange: readonly [number, number],
  bounds: Bounds,
  nu: number,
  nv: number,
): MeshData {
  const us = linspace(uRange[0], uRange[1], nu);
  const vs = linspace(vRange[0], vRange[1], nv);
  const axes = ['x', 'y', 'z'] as const;
  const span = Math.max(...axes.map((a) => bounds[a][1] - bounds[a][0]));

  /** Tanımsız ya da kutunun çok dışında ise null. */
  const sample = (u: number, v: number): Point3 | null => {
    const p = f(u, v);
    for (let i = 0; i < 3; i++) {
      const c = p[i]!;
      const [lo, hi] = bounds[axes[i]!];
      const margin = hi - lo;
      if (!Number.isFinite(c) || c < lo - margin || c > hi + margin) return null;
    }
    return p;
  };

  const points = new Float64Array(nu * nv * 3).fill(NaN);
  for (let j = 0; j < nv; j++) {
    for (let i = 0; i < nu; i++) {
      const p = sample(us[i]!, vs[j]!);
      if (p) points.set(p, 3 * (i + j * nu));
    }
  }

  const tol = SEAM_TOLERANCE * span;
  const same = (a: number, b: number) => {
    const pa = points.subarray(3 * a, 3 * a + 3);
    const pb = points.subarray(3 * b, 3 * b + 3);
    // İki uç da tanımsızsa dikişi bozmaz; biri tanımlı biri değilse kapanma yok.
    if (Number.isNaN(pa[0]!) || Number.isNaN(pb[0]!)) {
      return Number.isNaN(pa[0]!) && Number.isNaN(pb[0]!);
    }
    return Math.hypot(pa[0]! - pb[0]!, pa[1]! - pb[1]!, pa[2]! - pb[2]!) <= tol;
  };
  let wrapU = nu > 2;
  for (let j = 0; j < nv && wrapU; j++) wrapU = same(j * nu, nu - 1 + j * nu);
  let wrapV = nv > 2;
  for (let i = 0; i < nu && wrapV; i++) wrapV = same(i, i + (nv - 1) * nu);

  return gridMesh(
    points,
    nu,
    nv,
    (from, to) => {
      const u0 = us[from % nu]!;
      const v0 = vs[Math.floor(from / nu)]!;
      const u1 = us[to % nu]!;
      const v1 = vs[Math.floor(to / nu)]!;
      // t = 0 tanımlı, t = 1 tanımsız; tanımlı kalan en büyük t'yi ara.
      let tIn = 0;
      let tOut = 1;
      let last: Point3 = [points[3 * from]!, points[3 * from + 1]!, points[3 * from + 2]!];
      // tIn: kenar üzerindeki konum, (u, v) ara değeri için
      for (let s = 0; s < BISECTION_STEPS; s++) {
        const t = (tIn + tOut) / 2;
        const p = sample(u0 + t * (u1 - u0), v0 + t * (v1 - v0));
        if (p) {
          tIn = t;
          last = p;
        } else tOut = t;
      }
      return [...last, tIn] as const;
    },
    { wrapU, wrapV, params: true },
  );
}
