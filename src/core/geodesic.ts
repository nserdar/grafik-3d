/**
 * Jeodezikler: parametreli yüzeyde (u, v) düzleminde jeodezik denklemi
 *   ü^k + Γ^k_ij u̇^i u̇^j = 0
 * Dormand–Prince RK45 (uyarlamalı adım) ile çözülür. Christoffel sembolleri r'nin birinci ve
 * ikinci türevlerinden (dual sayılarla kesin): [E F; F G] [Γ¹_ij; Γ²_ij] = [r_ij·r_u; r_ij·r_v].
 *
 * Kesin çözümde hız |r′| sabittir: sayısal hız sapması doğruluk göstergesidir. Dönel yüzeyde
 * (z ekseni etrafında) Clairaut integrali L_z = (r × T)_z = ρ cos ψ jeodezik boyunca sabittir.
 */
export type Vec3 = [number, number, number];

/** r ve türevleri: [r, r_u, r_v, r_uu, r_uv, r_vv]. */
export type SurfaceJet = (u: number, v: number) => Vec3[] | null;

const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const lin = (a: number, x: Vec3, b: number, y: Vec3): Vec3 => [
  a * x[0] + b * y[0],
  a * x[1] + b * y[1],
  a * x[2] + b * y[2],
];

/** Metrik ve Christoffel sembolleri: Γ[k][ij], ij ∈ {uu, uv, vv}. */
export function christoffel(
  j: Vec3[],
): { E: number; F: number; G: number; G1: Vec3; G2: Vec3 } | null {
  const [, ru, rv, ruu, ruv, rvv] = j as [Vec3, Vec3, Vec3, Vec3, Vec3, Vec3];
  const E = dot(ru, ru);
  const F = dot(ru, rv);
  const G = dot(rv, rv);
  const det = E * G - F * F;
  if (!(det > 1e-14 * (E * G || 1))) return null;
  const solve = (r: Vec3): [number, number] => {
    const a = dot(r, ru);
    const b = dot(r, rv);
    return [(G * a - F * b) / det, (E * b - F * a) / det];
  };
  const [g1uu, g2uu] = solve(ruu);
  const [g1uv, g2uv] = solve(ruv);
  const [g1vv, g2vv] = solve(rvv);
  return { E, F, G, G1: [g1uu, g1uv, g1vv], G2: [g2uu, g2uv, g2vv] };
}

/** Durum (u, v, u′, v′) için türev. */
function rhs(jet: SurfaceJet, s: number[]): number[] | null {
  const j = jet(s[0]!, s[1]!);
  if (!j) return null;
  const c = christoffel(j);
  if (!c) return null;
  const [du, dv] = [s[2]!, s[3]!];
  const q = [du * du, 2 * du * dv, dv * dv];
  return [
    du,
    dv,
    -(c.G1[0] * q[0]! + c.G1[1] * q[1]! + c.G1[2] * q[2]!),
    -(c.G2[0] * q[0]! + c.G2[1] * q[1]! + c.G2[2] * q[2]!),
  ];
}

/** (u′, v′) yönünde birim hızlı teğet: |r_u u′ + r_v v′| = 1. */
export function unitDirection(
  jet: SurfaceJet,
  u: number,
  v: number,
  du: number,
  dv: number,
): [number, number] | null {
  const j = jet(u, v);
  if (!j) return null;
  const w = lin(du, j[1]!, dv, j[2]!);
  const n = Math.hypot(...w);
  return n > 0 ? [du / n, dv / n] : null;
}

/**
 * Teğet düzlemde r_u'dan φ açısındaki birim yön (metrikte açı, parametre düzleminde değil):
 * e₁ = r_u/|r_u|, e₂ = Gram–Schmidt ile r_v'den; w = cos φ e₁ + sin φ e₂ → (u′, v′).
 */
