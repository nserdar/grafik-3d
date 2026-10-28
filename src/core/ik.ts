/**
 * Düzlemsel 2R/3R kolların analitik ters kinematiği (xy düzlemi, z ekseni çevresinde döner
 * eklemler). 2R: kosinüs teoremi, iki çözüm (dirsek yukarı / aşağı). 3R: uç yönelimi φ verilir,
 * bilek noktası w = p − a₃(cos φ, sin φ) 2R ile çözülür, q₃ = φ − q₁ − q₂.
 */
export type Elbow = 'up' | 'down';

export interface IkSolution {
  elbow: Elbow;
  q: number[];
}

export interface IkResult {
  solutions: IkSolution[];
  /** Ulaşılamıyorsa: 'far' (|w| > a₁ + a₂) ya da 'near' (|w| < |a₁ − a₂|). */
  unreachable?: 'far' | 'near';
}

/** Sınırda (cos q₂ ≈ ±1) iki çözüm çakışır; küçük sayısal taşma kırpılır. */
const EDGE = 1e-9;

export function ik2r(a1: number, a2: number, x: number, y: number): IkResult {
  const r2 = x * x + y * y;
  let c = (r2 - a1 * a1 - a2 * a2) / (2 * a1 * a2);
  if (c > 1 + EDGE) return { solutions: [], unreachable: 'far' };
  if (c < -1 - EDGE) return { solutions: [], unreachable: 'near' };
  c = Math.max(-1, Math.min(1, c));
  const solve = (elbow: Elbow): IkSolution => {
    // Dirsek yukarı: q₂ < 0 (eklem 2 tabandan bakınca saat yönünde) — dirsek hedef doğrusunun üstünde
    const q2 = (elbow === 'up' ? -1 : 1) * Math.acos(c);
    const q1 = Math.atan2(y, x) - Math.atan2(a2 * Math.sin(q2), a1 + a2 * Math.cos(q2));
    return { elbow, q: [wrap(q1), q2] };
  };
  return { solutions: [solve('up'), solve('down')] };
}

export function ik3r(
  a: readonly [number, number, number],
  x: number,
  y: number,
  phi: number,
): IkResult {
  const wx = x - a[2] * Math.cos(phi);
  const wy = y - a[2] * Math.sin(phi);
  const r = ik2r(a[0], a[1], wx, wy);
  return {
    ...r,
    solutions: r.solutions.map((s) => ({
      elbow: s.elbow,
      q: [...s.q, wrap(phi - s.q[0]! - s.q[1]!)],
    })),
  };
}

/** Düzlemsel ileri kinematik: uç (x, y) ve yönelim φ = Σq. */
export function fkPlanar(a: readonly number[], q: readonly number[]): [number, number, number] {
  let x = 0;
  let y = 0;
  let angle = 0;
  a.forEach((len, i) => {
    angle += q[i]!;
    x += len * Math.cos(angle);
    y += len * Math.sin(angle);
  });
  return [x, y, angle];
}

/** (−π, π] aralığına. */
export function wrap(v: number): number {
  const t = v - 2 * Math.PI * Math.floor((v + Math.PI) / (2 * Math.PI));
  return t === -Math.PI ? Math.PI : t;
}
