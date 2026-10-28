import {
  frameOf,
  multiply,
  quaternionOf,
  rotation,
  translation,
  type Mat4,
  type Quaternion,
} from './frames.ts';

/**
 * Dönme gösterimleri (çerçevenin R kısmı): ZYX Euler (yaw ψ, pitch θ, roll φ; R = Rz(ψ)Ry(θ)Rx(φ)),
 * ZYZ Euler (R = Rz(φ)Ry(θ)Rz(ψ)), eksen-açı (k, θ) ve birim kuaterniyon (w ≥ 0). Hepsi
 * matristen okunur ve matrise geri yazılabilir.
 *
 * Gimbal kilidi: ZYX'te θ = ±π/2, ZYZ'de θ = 0 ya da π iken iki dış açı aynı eksene düşer;
 * yalnızca toplamları (ya da farkları) belirlenebilir. Okumada ikinci açı 0 alınır.
 */
export const SINGULAR = 1e-6;
/** Kilide yakınlık: ikinci açının kilit değerine uzaklığı ~1,1°'den az (Euler açıları kötü koşullu). */
export const NEAR_LOCK = 0.02;

const r = (m: Mat4, i: number, j: number) => m[4 * i + j]!;

export interface Euler {
  /** Sırasıyla birinci, ikinci, üçüncü dönme açısı (radyan). */
  angles: [number, number, number];
  /** Gimbal kilidinde true (birinci ve üçüncü açı ayrılamaz). */
  locked: boolean;
  /** Kilide yakın: açılar küçük R değişimine çok duyarlı. */
  near: boolean;
}

/** ZYX (yaw-pitch-roll): R = Rz(ψ)·Ry(θ)·Rx(φ); açılar [ψ, θ, φ]. */
export function eulerZYX(m: Mat4): Euler {
  const s = Math.max(-1, Math.min(1, -r(m, 2, 0)));
  const theta = Math.asin(s);
  const c = Math.hypot(r(m, 0, 0), r(m, 1, 0));
  if (c < SINGULAR) {
    // θ = ±π/2: ψ ∓ φ belirlenir; φ = 0
    const psi = Math.atan2(-r(m, 0, 1), r(m, 1, 1));
    return { angles: [psi, theta, 0], locked: true, near: true };
  }
  return {
    angles: [Math.atan2(r(m, 1, 0), r(m, 0, 0)), theta, Math.atan2(r(m, 2, 1), r(m, 2, 2))],
    locked: false,
    near: c < NEAR_LOCK,
  };
}

/** ZYZ: R = Rz(φ)·Ry(θ)·Rz(ψ); açılar [φ, θ, ψ], θ ∈ [0, π]. */
export function eulerZYZ(m: Mat4): Euler {
  const theta = Math.acos(Math.max(-1, Math.min(1, r(m, 2, 2))));
  const s = Math.hypot(r(m, 0, 2), r(m, 1, 2));
  if (s < SINGULAR) {
    // θ = 0: φ + ψ; θ = π: φ − ψ belirlenir; ψ = 0
    const phi =
      r(m, 2, 2) > 0 ? Math.atan2(r(m, 1, 0), r(m, 0, 0)) : Math.atan2(-r(m, 0, 1), r(m, 1, 1));
    return { angles: [phi, theta, 0], locked: true, near: true };
  }
  return {
    angles: [Math.atan2(r(m, 1, 2), r(m, 0, 2)), theta, Math.atan2(r(m, 2, 1), -r(m, 2, 0))],
    locked: false,
    near: s < NEAR_LOCK,
  };
}

type P3 = readonly [number, number, number];
const ORIGIN: P3 = [0, 0, 0];

export function fromZYX(psi: number, theta: number, phi: number, p: P3 = ORIGIN): Mat4 {
  return [translation(...p), rotation('z', psi), rotation('y', theta), rotation('x', phi)].reduce(
    multiply,
  );
}

export function fromZYZ(phi: number, theta: number, psi: number, p: P3 = ORIGIN): Mat4 {
  return [translation(...p), rotation('z', phi), rotation('y', theta), rotation('z', psi)].reduce(
    multiply,
  );
}

/** Eksen-açı (birim k, θ ∈ [0, π]); dönme yoksa k = z. Kuaterniyondan (π yakınında da kararlı). */
export function axisAngle(m: Mat4): { axis: [number, number, number]; angle: number } {
  const [w, x, y, z] = quaternionOf(m);
  const v = Math.hypot(x, y, z);
  if (v < 1e-12) return { axis: [0, 0, 1], angle: 0 };
  const sign = w < 0 ? -1 : 1;
  return {
    axis: [(sign * x) / v, (sign * y) / v, (sign * z) / v],
    angle: 2 * Math.atan2(v, Math.abs(w)),
  };
}

/** Rodrigues: k ekseni çevresinde θ (eksen normalleştirilir; sıfır eksende birim). */
export function fromAxisAngle(
  k: readonly [number, number, number],
  angle: number,
  p: P3 = ORIGIN,
): Mat4 {
  const n = Math.hypot(...k);
  if (n < 1e-12) return frameOf([1, 0, 0, 0], p);
  const s = Math.sin(angle / 2) / n;
  return frameOf([Math.cos(angle / 2), k[0] * s, k[1] * s, k[2] * s], p);
}

/** Kanonik birim kuaterniyon (w ≥ 0). */
export function quaternion(m: Mat4): Quaternion {
  const q = quaternionOf(m);
  return q[0] < 0 ? (q.map((c) => -c) as unknown as Quaternion) : q;
}

/** Kuaterniyondan (normalleştirilir; sıfırda birim). */
export function fromQuaternion(q: readonly [number, number, number, number], p: P3 = ORIGIN): Mat4 {
  const n = Math.hypot(...q);
  if (n < 1e-12) return frameOf([1, 0, 0, 0], p);
  return frameOf(q.map((c) => c / n) as unknown as Quaternion, p);
}
