/**
 * Yerçekimi torku (statik tutma torku) G(q) = ∂V/∂q, V = Σ mᵢ g z_cᵢ.
 *
 * Model: her DH satırı bir bağ; bağ, önceki çerçevenin orijininden kendi orijinine uzanan düzgün
 * çubuk, kütle merkezi orta noktada. Kütle ρ √(a² + d²) (bağın uzunluğu); prizmatik satırda d
 * değişken olduğundan kütleye katılmaz (ρ |a|): eklem uzarken kütle değişmez. İsteğe bağlı uç yükü son orijinde.
 * Orijin oₖ, k'den önceki ya da k'deki eklemlerle hareket eder (std ve mdh'de aynı kural):
 *   ∂oₖ/∂q_j = z_j × (oₖ − p_j) (döner), z_j (prizmatik), j > k ise 0.
 * Orta noktanın türevi iki ucun türevlerinin ortalaması (prizmatik eklemde çubuk uzasa da tam).
 * Kuvvet dengesi: eklemlerin uygulaması gereken tork τ = G(q); g aşağı (−z).
 */
import { chain, type DhValues, type JointType } from './dh.ts';
import { jacobian } from './jacobian.ts';

export type V3 = [number, number, number];

export const GRAVITY = 9.81;
/** Bağların doğrusal yoğunluğu (kg/m). */
export const LINK_DENSITY = 1;

export interface GravityLoad {
  /** Bağ kütle merkezleri ve kütleleri (uzunluğu 0 olan bağ atlanır); son öğe uç yükü olabilir. */
  masses: { at: V3; mass: number; payload?: true }[];
  /** Eklem başına tutma torku (döner: N·m, prizmatik: N), tablo sırasıyla. */
  torques: { row: number; joint: 'R' | 'P'; tau: number }[];
  /** Toplam potansiyel enerji V (J), taban z = 0'a göre. */
  energy: number;
}

export function gravityLoad(
  rows: readonly DhValues[],
  joints: readonly JointType[],
  payload = 0,
  g = GRAVITY,
  density = LINK_DENSITY,
): GravityLoad {
  const origins = chain(rows).map((m): V3 => [m[3]!, m[7]!, m[11]!]);
  const { columns } = jacobian(rows, joints);
  // ∂z(oₖ)/∂q (sütun c için)
  const dz = (k: number, c: (typeof columns)[number]) => {
    if (c.row + 1 > k) return 0;
    if (c.joint === 'P') return c.axis[2];
    const o = origins[k]!;
    const r: V3 = [o[0] - c.point[0], o[1] - c.point[1], o[2] - c.point[2]];
    return c.axis[0] * r[1] - c.axis[1] * r[0];
  };
  const masses: GravityLoad['masses'] = [];
  const tau = columns.map(() => 0);
  let energy = 0;
  for (let k = 1; k < origins.length; k++) {
    const a = origins[k - 1]!;
    const b = origins[k]!;
    const r = rows[k - 1]!;
    const m = density * (joints[k - 1] === 'P' ? Math.abs(r.a) : Math.hypot(r.a, r.d));
    if (m < 1e-12) continue;
    const at: V3 = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2];
    masses.push({ at, mass: m });
    energy += m * g * at[2];
    columns.forEach((c, j) => {
      tau[j]! += m * g * 0.5 * (dz(k - 1, c) + dz(k, c));
    });
  }
  if (payload > 0) {
    const n = origins.length - 1;
    masses.push({ at: origins[n]!, mass: payload, payload: true });
    energy += payload * g * origins[n]![2];
    columns.forEach((c, j) => {
      tau[j]! += payload * g * dz(n, c);
    });
  }
  return {
    masses,
    torques: columns.map((c, j) => ({ row: c.row, joint: c.joint, tau: tau[j]! })),
    energy,
  };
}