export function tangentAngleDirection(
  jet: SurfaceJet,
  u: number,
  v: number,
  phi: number,
): [number, number] | null {
  const j = jet(u, v);
  if (!j) return null;
  const c = christoffel(j);
  if (!c) return null;
  const ru = j[1]!;
  const rv = j[2]!;
  const e1 = lin(1 / Math.sqrt(c.E), ru, 0, ru);
  const p = lin(1, rv, -dot(rv, e1), e1);
  const e2 = lin(1 / Math.hypot(...p), p, 0, p);
  const w = lin(Math.cos(phi), e1, Math.sin(phi), e2);
  // [E F; F G](a, b) = (w·r_u, w·r_v)
  const a0 = dot(w, ru);
  const b0 = dot(w, rv);
  const det = c.E * c.G - c.F * c.F;
  return [(c.G * a0 - c.F * b0) / det, (c.E * b0 - c.F * a0) / det];
}

export interface GeodesicOptions {
  /** Hedef yay uzunluğu. */
  length: number;
  /** (u, v) tanım bölgesinde mi (dışarı çıkınca durur)? */
  inDomain: (u: number, v: number) => boolean;
  /** Nokta çizim kutusunda mı (dışarı çıkınca durur)? */
  inBox: (p: Vec3) => boolean;
  /** Periyodik parametreler: [u periyodu, v periyodu] (yoksa 0). */
  periods?: [number, number];
  tolerance?: number;
  maxSteps?: number;
}

export interface Geodesic {
  points: Vec3[];
  uv: [number, number][];
  /** Ulaşılan yay uzunluğu (≤ length). */
  arc: number;
  /** En büyük göreli hız sapması max |‖r′‖ − 1|. */
  drift: number;
  /** Clairaut L_z = (r × T)_z başta ve sonda. */
  clairaut: [number, number];
  /** Neden durdu: uzunluk tamam, bölge/kutu dışı, tekillik. */
  stop: 'length' | 'domain' | 'singular';
}

// Dormand–Prince 5(4) katsayıları
const A = [
  [],
  [1 / 5],
  [3 / 40, 9 / 40],
  [44 / 45, -56 / 15, 32 / 9],
  [19372 / 6561, -25360 / 2187, 64448 / 6561, -212 / 729],
  [9017 / 3168, -355 / 33, 46732 / 5247, 49 / 176, -5103 / 18656],
  [35 / 384, 0, 500 / 1113, 125 / 192, -2187 / 6784, 11 / 84],
];
const B5 = [35 / 384, 0, 500 / 1113, 125 / 192, -2187 / 6784, 11 / 84, 0];
const B4 = [5179 / 57600, 0, 7571 / 16695, 393 / 640, -92097 / 339200, 187 / 2100, 1 / 40];

const position = (jet: SurfaceJet, u: number, v: number) => jet(u, v)?.[0] ?? null;
const speedAt = (jet: SurfaceJet, s: number[]) => {
  const j = jet(s[0]!, s[1]!);
  return j ? Math.hypot(...lin(s[2]!, j[1]!, s[3]!, j[2]!)) : NaN;
};
const clairautAt = (jet: SurfaceJet, s: number[]) => {
  const j = jet(s[0]!, s[1]!);
  if (!j) return NaN;
  const r = j[0]!;
  const t = lin(s[2]!, j[1]!, s[3]!, j[2]!);
  const n = Math.hypot(...t);
  return (r[0] * t[1] - r[1] * t[0]) / n;
};

/**
 * (u₀, v₀)'dan (u′, v′) yönünde jeodezik atışı: yön birim hıza ölçeklenir, böylece parametre
 * yay uzunluğudur. Uyarlamalı adım; nokta listesi her kabul edilen adımda.
 */
