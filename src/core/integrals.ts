import type { Vec3 } from './probe.ts';

/**
 * Vektör analizi integralleri: çizgi integrali, yüzey akısı, Stokes ve diverjans
 * teoremlerinin iki tarafı. Tek boyutlu integraller uyarlamalı Gauss–Kronrod (G7–K15);
 * çok katlılar iç içe uyarlamalı integrallerle.
 *
 * Her sonuç bir hata tahmini taşır (Kronrod ile Gauss farklarının toplamı).
 */

export interface Estimate {
  value: number;
  /** Mutlak hata tahmini; integrand bir yerde tanımsızsa NaN değer. */
  error: number;
}

// G7–K15 düğümleri ve ağırlıkları (QUADPACK)
const XK = [
  0.9914553711208126, 0.9491079123427585, 0.8648644233597691, 0.7415311855993945,
  0.5860872354676911, 0.4058451513773972, 0.20778495500789848, 0,
];
const WK = [
  0.022935322010529224, 0.06309209262997856, 0.10479001032225019, 0.14065325971552592,
  0.1690047266392679, 0.19035057806478542, 0.20443294007529889, 0.20948214108472782,
];
const WG = [0.1294849661688697, 0.27970539148927664, 0.3818300505051189, 0.4179591836734694];

function gk15(f: (x: number) => number, a: number, b: number): Estimate {
  const c = (a + b) / 2;
  const h = (b - a) / 2;
  const fc = f(c);
  let k = WK[7]! * fc;
  let g = WG[3]! * fc;
  for (let i = 0; i < 7; i++) {
    const s = f(c - h * XK[i]!) + f(c + h * XK[i]!);
    k += WK[i]! * s;
    if (i % 2 === 1) g += WG[(i - 1) / 2]! * s;
  }
  return { value: k * h, error: Math.abs((k - g) * h) };
}

/**
 * Uyarlamalı integral: hata `tol`'den büyükse aralık ikiye bölünür (en çok `depth` kez).
 * Tanımsız değer (NaN, ±∞) sonuca NaN olarak yansır.
 */
export function integrate(
  f: (x: number) => number,
  a: number,
  b: number,
  tol = 1e-9,
  depth = 12,
): Estimate {
  const whole = gk15(f, a, b);
  if (!Number.isFinite(whole.value)) return { value: NaN, error: NaN };
  const scale = Math.max(Math.abs(whole.value), 1e-300);
  if (depth === 0 || whole.error <= Math.max(tol * scale, 1e-14 * Math.abs(b - a))) return whole;
  const m = (a + b) / 2;
  const l = integrate(f, a, m, tol, depth - 1);
  const r = integrate(f, m, b, tol, depth - 1);
  return { value: l.value + r.value, error: l.error + r.error };
}

/** ∬ f(u, v) du dv: dış integralin her düğümünde iç integral (hata tahminleri toplanır). */
export function integrate2(
  f: (u: number, v: number) => number,
  u: readonly [number, number],
  v: readonly [number, number],
  tol = 1e-7,
): Estimate {
  let innerError = 0;
  const outer = integrate(
    (uu) => {
      const r = integrate((vv) => f(uu, vv), v[0], v[1], tol, 8);
      innerError += r.error;
      return r.value;
    },
    u[0],
    u[1],
    tol,
    8,
  );
  // İç hata her dış düğümde birikir; ortalama düğüm ağırlığıyla kabaca ölçeklenir.
  return { value: outer.value, error: outer.error + (innerError * Math.abs(u[1] - u[0])) / 15 };
}

const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: Vec3, b: Vec3): Vec3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];

/** Vektör alanı F(p). */
export type VectorFn = (p: Vec3) => Vec3;
/** Skaler alan (div F gibi). */
export type ScalarFn = (p: Vec3) => number;
/** Eğri: konum ve r′(t). */
export type CurveFn = (t: number) => { r: Vec3; dr: Vec3 };
/** Parametrik yüzey: konum ve kısmi türevler. */
export type SurfaceFn = (u: number, v: number) => { p: Vec3; su: Vec3; sv: Vec3 };

/** ∫_C F · dr = ∫ F(r(t)) · r′(t) dt */
export function lineIntegral(F: VectorFn, C: CurveFn, t: readonly [number, number]): Estimate {
  return integrate(
    (s) => {
      const { r, dr } = C(s);
      return dot(F(r), dr);
    },
    t[0],
    t[1],
  );
}

/** ∬_S F · dS, yön r_u × r_v. */
export function surfaceFlux(
  F: VectorFn,
  S: SurfaceFn,
  u: readonly [number, number],
  v: readonly [number, number],
): Estimate {
  return integrate2(
    (uu, vv) => {
      const { p, su, sv } = S(uu, vv);
      return dot(F(p), cross(su, sv));
    },
    u,
    v,
  );
}

