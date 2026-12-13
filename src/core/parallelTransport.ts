/**
 * Paralel taşıma ve holonomi. (u, v) düzleminde merkezi (u₀, v₀), yarıçapı ρ olan çember
 * (pozitif yönde) yüzeyde kapalı bir eğri verir; teğet vektör V = a r_u + b r_v bu eğri
 * boyunca paralel taşınır:
 *   ȧ^k + Γ^k_ij u̇^i V^j = 0   (RK4, t ∈ [0, 2π])
 * Bir tur sonunda V başlangıçtaki vektörden Δφ açısı kadar döner (holonomi). Gauss–Bonnet:
 * eğrinin sardığı bölge D için Δφ ≡ ∬_D K dA (mod 2π); düz yüzeyde 0, kürede kapalı alan.
 */
import { christoffel, type SurfaceJet, type Vec3 } from './geodesic.ts';
import { forms } from './curvatureLines.ts';

const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: Vec3, b: Vec3): Vec3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const comb = (a: number, x: Vec3, b: number, y: Vec3): Vec3 => [
  a * x[0] + b * y[0],
  a * x[1] + b * y[1],
  a * x[2] + b * y[2],
];

export interface Transport {
  /** Eğri üzerindeki noktalar ve o noktadaki taşınan vektör (3B), t = 0 … 2π. */
  points: Vec3[];
  vectors: Vec3[];
  /** Holonomi açısı (−π, π]: başlangıç vektöründen son vektöre, normal n = r_u × r_v etrafında. */
  holonomy: number;
  /** |V| sapması (kesin çözümde uzunluk korunur): doğruluk göstergesi. */
  drift: number;
}

export interface TransportOptions {
  /** RK4 adımı sayısı (tur başına). */
  steps?: number;
  /** (u, v) tanım bölgesinde mi (periyodik sarılma çağırana ait). */
  inDomain?: (u: number, v: number) => boolean;
}

/**
 * (u₀, v₀) merkezli ρ yarıçaplı (u, v) çemberi boyunca paralel taşıma; V₀ = (a, b) (u, v)
 * bileşenleri. Eğri tanım bölgesinden çıkar ya da tekil noktadan geçerse null.
 */
export function transportAroundCircle(
  jet: SurfaceJet,
  center: readonly [number, number],
  rho: number,
  v0: readonly [number, number],
  o: TransportOptions = {},
): Transport | null {
  const n = o.steps ?? 720;
  const h = (2 * Math.PI) / n;
  const at = (t: number): [number, number] => [
    center[0] + rho * Math.cos(t),
    center[1] + rho * Math.sin(t),
  ];
  const vel = (t: number): [number, number] => [-rho * Math.sin(t), rho * Math.cos(t)];
  // V′ = −Γ(u̇, V)
  const f = (t: number, V: [number, number]): [number, number] | null => {
    const [u, v] = at(t);
    if (o.inDomain && !o.inDomain(u, v)) return null;
    const j = jet(u, v);
    const c = j && christoffel(j);
    if (!c) return null;
    const [du, dv] = vel(t);
    const [a, b] = V;
    // Γ^k_ij u̇^i V^j, simetrik: uu, uv, vv
    const g = (G: Vec3) => G[0] * du * a + G[1] * (du * b + dv * a) + G[2] * dv * b;
    return [-g(c.G1), -g(c.G2)];
  };
  const embed = (t: number, V: readonly [number, number]): [Vec3, Vec3] | null => {
    const j = jet(...at(t));
    return j ? [j[0]!, comb(V[0], j[1]!, V[1], j[2]!)] : null;
  };

  let V: [number, number] = [v0[0], v0[1]];
  const first = embed(0, V);
  if (!first) return null;
  const points: Vec3[] = [first[0]];
  const vectors: Vec3[] = [first[1]];
  const len0 = Math.hypot(...first[1]);
  if (!(len0 > 0)) return null;
  let drift = 0;
  for (let i = 0; i < n; i++) {
    const t = i * h;
    const k1 = f(t, V);
    const k2 = k1 && f(t + h / 2, [V[0] + (h / 2) * k1[0], V[1] + (h / 2) * k1[1]]);
    const k3 = k2 && f(t + h / 2, [V[0] + (h / 2) * k2[0], V[1] + (h / 2) * k2[1]]);
    const k4 = k3 && f(t + h, [V[0] + h * k3[0], V[1] + h * k3[1]]);
    if (!k1 || !k2 || !k3 || !k4) return null;
    V = [
      V[0] + (h / 6) * (k1[0] + 2 * k2[0] + 2 * k3[0] + k4[0]),
      V[1] + (h / 6) * (k1[1] + 2 * k2[1] + 2 * k3[1] + k4[1]),
    ];
    const e = embed(t + h, V);
    if (!e) return null;
    points.push(e[0]);
    vectors.push(e[1]);
    drift = Math.max(drift, Math.abs(Math.hypot(...e[1]) / len0 - 1));
  }
  // Son nokta başlangıçla aynı (çember kapalı): açı ilk teğet düzlemde
  const j0 = jet(...at(0))!;
  const normal = cross(j0[1]!, j0[2]!);
  const a = vectors[0]!;
  const b = vectors[n]!;
  const holonomy = Math.atan2(dot(normal, cross(a, b)) / Math.hypot(...normal), dot(a, b));
  return { points, vectors, holonomy, drift };
}

