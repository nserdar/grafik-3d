/**
 * Yüzey eğrilikleri: Gauss (K), ortalama (H) ve asal eğrilikler (κ₁ ≥ κ₂).
 *
 * İşaret kuralı: κ, yüzey seçilen normale doğru büküldüğünde pozitiftir; H = ½(κ₁ + κ₂) =
 * −½ div n. Açık yüzeyde normal yukarı (z = x² + y² tepesinde H > 0); parametrikte r_u × r_v;
 * örtükte ∇F (x² + y² + z² − r² = 0 dışa bakar: H = −1/r). K normalden bağımsızdır.
 */
export interface Curvatures {
  K: number;
  H: number;
  k1: number;
  k2: number;
}

export type CurvatureMode = 'K' | 'H' | 'k1' | 'k2';

type V3 = readonly [number, number, number];

const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: V3, b: V3): V3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];

/** K ve H'den asal eğrilikler; sayısal gürültüyle H² − K < 0 ise eşit sayılır. */
export function withPrincipal(K: number, H: number): Curvatures {
  const d = Math.sqrt(Math.max(0, H * H - K));
  return { K, H, k1: H + d, k2: H - d };
}

/** Birinci (E, F, G) ve ikinci (L, M, N) temel formlardan. */
export function fromFundamentalForms(
  E: number,
  F: number,
  G: number,
  L: number,
  M: number,
  N: number,
): Curvatures {
  const det = E * G - F * F;
  return withPrincipal((L * N - M * M) / det, (E * N - 2 * F * M + G * L) / (2 * det));
}

/** z = f(x, y): birinci ve ikinci kısmi türevlerden (normal yukarı). */
export function explicitCurvature(
  fx: number,
  fy: number,
  fxx: number,
  fxy: number,
  fyy: number,
): Curvatures {
  const w = Math.sqrt(1 + fx * fx + fy * fy);
  return fromFundamentalForms(1 + fx * fx, fx * fy, 1 + fy * fy, fxx / w, fxy / w, fyy / w);
}

/** r(u, v): türev vektörlerinden (normal r_u × r_v yönünde). */
export function parametricCurvature(ru: V3, rv: V3, ruu: V3, ruv: V3, rvv: V3): Curvatures {
  const n = cross(ru, rv);
  const len = Math.hypot(...n);
  const unit: V3 = [n[0] / len, n[1] / len, n[2] / len];
  return fromFundamentalForms(
    dot(ru, ru),
    dot(ru, rv),
    dot(rv, rv),
    dot(ruu, unit),
    dot(ruv, unit),
    dot(rvv, unit),
  );
}

/**
 * F(x, y, z) = 0: gradyan ve Hessian'dan (Goldman 2005, "Curvature formulas for implicit curves
 * and surfaces"). K = ∇F · adj(Hₛ) · ∇Fᵀ / |∇F|⁴, H = (∇F Hₛ ∇Fᵀ − |∇F|² iz Hₛ) / (2|∇F|³).
 * Hessian satır düzeninde simetrik 3 × 3: [xx, xy, xz, yy, yz, zz].
 */
export function implicitCurvature(
  g: V3,
  h: readonly [number, number, number, number, number, number],
): Curvatures {
  const [xx, xy, xz, yy, yz, zz] = h;
  // Ek matris (kofaktörlerin devriği; simetrik)
  const adj = [
    [yy * zz - yz * yz, xz * yz - xy * zz, xy * yz - xz * yy],
    [xz * yz - xy * zz, xx * zz - xz * xz, xy * xz - xx * yz],
    [xy * yz - xz * yy, xy * xz - xx * yz, xx * yy - xy * xy],
  ];
  const Hm = [
    [xx, xy, xz],
    [xy, yy, yz],
    [xz, yz, zz],
  ];
  const quad = (m: number[][]) =>
    g.reduce((s, gi, i) => s + gi * m[i]!.reduce((t, mij, j) => t + mij * g[j]!, 0), 0);
  const g2 = dot(g, g);
  const K = quad(adj) / (g2 * g2);
  const H = (quad(Hm) - g2 * (xx + yy + zz)) / (2 * g2 * Math.sqrt(g2));
  return withPrincipal(K, H);
}

export function curvatureValue(c: Curvatures, mode: CurvatureMode): number {
  return mode === 'K' ? c.K : mode === 'H' ? c.H : mode === 'k1' ? c.k1 : c.k2;
}
