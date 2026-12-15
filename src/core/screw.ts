/**
 * Vida teorisi (Lynch & Park, Modern Robotics): bükülme (twist) V = (ω, v), adjoint, üstel
 * eşleme ve üstel çarpım (PoE). DH zincirinden:
 *   uzay vida ekseni (döner) S = (ω, −ω × q): ω eklem ekseni (birim), q üzerindeki nokta;
 *   prizmatik S = (0, ω).
 *   Uzay Jacobian'ı J_s: o anki konumdaki vida eksenleri; gövde J_b = Ad_{T⁻¹} J_s.
 *   PoE: T(q) = e^{[S₁]q₁} ⋯ e^{[Sₙ]qₙ} M; S ve M ev konumunda (tüm q = 0).
 * Geometrik Jacobian'dan farkı: J_s'nin doğrusal kısmı uçtaki değil, uzay orijininden geçen
 * noktanın hızıdır (v_uç = v_s + ω × p_uç).
 */
import { chain, type DhValues, type JointType } from './dh.ts';
import { jacobian } from './jacobian.ts';
import { IDENTITY, inverse, multiply, type Mat4 } from './frames.ts';

export type V3 = [number, number, number];
/** (ωx, ωy, ωz, vx, vy, vz) */
export type Twist = [number, number, number, number, number, number];

const cross = (a: V3, b: V3): V3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/** Uzay vida eksenleri (o anki konumda): J_s'nin sütunları, satır sırasıyla. */
export function spaceScrews(
  rows: readonly DhValues[],
  joints: readonly JointType[],
): { row: number; joint: 'R' | 'P'; S: Twist }[] {
  return jacobian(rows, joints).columns.map((c) => {
    const w = c.axis;
    if (c.joint === 'P') return { row: c.row, joint: c.joint, S: [0, 0, 0, w[0], w[1], w[2]] };
    const v = cross(c.point, w); // −ω × q = q × ω
    return { row: c.row, joint: c.joint, S: [w[0], w[1], w[2], v[0], v[1], v[2]] };
  });
}

/** Ad_T V: (Rω, [p]Rω + Rv). */
export function adjoint(T: Mat4, V: Twist): Twist {
  const R = (x: V3): V3 => [
    T[0]! * x[0] + T[1]! * x[1] + T[2]! * x[2],
    T[4]! * x[0] + T[5]! * x[1] + T[6]! * x[2],
    T[8]! * x[0] + T[9]! * x[1] + T[10]! * x[2],
  ];
  const p: V3 = [T[3]!, T[7]!, T[11]!];
  const w = R([V[0], V[1], V[2]]);
  const Rv = R([V[3], V[4], V[5]]);
  const pw = cross(p, w);
  return [w[0], w[1], w[2], pw[0] + Rv[0], pw[1] + Rv[1], pw[2] + Rv[2]];
}

/** Gövde Jacobian'ı: J_b = Ad_{T_sb⁻¹} J_s (uç çerçevesinde ifade). */
export function bodyScrews(
  rows: readonly DhValues[],
  joints: readonly JointType[],
): { row: number; joint: 'R' | 'P'; S: Twist }[] {
  const frames = chain(rows);
  const Tinv = inverse(frames[frames.length - 1]!)!;
  return spaceScrews(rows, joints).map((c) => ({ ...c, S: adjoint(Tinv, c.S) }));
}

/** e^{[S]θ} (Rodrigues; ω = 0 ise öteleme). */
export function screwExp(S: Twist, theta: number): Mat4 {
  const w: V3 = [S[0], S[1], S[2]];
  const v: V3 = [S[3], S[4], S[5]];
  const n = Math.hypot(...w);
  if (n < 1e-12) {
    return [1, 0, 0, v[0] * theta, 0, 1, 0, v[1] * theta, 0, 0, 1, v[2] * theta, 0, 0, 0, 1];
  }
  // |ω| = 1 varsayılır (vida ekseni); değilse ölçekle
  const u: V3 = [w[0] / n, w[1] / n, w[2] / n];
  const vv: V3 = [v[0] / n, v[1] / n, v[2] / n];
  const t = theta * n;
  const c = Math.cos(t);
  const s = Math.sin(t);
  const K = [0, -u[2], u[1], u[2], 0, -u[0], -u[1], u[0], 0];
  const K2 = [0, 1, 2, 3, 4, 5, 6, 7, 8].map((i) => {
    const r = Math.floor(i / 3);
    const col = i % 3;
    return K[3 * r]! * K[col]! + K[3 * r + 1]! * K[3 + col]! + K[3 * r + 2]! * K[6 + col]!;
  });
  const I = [1, 0, 0, 0, 1, 0, 0, 0, 1];
  const R = I.map((x, i) => x + s * K[i]! + (1 - c) * K2[i]!);
  // G(θ) = Iθ + (1 − cos θ)[ω] + (θ − sin θ)[ω]²
  const G = I.map((x, i) => x * t + (1 - c) * K[i]! + (t - s) * K2[i]!);
  const p = [0, 1, 2].map((r) => G[3 * r]! * vv[0] + G[3 * r + 1]! * vv[1] + G[3 * r + 2]! * vv[2]);
  return [
    R[0]!,
    R[1]!,
    R[2]!,
    p[0]!,
    R[3]!,
    R[4]!,
    R[5]!,
    p[1]!,
    R[6]!,
    R[7]!,
    R[8]!,
    p[2]!,
    0,
    0,
    0,
    1,
  ];
}