/**
 * Çemberin sardığı (u, v) diskinde ∬ K dA = ∬ K √(EG − F²) du dv; kutupsal koordinatta
 * Gauss–Legendre (yarıçap) × orta nokta (açı). Tanımsız noktada NaN.
 */
export function curvatureIntegral(
  jet: SurfaceJet,
  center: readonly [number, number],
  rho: number,
  nr = 24,
  nt = 96,
): number {
  const [xs, ws] = gaussLegendre(nr);
  let sum = 0;
  for (let i = 0; i < nr; i++) {
    const r = (rho * (xs[i]! + 1)) / 2;
    const wr = (rho * ws[i]!) / 2;
    for (let k = 0; k < nt; k++) {
      const th = ((k + 0.5) * 2 * Math.PI) / nt;
      const j = jet(center[0] + r * Math.cos(th), center[1] + r * Math.sin(th));
      const f = j && forms(j);
      if (!f) return NaN;
      const det = f.E * f.G - f.F * f.F;
      const K = (f.L * f.N - f.M * f.M) / det;
      sum += K * Math.sqrt(det) * r * wr * ((2 * Math.PI) / nt);
    }
  }
  return sum;
}

/** Açıyı (−π, π] aralığına sarar. */
export const wrapAngle = (x: number) => x - 2 * Math.PI * Math.round(x / (2 * Math.PI));

/** n noktalı Gauss–Legendre düğümleri ve ağırlıkları [−1, 1] (Newton ile). */
function gaussLegendre(n: number): [number[], number[]] {
  const xs: number[] = [];
  const ws: number[] = [];
  for (let i = 1; i <= n; i++) {
    let x = Math.cos((Math.PI * (i - 0.25)) / (n + 0.5));
    let dp = 0;
    for (let it = 0; it < 100; it++) {
      let p0 = 1;
      let p1 = x;
      for (let k = 2; k <= n; k++) {
        const p2 = ((2 * k - 1) * x * p1 - (k - 1) * p0) / k;
        p0 = p1;
        p1 = p2;
      }
      dp = (n * (x * p1 - p0)) / (x * x - 1);
      const dx = p1 / dp;
      x -= dx;
      if (Math.abs(dx) < 1e-15) break;
    }
    xs.push(x);
    ws.push(2 / ((1 - x * x) * dp * dp));
  }
  return [xs, ws];
}
