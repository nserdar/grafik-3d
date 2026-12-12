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

/**
 * Bir noktadaki şekil: temel formlar (probun tabanında), eğrilikler, birim asal yönler (3B,
 * teğet düzlemde; dir1 ↔ κ₁) ve umbilik (göbek) denetimi. Açık yüzeyde taban r_x = (1, 0, f_x),
 * r_y = (0, 1, f_y); örtükte teğet düzlemde dik birim taban (E = G = 1, F = 0).
 */
export interface SurfaceShape extends Curvatures {
  E: number;
  F: number;
  G: number;
  L: number;
  M: number;
  N: number;
  normal: V3;
  dir1: V3;
  dir2: V3;
  /** κ₁ ≈ κ₂: her yön asal (küre, düzlem); asal yönler tanımsız, gösterilen keyfi. */
  umbilic: boolean;
}

/** κ₁ ile κ₂ bu göreli farktan yakınsa nokta umbilik sayılır. */
const UMBILIC_TOLERANCE = 1e-6;

const unit = (v: V3): V3 => {
  const l = Math.hypot(...v);
  return [v[0] / l, v[1] / l, v[2] / l];
};
const comb = (a: number, u: V3, b: number, v: V3): V3 => [
  a * u[0] + b * v[0],
  a * u[1] + b * v[1],
  a * u[2] + b * v[2],
];

/** Taban (r_u, r_v), birim normal ve iki temel formdan şekil. */
export function shapeFromForms(
  ru: V3,
  rv: V3,
  normal: V3,
  E: number,
  F: number,
  G: number,
  L: number,
  M: number,
  N: number,
): SurfaceShape {
  const c = fromFundamentalForms(E, F, G, L, M, N);
  const scale = Math.abs(c.k1) + Math.abs(c.k2);
  const umbilic = c.k1 - c.k2 <= UMBILIC_TOLERANCE * Math.max(scale, 1e-300) || scale === 0;
  let dir1: V3;
  if (umbilic) {
    dir1 = unit(ru);
  } else {
    // (II − κ₁ I) (a, b)ᵀ = 0: iki satırdan büyüğünün dik vektörü (sayısal olarak sağlam)
    const r1: [number, number] = [L - c.k1 * E, M - c.k1 * F];
    const r2: [number, number] = [M - c.k1 * F, N - c.k1 * G];
    const row = Math.hypot(...r1) >= Math.hypot(...r2) ? r1 : r2;
    dir1 = unit(comb(row[1], ru, -row[0], rv));
  }
  const dir2 = unit(cross(normal, dir1));
  return { ...c, E, F, G, L, M, N, normal, dir1, dir2, umbilic };
}

/** r(u, v): türev vektörlerinden şekil (normal r_u × r_v yönünde; tabanı r_u, r_v). */
export function parametricShape(ru: V3, rv: V3, ruu: V3, ruv: V3, rvv: V3): SurfaceShape {
  const normal = unit(cross(ru, rv));
  return shapeFromForms(
    ru,
    rv,
    normal,
    dot(ru, ru),
    dot(ru, rv),
    dot(rv, rv),
    dot(ruu, normal),
    dot(ruv, normal),
    dot(rvv, normal),
  );
}

/** z = f(x, y), normal yukarı. */
export function explicitShape(
  fx: number,
  fy: number,
  fxx: number,
  fxy: number,
  fyy: number,
): SurfaceShape {
  const w = Math.sqrt(1 + fx * fx + fy * fy);
  return shapeFromForms(
    [1, 0, fx],
    [0, 1, fy],
    [-fx / w, -fy / w, 1 / w],
    1 + fx * fx,
    fx * fy,
    1 + fy * fy,
    fxx / w,
    fxy / w,
    fyy / w,
  );
}

/** F = 0, normal ∇F / |∇F|; ikinci temel form II(v, w) = −vᵀ Hₛ w / |∇F|. */
export function implicitShape(
  g: V3,
  h: readonly [number, number, number, number, number, number],
): SurfaceShape {
  const n = unit(g);
  // n'ye en az paralel eksenden dik taban
  const ax = [Math.abs(n[0]), Math.abs(n[1]), Math.abs(n[2])];
  const pick: V3 =
    ax[0]! <= ax[1]! && ax[0]! <= ax[2]! ? [1, 0, 0] : ax[1]! <= ax[2]! ? [0, 1, 0] : [0, 0, 1];
  const e1 = unit(cross(n, pick));
  const e2 = cross(n, e1);
  const [xx, xy, xz, yy, yz, zz] = h;
  const Hv = (v: V3): V3 => [
    xx * v[0] + xy * v[1] + xz * v[2],
    xy * v[0] + yy * v[1] + yz * v[2],
    xz * v[0] + yz * v[1] + zz * v[2],
  ];
  const len = Math.hypot(...g);
  const II = (a: V3, b: V3) => -dot(a, Hv(b)) / len;
  return shapeFromForms(e1, e2, n, 1, 0, 1, II(e1, e1), II(e1, e2), II(e2, e2));
}

/** Euler: dir1'den θ açısındaki normal kesitin eğriliği κ(θ) = κ₁ cos²θ + κ₂ sin²θ. */
export function normalCurvature(s: Pick<Curvatures, 'k1' | 'k2'>, theta: number): number {
  const c = Math.cos(theta);
  const sn = Math.sin(theta);
  return s.k1 * c * c + s.k2 * sn * sn;
}

/**
 * Dupin indikatrisi, asal koordinatlarda: κ₁x² + κ₂y² = ±1, yön başına yarıçap 1/√|κ(θ)|.
 * Asimptotik yönlerde (κ ≈ 0) sonsuza gider: yarıçap `cap` katı en küçük yarıçapla sınırlanır,
 * o noktalar NaN (çizgi kesilir). Sonuç en büyük yarıçap 1 olacak biçimde ölçekli; işaret
 * κ(θ)'nın işareti (elips / hiperbol çiftinin iki kolu).
 */
export function dupinCurve(
  s: Pick<Curvatures, 'k1' | 'k2'>,
  samples = 180,
  cap = 3,
): { theta: number; radius: number; sign: number }[] {
  const raw = Array.from({ length: samples + 1 }, (_, i) => {
    const theta = (2 * Math.PI * i) / samples;
    const k = normalCurvature(s, theta);
    return { theta, k, radius: Math.abs(k) > 0 ? 1 / Math.sqrt(Math.abs(k)) : Infinity };
  });
  const rmin = Math.min(...raw.map((r) => r.radius));
  if (!Number.isFinite(rmin)) return raw.map((r) => ({ theta: r.theta, radius: NaN, sign: 0 }));
  const limit = cap * rmin;
  const rmax = Math.min(limit, Math.max(...raw.map((r) => r.radius).filter((r) => r <= limit)));
  return raw.map((r) => ({
    theta: r.theta,
    radius: r.radius <= limit ? r.radius / rmax : NaN,
    sign: Math.sign(r.k),
  }));
}
