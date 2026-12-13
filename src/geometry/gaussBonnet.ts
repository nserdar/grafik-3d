import { parametricCurvature } from '../core/curvature.ts';
import { gaussLegendre } from '../core/flux.ts';
import type { SurfaceJet } from '../core/probe.ts';

/**
 * Parametre dikdörtgeninde Gauss–Bonnet (sınırlı biçim): r(u, v), [u₀, u₁] × [v₀, v₁] bir
 * diskin görüntüsü olduğundan
 *
 *   ∫∫K dA + ∮k_g ds + Σθᵢ = 2π
 *
 * (θᵢ köşelerdeki dönüş açıları). Kenarlar (u, v) düzleminde saat yönünün tersine dolaşılır;
 * normal n = r_u × r_v / ‖·‖, sol taraf n × γ′ olduğundan k_g ds = γ″ · (n × γ′) / ‖γ′‖² dt.
 * Kapalı yüzeylerin dikişleri (u = 0 ↔ 2π) birbirini götürür. İç integral ve kenarlar bileşik
 * Gauss–Legendre ile, türevler dual sayılardan (kesin) — ağdan bağımsız ikinci bir hesap.
 * Sınırda tekil nokta (kutup: r_u = 0) ya da tanımsız değer varsa null.
 */
export interface BoundaryCheck {
  /** ∫∫K dA (tüm parametre dikdörtgeni) */
  interior: number;
  /** ∮k_g ds */
  geodesic: number;
  /** Köşe dönüş açılarının toplamı */
  corners: number;
}

const GL = gaussLegendre(10);
/** Eksen başına parça sayısı (iç integralde PIECES², kenarda PIECES × 10 nokta). */
const PIECES = 8;

type V = [number, number, number];
const dot = (a: V, b: V) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: V, b: V): V => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const neg = (a: V): V => [-a[0], -a[1], -a[2]];

/** Bileşik Gauss–Legendre noktaları ve ağırlıkları [a, b]'de. */
function nodes(a: number, b: number): { x: number[]; w: number[] } {
  const x: number[] = [];
  const w: number[] = [];
  const h = (b - a) / PIECES;
  for (let p = 0; p < PIECES; p++) {
    const mid = a + (p + 0.5) * h;
    GL.x.forEach((g, i) => {
      x.push(mid + (h / 2) * g);
      w.push((h / 2) * GL.w[i]!);
    });
  }
  return { x, w };
}

export function patchGaussBonnet(
  jet: SurfaceJet,
  u: readonly [number, number],
  v: readonly [number, number],
): BoundaryCheck | null {
  const out = new Float64Array(18);
  const at = (a: number, b: number) => {
    jet(a, b, out);
    const col = (j: number): V => [out[j]!, out[6 + j]!, out[12 + j]!];
    return { ru: col(1), rv: col(2), ruu: col(3), ruv: col(4), rvv: col(5) };
  };
  const finite = (...vs: V[]) => vs.every((x) => x.every(Number.isFinite));

  const U = nodes(u[0], u[1]);
  const W = nodes(v[0], v[1]);

  let interior = 0;
  for (let i = 0; i < U.x.length; i++) {
    for (let j = 0; j < W.x.length; j++) {
      const d = at(U.x[i]!, W.x[j]!);
      const J = Math.hypot(...cross(d.ru, d.rv));
      const { K } = parametricCurvature(d.ru, d.rv, d.ruu, d.ruv, d.rvv);
      const g = K * J;
      // İçteki tekil nokta (koni ucu) integrali bozmasın diye alanı sıfırsa katkı yok
      if (J === 0) continue;
      if (!Number.isFinite(g)) return null;
      interior += g * U.w[i]! * W.w[j]!;
    }
  }

  // Kenar: sabit olan parametre, dolaşma yönü (±1) ve hangi türevin teğet olduğu
  const edge = (fixed: number, along: 'u' | 'v', sign: 1 | -1): number | null => {
    const Q = along === 'u' ? U : W;
    let sum = 0;
    for (let i = 0; i < Q.x.length; i++) {
      const d = along === 'u' ? at(Q.x[i]!, fixed) : at(fixed, Q.x[i]!);
      const t = along === 'u' ? d.ru : d.rv;
      const tt = along === 'u' ? d.ruu : d.rvv;
      const n = cross(d.ru, d.rv);
      const nl = Math.hypot(...n);
      const tl2 = dot(t, t);
      if (!finite(t, tt, n) || !(nl > 1e-12) || !(tl2 > 1e-24)) return null;
      const g = sign === 1 ? t : neg(t);
      sum += (dot(tt, cross(n, g)) / (nl * tl2)) * Q.w[i]!;
    }
    return sum;
  };
  const edges = [edge(v[0], 'u', 1), edge(u[1], 'v', 1), edge(v[1], 'u', -1), edge(u[0], 'v', -1)];
  if (edges.some((e) => e === null)) return null;

  // Köşe: gelen a, giden b; θ = atan2(n · (a × b), a · b)
  const turn = (cu: number, cv: number, a: (d: ReturnType<typeof at>) => V, b: typeof a) => {
    const d = at(cu, cv);
    const n = cross(d.ru, d.rv);
    const [x, y] = [a(d), b(d)];
    return Math.atan2(dot(n, cross(x, y)) / Math.hypot(...n), dot(x, y));
  };
  const corners =
    turn(
      u[0],
      v[0],
      (d) => neg(d.rv),
      (d) => d.ru,
    ) +
    turn(
      u[1],
      v[0],
      (d) => d.ru,
      (d) => d.rv,
    ) +
    turn(
      u[1],
      v[1],
      (d) => d.rv,
      (d) => neg(d.ru),
    ) +
    turn(
      u[0],
      v[1],
      (d) => neg(d.ru),
      (d) => neg(d.rv),
    );
  if (!Number.isFinite(corners)) return null;

  return {
    interior,
    geodesic: (edges as number[]).reduce((s, e) => s + e, 0),
    corners,
  };
}