export function shootGeodesic(
  jet: SurfaceJet,
  u0: number,
  v0: number,
  du: number,
  dv: number,
  o: GeodesicOptions,
): Geodesic | null {
  const dir = unitDirection(jet, u0, v0, du, dv);
  const p0 = position(jet, u0, v0);
  if (!dir || !p0) return null;
  const tol = o.tolerance ?? 1e-8;
  const maxSteps = o.maxSteps ?? 4000;
  const [pu, pv] = o.periods ?? [0, 0];
  let s = [u0, v0, dir[0], dir[1]];
  let arc = 0;
  let h = o.length / 100;
  const points: Vec3[] = [p0];
  const uv: [number, number][] = [[u0, v0]];
  let drift = 0;
  const c0 = clairautAt(jet, s);
  let stop: Geodesic['stop'] = 'length';

  // Çizim için en büyük adım: çok uzun adımlarda kırık çizgi köşeli görünür
  const hmax = o.length / 200;
  for (let n = 0; n < maxSteps && arc < o.length - 1e-12; n++) {
    h = Math.min(h, hmax, o.length - arc);
    const k: number[][] = [];
    let ok = true;
    for (let i = 0; i < 7; i++) {
      const si = s.map(
        (x, d) => x + h * A[i]!.reduce((acc: number, a, m) => acc + a * k[m]![d]!, 0),
      );
      const f = rhs(jet, si);
      if (!f || !f.every(Number.isFinite)) {
        ok = false;
        break;
      }
      k.push(f);
    }
    if (!ok) {
      if (h < 1e-10 * o.length) {
        stop = 'singular';
        break;
      }
      h /= 4;
      continue;
    }
    const y5 = s.map((x, d) => x + h * B5.reduce((acc, b, m) => acc + b * k[m]![d]!, 0));
    const y4 = s.map((x, d) => x + h * B4.reduce((acc, b, m) => acc + b * k[m]![d]!, 0));
    const err = Math.max(...y5.map((v, d) => Math.abs(v - y4[d]!) / (1 + Math.abs(v))));
    if (err > tol && h > 1e-10 * o.length) {
      h *= Math.max(0.2, 0.9 * (tol / err) ** 0.2);
      continue;
    }
    // Periyodik parametre: aralığa geri sar (kapalı yüzey: küre, tor)
    if (pu > 0) y5[0] = wrap(y5[0]!, u0 - pu / 2, pu);
    if (pv > 0) y5[1] = wrap(y5[1]!, v0 - pv / 2, pv);
    const p = position(jet, y5[0]!, y5[1]!);
    if (!p || !o.inDomain(y5[0]!, y5[1]!) || !o.inBox(p)) {
      stop = 'domain';
      break;
    }
    s = y5;
    arc += h;
    points.push(p);
    uv.push([s[0]!, s[1]!]);
    drift = Math.max(drift, Math.abs(speedAt(jet, s) - 1));
    h *= Math.min(4, 0.9 * (tol / Math.max(err, 1e-300)) ** 0.2);
  }
  return { points, uv, arc, drift, clairaut: [c0, clairautAt(jet, s)], stop };
}

const wrap = (x: number, lo: number, p: number) => lo + ((((x - lo) % p) + p) % p);

/**
 * Jeodezik çemberler: başlangıçtan `count` eşit metrik açıyla jeodezikler (yelpaze), her birinin
 * `radii` yay uzunluğundaki noktaları birleştirilir. Kısa kalan (kutudan çıkan) jeodezikte o
 * yarıçap için nokta yok (çember orada kesilir).
 */
export function geodesicCircles(
  jet: SurfaceJet,
  u0: number,
  v0: number,
  radii: readonly number[],
  count: number,
  o: Omit<GeodesicOptions, 'length'>,
): { spokes: Vec3[][]; circles: (Vec3 | null)[][] } {
  const R = Math.max(...radii);
  const spokes: Vec3[][] = [];
  const circles: (Vec3 | null)[][] = radii.map(() => []);
  for (let i = 0; i < count; i++) {
    const phi = (2 * Math.PI * i) / count;
    const d = tangentAngleDirection(jet, u0, v0, phi);
    const g = d && shootGeodesic(jet, u0, v0, d[0], d[1], { ...o, length: R });
    spokes.push(g?.points ?? []);
    radii.forEach((r, k) => circles[k]!.push(g ? pointAtArc(g, r) : null));
  }
  return { spokes, circles };
}

/**
 * Jeodezikte yay uzunluğu `r` olan nokta (ardışık noktalar arasında kirişle; periyodik
 * parametre sarılmasından etkilenmez); ulaşılmadıysa null.
 */
function pointAtArc(g: Geodesic, r: number): Vec3 | null {
  if (r > g.arc + 1e-9) return null;
  let acc = 0;
  for (let i = 1; i < g.points.length; i++) {
    const a = g.points[i - 1]!;
    const b = g.points[i]!;
    const d = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    if (acc + d >= r || i === g.points.length - 1) {
      const t = d > 0 ? Math.min(1, (r - acc) / d) : 0;
      return lin(1 - t, a, t, b);
    }
    acc += d;
  }
  return g.points[0] ?? null;
}
