import type { Vec3 } from './probe.ts';

/**
 * (u, v) dikdörtgeninin görüntüsünün gerçek sınırı, pozitif yönde (alt kenar u artarak, sağ
 * kenar v artarak, üst u azalarak, sol v azalarak; rᵤ × rᵥ normaline göre sağ el). Noktaya
 * büzülen kenarlar (kutup, disk merkezi) ve kendi karşı kenarıyla çakışan dikiş kenarları
 * (birbirini götürür) atılır. Her kenar `n` parçalık kırık çizgidir.
 */
export function boundaryLoop(
  S: (u: number, v: number) => Vec3,
  u: readonly [number, number],
  v: readonly [number, number],
  tol: number,
  n = 48,
): Vec3[][] {
  const line = (f: (s: number) => Vec3) => Array.from({ length: n + 1 }, (_, i) => f(i / n));
  const lerp = (r: readonly [number, number], s: number) => r[0] + s * (r[1] - r[0]);
  const edges = [
    line((s) => S(lerp(u, s), v[0])), // alt
    line((s) => S(u[1], lerp(v, s))), // sağ
    line((s) => S(lerp(u, 1 - s), v[1])), // üst
    line((s) => S(u[0], lerp(v, 1 - s))), // sol
  ];
  const dist = (a: Vec3, b: Vec3) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  const finite = (e: Vec3[]) => e.every((p) => p.every(Number.isFinite));
  const degenerate = (e: Vec3[]) => e.every((p) => dist(p, e[0]!) <= tol);
  // Dikiş: kenar, karşı kenarın ters çevrilmişiyle noktası noktasına çakışır.
  const seam = (a: Vec3[], b: Vec3[]) => a.every((p, i) => dist(p, b[n - i]!) <= tol);
  const drop = new Set<number>();
  for (const [i, j] of [
    [0, 2],
    [1, 3],
  ] as const) {
    if (seam(edges[i]!, edges[j]!)) drop.add(i).add(j);
  }
  return edges.filter((e, i) => !drop.has(i) && finite(e) && !degenerate(e));
}