/**
 * (u, v) dikdörtgeninin görüntüsünün sınırı boyunca ∮ F · dr, pozitif yönde (u artarak alt
 * kenar, v artarak sağ kenar, sonra geri). Kapanan dikiş kenarları birbirini götürür,
 * büzülen kenarlar (kutup) sıfır verir; kalan, yüzeyin gerçek sınırıdır.
 */
export function boundaryCirculation(
  F: VectorFn,
  S: SurfaceFn,
  u: readonly [number, number],
  v: readonly [number, number],
): Estimate {
  // F · dr; büzülmüş kenarda (kutup, diskin merkezi) dr = 0: alan orada tanımsız olsa da katkı 0.
  const along = (p: Vec3, t: Vec3) => (t[0] === 0 && t[1] === 0 && t[2] === 0 ? 0 : dot(F(p), t));
  const edge = (fn: (s: number) => number, a: number, b: number) => integrate(fn, a, b);
  const parts = [
    edge(
      (s) => {
        const q = S(s, v[0]);
        return along(q.p, q.su);
      },
      u[0],
      u[1],
    ),
    edge(
      (s) => {
        const q = S(u[1], s);
        return along(q.p, q.sv);
      },
      v[0],
      v[1],
    ),
    edge(
      (s) => {
        const q = S(s, v[1]);
        return -along(q.p, q.su);
      },
      u[0],
      u[1],
    ),
    edge(
      (s) => {
        const q = S(u[0], s);
        return -along(q.p, q.sv);
      },
      v[0],
      v[1],
    ),
  ];
  return {
    value: parts.reduce((s, p) => s + p.value, 0),
    error: parts.reduce((s, p) => s + p.error, 0),
  };
}

/**
 * ∭ g dV, kapalı yüzeyin içi: koni parametrelemesi V(ρ, u, v) = c + ρ (S(u, v) − c),
 * dV = ρ² (S − c) · (S_u × S_v) dρ du dv (işaretli). Kapalı yüzeylerde (yıldız biçimli
 * olmasa bile) işaretli integral, yüzeyin içindeki ∭ g dV'ye eşittir.
 */
export function coneVolumeIntegral(
  g: ScalarFn,
  S: SurfaceFn,
  u: readonly [number, number],
  v: readonly [number, number],
  c: Vec3,
): Estimate {
  return integrate2(
    (uu, vv) => {
      const { p, su, sv } = S(uu, vv);
      const d: Vec3 = [p[0] - c[0], p[1] - c[1], p[2] - c[2]];
      const jac = dot(d, cross(su, sv));
      if (jac === 0) return 0;
      const radial = integrate(
        (rho) => rho * rho * g([c[0] + rho * d[0], c[1] + rho * d[1], c[2] + rho * d[2]]),
        0,
        1,
        1e-8,
        6,
      );
      return radial.value * jac;
    },
    u,
    v,
  );
}

/** Yüzeyin örnek noktalarının ortalaması (koni merkezi için). */
export function centroid(
  S: SurfaceFn,
  u: readonly [number, number],
  v: readonly [number, number],
  n = 12,
): Vec3 {
  const sum: Vec3 = [0, 0, 0];
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) {
      const { p } = S(
        u[0] + ((i + 0.5) * (u[1] - u[0])) / n,
        v[0] + ((j + 0.5) * (v[1] - v[0])) / n,
      );
      for (let k = 0; k < 3; k++) sum[k] = sum[k]! + p[k]!;
    }
  }
  return [sum[0] / (n * n), sum[1] / (n * n), sum[2] / (n * n)];
}

/**
 * Yüzey kapalı mı: (u, v) dikdörtgeninin her kenarı ya tek noktaya büzülür (kutup) ya da
 * karşı kenarla çakışır (dikiş). `tol` kutu boyuna göre mutlak tolerans.
 */
export function isClosed(
  S: SurfaceFn,
  u: readonly [number, number],
  v: readonly [number, number],
  tol: number,
  n = 16,
): boolean {
  const near = (a: Vec3, b: Vec3) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) <= tol;
  const samples = (fn: (s: number) => Vec3, a: number, b: number) =>
    Array.from({ length: n + 1 }, (_, i) => fn(a + ((b - a) * i) / n));
  const edges = {
    bottom: samples((s) => S(s, v[0]).p, u[0], u[1]),
    top: samples((s) => S(s, v[1]).p, u[0], u[1]),
    left: samples((s) => S(u[0], s).p, v[0], v[1]),
    right: samples((s) => S(u[1], s).p, v[0], v[1]),
  };
  const collapsed = (e: Vec3[]) => e.every((p) => near(p, e[0]!));
  const matches = (a: Vec3[], b: Vec3[]) => a.every((p, i) => near(p, b[i]!));
  const ok = (e: Vec3[], opposite: Vec3[]) => collapsed(e) || matches(e, opposite);
  return (
    ok(edges.bottom, edges.top) &&
    ok(edges.top, edges.bottom) &&
    ok(edges.left, edges.right) &&
    ok(edges.right, edges.left)
  );
}