/** PoE: e^{[S₁]q₁} ⋯ e^{[Sₙ]qₙ} M. */
export function productOfExponentials(
  screws: readonly Twist[],
  q: readonly number[],
  M: Mat4,
): Mat4 {
  return [...screws.map((S, i) => screwExp(S, q[i]!)), M].reduce(multiply);
}

/** Vida parametreleri: döner eksende hatve h = ω·v ve eksen üzerindeki nokta ω × v; ω = 0'da h = ∞. */
export function screwParameters(S: Twist): { axis: V3; point: V3 | null; pitch: number } {
  const w: V3 = [S[0], S[1], S[2]];
  const v: V3 = [S[3], S[4], S[5]];
  const n = Math.hypot(...w);
  if (n < 1e-12) {
    const m = Math.hypot(...v);
    return { axis: [v[0] / m, v[1] / m, v[2] / m], point: null, pitch: Infinity };
  }
  return {
    axis: [w[0] / n, w[1] / n, w[2] / n],
    point: cross(w, v).map((x) => x / (n * n)) as V3,
    pitch: dot(w, v) / (n * n),
  };
}

/**
 * Ev konumu: eklem değişkeni tek bir ad olan satırlarda o hücre 0 yapılır. Hücre bir ifadeyse
 * (θ = q₁ + π/2 gibi) ev konumu tanımsız: null.
 */
export function homeRows(
  rows: readonly DhValues[],
  joints: readonly JointType[],
  variables: readonly (number | null)[],
): DhValues[] | null {
  let k = 0;
  const out: DhValues[] = [];
  for (let i = 0; i < rows.length; i++) {
    const r = rows[i]!;
    const j = joints[i];
    if (j !== 'R' && j !== 'P') {
      out.push(r);
      continue;
    }
    if (variables[k++] === null) return null;
    out.push(j === 'R' ? { ...r, theta: 0 } : { ...r, d: 0 });
  }
  return out;
}

/**
 * se(3) logaritması (Modern Robotics MatrixLog6): T = e^{[S]θ} olacak birim vida S (|ω| = 1,
 * ya da ω = 0 ise |v| = 1) ve θ ≥ 0. Dönme açısı π'de eksen R'nin köşegeninden (MatrixLog3).
 */
export function screwLog(T: Mat4): { S: Twist; theta: number } {
  const R = [T[0]!, T[1]!, T[2]!, T[4]!, T[5]!, T[6]!, T[8]!, T[9]!, T[10]!];
  const p: V3 = [T[3]!, T[7]!, T[11]!];
  const c = Math.min(1, Math.max(-1, (R[0]! + R[4]! + R[8]! - 1) / 2));
  if (c >= 1 - 1e-12) {
    const n = Math.hypot(...p);
    if (n < 1e-15) return { S: [0, 0, 0, 0, 0, 0], theta: 0 };
    return { S: [0, 0, 0, p[0] / n, p[1] / n, p[2] / n], theta: n };
  }
  let w: V3;
  let theta: number;
  if (c <= -1 + 1e-12) {
    theta = Math.PI;
    if (Math.abs(1 + R[8]!) > 1e-9) {
      const k = 1 / Math.sqrt(2 * (1 + R[8]!));
      w = [k * R[2]!, k * R[5]!, k * (1 + R[8]!)];
    } else if (Math.abs(1 + R[4]!) > 1e-9) {
      const k = 1 / Math.sqrt(2 * (1 + R[4]!));
      w = [k * R[1]!, k * (1 + R[4]!), k * R[7]!];
    } else {
      const k = 1 / Math.sqrt(2 * (1 + R[0]!));
      w = [k * (1 + R[0]!), k * R[3]!, k * R[6]!];
    }
  } else {
    theta = Math.acos(c);
    const s = 2 * Math.sin(theta);
    w = [(R[7]! - R[5]!) / s, (R[2]! - R[6]!) / s, (R[3]! - R[1]!) / s];
  }
  // v = G⁻¹(θ) p, G⁻¹ = I/θ − [ω]/2 + (1/θ − cot(θ/2)/2)[ω]²
  const wp = cross(w, p);
  const wwp = cross(w, wp);
  const k = 1 / theta - 1 / (2 * Math.tan(theta / 2));
  const v = [0, 1, 2].map((i) => p[i]! / theta - wp[i]! / 2 + k * wwp[i]!);
  return { S: [w[0], w[1], w[2], v[0]!, v[1]!, v[2]!], theta };
}

/** PoE'den uzay Jacobian'ı (MR JacobianSpace): J_s,i = Ad_{e^{[S₁]q₁}⋯e^{[S_{i−1}]q_{i−1}}} S_i. */
export function jacobianSpaceFromScrews(screws: readonly Twist[], q: readonly number[]): Twist[] {
  let T = IDENTITY;
  return screws.map((S, i) => {
    if (i > 0) T = multiply(T, screwExp(screws[i - 1]!, q[i - 1]!));
    return adjoint(T, S);
  });
}

/** Gövde vidalarından gövde Jacobian'ı (MR JacobianBody): J_b,i = Ad_{e^{−[B_n]q_n}⋯e^{−[B_{i+1}]q_{i+1}}} B_i. */
export function jacobianBodyFromScrews(screws: readonly Twist[], q: readonly number[]): Twist[] {
  const out: Twist[] = new Array<Twist>(screws.length);
  let T = IDENTITY;
  for (let i = screws.length - 1; i >= 0; i--) {
    if (i < screws.length - 1) {
      const B = screws[i + 1]!.map((x) => -x) as Twist;
      T = multiply(T, screwExp(B, q[i + 1]!));
    }
    out[i] = adjoint(T, screws[i]!);
  }
  return out;
}
