import type { FieldEval } from './flux.ts';
import type { Vec3 } from './probe.ts';
import { anyNormal, cross } from './rmf.ts';

/**
 * Curl probu: ekseni n olan küçük bir çark ve onun çevresindeki halka.
 *
 * - Çarkın açısal hızı ω = ½ (curl F)·n (akışkan içindeki küçük bir çark böyle döner).
 * - Halka sirkülasyonu Γ = ∮ F·dr; halka küçüldükçe Γ/(πr²) → (curl F)·n (Stokes).
 *
 * Halka integrali periyodik olduğundan eşit aralıklı yamuk kuralı üstel hızla yakınsar.
 */

export interface Circulation {
  center: Vec3;
  /** Birim eksen (halkanın normali; sağ el kuralıyla dolaşım yönü). */
  axis: Vec3;
  radius: number;
  circulation: number;
  area: number;
}

/** n'ye dik, sağ elli birim taban (e1 × e2 = n). */
export function planeBasis(n: Vec3): [Vec3, Vec3] {
  const e1 = anyNormal(n);
  return [e1, cross(n, e1)];
}

export const normalize = (v: Vec3): Vec3 => {
  const l = Math.hypot(...v);
  return [v[0] / l, v[1] / l, v[2] / l];
};

/** Halka üzerindeki noktalar ve birim teğetler (n etrafında pozitif yönde). */
export function ringSamples(c: Vec3, n: Vec3, r: number, count: number) {
  const [e1, e2] = planeBasis(n);
  return Array.from({ length: count }, (_, k) => {
    const a = (2 * Math.PI * k) / count;
    const [ca, sa] = [Math.cos(a), Math.sin(a)];
    const point: Vec3 = [0, 1, 2].map((i) => c[i]! + r * (ca * e1[i]! + sa * e2[i]!)) as Vec3;
    const tangent: Vec3 = [0, 1, 2].map((i) => -sa * e1[i]! + ca * e2[i]!) as Vec3;
    return { point, tangent };
  });
}

export function circulation(
  f: FieldEval,
  center: Vec3,
  axis: Vec3,
  radius: number,
  samples = 96,
): Circulation | null {
  const n = normalize(axis);
  if (!(radius > 0) || !n.every(Number.isFinite)) return null;
  const out = new Float64Array(3);
  let sum = 0;
  for (const { point, tangent } of ringSamples(center, n, radius, samples)) {
    out.fill(NaN);
    f(...point, out);
    const v = out[0]! * tangent[0] + out[1]! * tangent[1] + out[2]! * tangent[2];
    if (!Number.isFinite(v)) return null;
    sum += v;
  }
  // ds = r · 2π / samples
  return {
    center,
    axis: n,
    radius,
    circulation: (sum * 2 * Math.PI * radius) / samples,
    area: Math.PI * radius * radius,
  };
}

/** Jacobian'dan curl: J[i][j] = ∂Fᵢ/∂xⱼ. */
export function curlFromJacobian(J: readonly (readonly number[])[]): Vec3 {
  return [J[2]![1]! - J[1]![2]!, J[0]![2]! - J[2]![0]!, J[1]![0]! - J[0]![1]!];
}
