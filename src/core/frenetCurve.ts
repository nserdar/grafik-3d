/**
 * Eğrilik ve burulmadan eğri (eğrilerin temel teoremi): κ(s) > 0 ve τ(s) verilince eğri,
 * katı hareket dışında tektir. Frenet–Serret denklemleri
 *   r′ = T,  T′ = κN,  N′ = −κT + τB,  B′ = −τN
 * yay uzunluğu s'de RK4 ile çözülür; başlangıç r = 0, T = x̂, N = ŷ, B = ẑ.
 */
export type Vec3 = [number, number, number];

export interface FrenetCurve {
  /** r(s) örnekleri (s0'dan s1'e, steps + 1 nokta). */
  points: Vec3[];
  /** Son çatı (T, N, B). */
  frame: [Vec3, Vec3, Vec3];
  /** |r(s1) − r(s0)|: kapanma açığı (kapalı eğride 0). */
  gap: number;
  /** Çatının ortonormallikten en büyük sapması (doğruluk göstergesi). */
  drift: number;
}

/** κ ve τ tanımsız (NaN) olursa orada durulur: eldeki parça döner. */
export function frenetCurve(
  kappa: (s: number) => number,
  tau: (s: number) => number,
  s0: number,
  s1: number,
  steps = 2000,
): FrenetCurve | null {
  if (!(s1 > s0) || steps < 1) return null;
  const h = (s1 - s0) / steps;
  // Durum: r, T, N, B (12 bileşen)
  let y = [0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1];
  const f = (s: number, y: number[]): number[] | null => {
    const k = kappa(s);
    const t = tau(s);
    if (!Number.isFinite(k) || !Number.isFinite(t)) return null;
    const out = new Array<number>(12);
    for (let i = 0; i < 3; i++) {
      const T = y[3 + i]!;
      const N = y[6 + i]!;
      const B = y[9 + i]!;
      out[i] = T;
      out[3 + i] = k * N;
      out[6 + i] = -k * T + t * B;
      out[9 + i] = -t * N;
    }
    return out;
  };
  const add = (a: number[], b: number[], c: number) => a.map((x, i) => x + c * b[i]!);
  const points: Vec3[] = [[0, 0, 0]];
  let drift = 0;
  for (let i = 0; i < steps; i++) {
    const s = s0 + i * h;
    const k1 = f(s, y);
    const k2 = k1 && f(s + h / 2, add(y, k1, h / 2));
    const k3 = k2 && f(s + h / 2, add(y, k2, h / 2));
    const k4 = k3 && f(s + h, add(y, k3, h));
    if (!k1 || !k2 || !k3 || !k4) break;
    y = y.map((x, j) => x + (h / 6) * (k1[j]! + 2 * k2[j]! + 2 * k3[j]! + k4[j]!));
    points.push([y[0]!, y[1]!, y[2]!]);
    drift = Math.max(drift, orthoError(y));
  }
  if (points.length < 2) return null;
  const end = points[points.length - 1]!;
  return {
    points,
    frame: [
      [y[3]!, y[4]!, y[5]!],
      [y[6]!, y[7]!, y[8]!],
      [y[9]!, y[10]!, y[11]!],
    ],
    gap: Math.hypot(...end),
    drift,
  };
}

/** max |QᵀQ − I|: Q = [T N B]. */
function orthoError(y: number[]): number {
  const v = (k: number): Vec3 => [y[3 + 3 * k]!, y[4 + 3 * k]!, y[5 + 3 * k]!];
  const d = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  let e = 0;
  for (let a = 0; a < 3; a++) {
    for (let b = a; b < 3; b++) e = Math.max(e, Math.abs(d(v(a), v(b)) - (a === b ? 1 : 0)));
  }
  return e;
}
