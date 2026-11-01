import type { DhValues, JointType } from './dh.ts';
import { jacobian, symmetricEigen3, type JacobianColumn, type V3 } from './jacobian.ts';

/**
 * Konum Jacobian'ı J_v'nin manipülabilite ölçüleri. Literatürde JJᵀ ile (JJᵀ)⁻¹ karışık
 * kullanıldığından burada elipsoitler açıkça adlandırılır:
 *   hız:   { J q̇ : ‖q̇‖ ≤ 1 } = ẋᵀ(JJᵀ)⁻¹ẋ ≤ 1, yarı eksenler σᵢuᵢ
 *   kuvvet: { f : ‖Jᵀf‖ ≤ 1 } = fᵀ(JJᵀ)f ≤ 1, yarı eksenler uᵢ/σᵢ
 * Eksenler aynı, uzunluklar ters. Yoshikawa indeksi w = √det(JJᵀ) = Π σᵢ.
 *
 * Düzlemsel kolda J_v hep rank 2'dir: 3 × 3 det hep 0 olur ve w anlamsızlaşır. Bu yüzden ölçüler
 * kolun genel rankı r ile alınır (rastgele duruşlarda en büyük rank): anlık rank r'nin altına
 * düşerse gerçek tekillik vardır, yapısal olarak olmayan yönler sayılmaz.
 */
export interface Manipulability {
  /** Azalan tekil değerler (uzunluk 3) */
  sigma: V3;
  /** Karşılık gelen sol tekil vektörler */
  axes: [V3, V3, V3];
  /** Kolun genel rankı */
  rank: number;
  /** Π σᵢ (i ≤ rank) */
  w: number;
  /** σ₁/σ_r; tekilde Infinity */
  condition: number;
  /** Tekillik türü: uzak, yakın ya da tam */
  state: 'regular' | 'near' | 'singular';
  /** Yakın/tam tekillikte kaybolan yön (u_r) */
  lost: V3 | null;
}

/** σ_r/σ₁ bunun altında: tam tekil (sayısal sıfır) / tekilliğe yakın. */
export const SINGULAR_RATIO = 1e-6;
export const NEAR_RATIO = 0.05;

function singular(columns: readonly Pick<JacobianColumn, 'v'>[]) {
  const jjt = new Array<number>(9).fill(0);
  for (const { v } of columns)
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) jjt[3 * i + j]! += v[i]! * v[j]!;
  const { values, vectors } = symmetricEigen3(jjt);
  const order = [0, 1, 2].sort((a, b) => values[b]! - values[a]!);
  return {
    sigma: order.map((i) => Math.sqrt(Math.max(values[i]!, 0))) as V3,
    axes: order.map((i) => vectors[i]!) as [V3, V3, V3],
  };
}

const rankOf = (sigma: V3) =>
  sigma.filter((s) => s > SINGULAR_RATIO * sigma[0] && s > 1e-12).length;

/** Sabit tohumlu örnek duruşlar: sonuç her çağrıda aynı. */
const SAMPLES = [0.73, -1.21, 2.05, 0.37, -2.6, 1.49, -0.58, 1.87];

/** Kolun genel rankı: örnek duruşlarda J_v'nin en büyük rankı. */
export function genericRank(rows: readonly DhValues[], joints: readonly JointType[]): number {
  let rank = 0;
  for (let s = 0; s < 6; s++) {
    let c = 0;
    const sample = rows.map((r, i) => {
      if (joints[i] === 'R') return { ...r, theta: SAMPLES[(s + 3 * c++) % SAMPLES.length]! };
      if (joints[i] === 'P')
        return { ...r, d: r.d + 0.1 * SAMPLES[(s + 3 * c++) % SAMPLES.length]! };
      return r;
    });
    rank = Math.max(rank, rankOf(singular(jacobian(sample, joints).columns).sigma));
    if (rank === 3) break;
  }
  return rank;
}

const cross = (a: V3, b: V3): V3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];

/**
 * Tam tekillikte sıfır tekil değerin vektörleri belirsizdir (düzlemsel kolda kaybolan yön ile
 * yapısal z karışır). Duruş çok az oynatılır: orada rank tam olduğundan u_r belirli ve sürekli;
 * eksenler ona göre yeniden kurulur (u₁ korunur, dik kalır).
 */
function resolveAxes(
  rows: readonly DhValues[],
  joints: readonly JointType[],
  rank: number,
  axes: [V3, V3, V3],
) {
  for (const step of [1e-3, 1e-2, 1e-1]) {
    const moved = rows.map((r, i) =>
      joints[i] === 'R'
        ? { ...r, theta: r.theta + step * (i + 1) }
        : joints[i] === 'P'
          ? { ...r, d: r.d + step * (i + 1) }
          : r,
    );
    const near = singular(jacobian(moved, joints).columns);
    if (rankOf(near.sigma) < rank) continue;
    const u = axes[0];
    const t = near.axes[rank - 1]!;
    const along = u[0] * t[0] + u[1] * t[1] + u[2] * t[2];
    const raw: V3 = [t[0] - along * u[0], t[1] - along * u[1], t[2] - along * u[2]];
    const n = Math.hypot(...raw);
    if (n < 1e-9) continue;
    const lost = raw.map((c) => c / n) as V3;
    const third = cross(u, lost);
    axes[rank - 1] = lost;
    axes[rank === 2 ? 2 : 1] = third;
    return;
  }
}

/**
 * Tek duruşun w değeri ve σ_r/σ₁ oranı (rank önceden bilinir: Monte Carlo'da hızlı yol).
 */
export function poseIndex(
  columns: readonly Pick<JacobianColumn, 'v'>[],
  rank: number,
): { w: number; ratio: number } {
  const { sigma } = singular(columns);
  let w = 1;
  for (let i = 0; i < rank; i++) w *= sigma[i]!;
  return { w: rank > 0 ? w : 0, ratio: rank > 0 && sigma[0] > 0 ? sigma[rank - 1]! / sigma[0] : 0 };
}

export function manipulability(
  rows: readonly DhValues[],
  joints: readonly JointType[],
): Manipulability {
  const rank = genericRank(rows, joints);
  const { sigma, axes } = singular(jacobian(rows, joints).columns);
  if (rank >= 2 && rankOf(sigma) < rank) resolveAxes(rows, joints, rank, axes);
  const used = sigma.slice(0, rank);
  const last = rank > 0 ? sigma[rank - 1]! : 0;
  const ratio = sigma[0] > 0 ? last / sigma[0] : 0;
  const state = ratio < SINGULAR_RATIO ? 'singular' : ratio < NEAR_RATIO ? 'near' : 'regular';
  return {
    sigma,
    axes,
    rank,
    w: rank > 0 ? used.reduce((a, b) => a * b, 1) : 0,
    condition: state === 'singular' ? Infinity : sigma[0] / last,
    state,
    lost: state === 'regular' || rank === 0 ? null : axes[rank - 1]!,
  };
}

/** Elipsoidin yarı eksen uzunlukları; yapısal olarak olmayan yönler 0, kuvvette üst sınır `cap`. */
export function ellipsoidRadii(m: Manipulability, kind: 'velocity' | 'force', cap: number): V3 {
  return m.sigma.map((s, i) => {
    if (i >= m.rank) return 0;
    return kind === 'velocity' ? s : Math.min(cap, s > 0 ? 1 / s : cap);
  }) as V3;
}
