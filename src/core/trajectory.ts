/**
 * Noktadan noktaya eklem yörüngeleri (Modern Robotics, Bölüm 9): q(t) = q_A + (q_B − q_A)·s(τ),
 * τ = t/T. Zaman ölçekleme s(τ):
 *   kübik:   3τ² − 2τ³ — uçlarda hız 0, ivme sıçrar (±6)
 *   kuintik: 10τ³ − 15τ⁴ + 6τ⁵ — uçlarda hız ve ivme 0
 *   trapez (LSPB): sabit ivme, sabit hız, sabit yavaşlama; `blend` = t_b/T ∈ (0, 0,5]
 * Düz çizgi eklem uzayındadır: A ve B limit içindeyse yol da limit içindedir.
 */
export type Profile = 'cubic' | 'quintic' | 'lspb';

export const PROFILES: readonly Profile[] = ['cubic', 'quintic', 'lspb'];

export interface TrajectorySettings {
  profile: Profile;
  /** Süre T (s) */
  duration: number;
  /** Trapezde t_b/T */
  blend: number;
  /** Başlangıç ve bitiş duruşu (eklem sırasıyla) */
  a: number[];
  b: number[];
}

export const MIN_DURATION = 0.1;
export const MAX_DURATION = 60;
export const MIN_BLEND = 0.05;
export const MAX_BLEND = 0.5;

/** Normalleştirilmiş profil: s, ds/dτ, d²s/dτ². */
export function timeScaling(
  profile: Profile,
  tau: number,
  blend: number,
): { s: number; ds: number; dds: number } {
  const u = Math.min(1, Math.max(0, tau));
  switch (profile) {
    case 'cubic':
      return { s: u * u * (3 - 2 * u), ds: 6 * u * (1 - u), dds: 6 - 12 * u };
    case 'quintic':
      return {
        s: u ** 3 * (10 + u * (-15 + 6 * u)),
        ds: 30 * u * u * (1 - u) ** 2,
        dds: 60 * u * (1 - u) * (1 - 2 * u),
      };
    case 'lspb': {
      const b = Math.min(MAX_BLEND, Math.max(MIN_BLEND, blend));
      const v = 1 / (1 - b);
      const a = v / b;
      if (u < b) return { s: 0.5 * a * u * u, ds: a * u, dds: a };
      if (u <= 1 - b) return { s: v * (u - b / 2), ds: v, dds: 0 };
      const r = 1 - u;
      return { s: 1 - 0.5 * a * r * r, ds: a * r, dds: -a };
    }
  }
}

/** En büyük |ds/dτ| ve |d²s/dτ²| (kapalı biçim). */
export function peakScaling(profile: Profile, blend: number): { ds: number; dds: number } {
  switch (profile) {
    case 'cubic':
      return { ds: 1.5, dds: 6 };
    case 'quintic':
      return { ds: 1.875, dds: 10 / Math.sqrt(3) };
    case 'lspb': {
      const b = Math.min(MAX_BLEND, Math.max(MIN_BLEND, blend));
      return { ds: 1 / (1 - b), dds: 1 / (b * (1 - b)) };
    }
  }
}

/** t anında eklem başına q, q̇, q̈. */
export function sampleTrajectory(
  tr: TrajectorySettings,
  t: number,
): { q: number[]; dq: number[]; ddq: number[] } {
  const T = tr.duration;
  const { s, ds, dds } = timeScaling(tr.profile, t / T, tr.blend);
  // Aralığın dışında tutuluyor: hız ve ivme 0
  const inside = t >= 0 && t <= T;
  const delta = tr.a.map((q, i) => tr.b[i]! - q);
  return {
    q: tr.a.map((q, i) => q + delta[i]! * s),
    dq: delta.map((d) => (inside ? (d * ds) / T : 0)),
    ddq: delta.map((d) => (inside ? (d * dds) / (T * T) : 0)),
  };
}
