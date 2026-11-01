import { chain, type DhValues, type JointType } from './dh.ts';
import { multiply, rotation, translation, type Mat4 } from './frames.ts';

/**
 * Geometrik Jacobian ve sönümlü en küçük kareler (DLS) ters kinematiği.
 *
 * Sütunlar eklem ekseninden kurulur (tablo türevi değil): eksen birim z, üzerindeki nokta p,
 * uç p_e. Döner: J_v = z × (p_e − p), J_ω = z; prizmatik: J_v = z, J_ω = 0. Eklemin ekseni
 * standart DH'de bir önceki çerçevenin z'si, modifiyede Rx(α) Tx(a)'dan sonraki z'dir.
 * DLS (Buss 2004) yalnızca konum görevi için: Δq = Σ σᵢ/(σᵢ² + λᵢ²) vᵢ uᵢᵀ e. Sönüm tekil değer
 * başına uyarlanır: σ < ε iken λ² = (1 − (σ/ε)²) λ₀², yoksa 0 (tekillikten uzakta tam Gauss–Newton).
 */
export type V3 = [number, number, number];

export interface JacobianColumn {
  /** Tablodaki satır */
  row: number;
  joint: Exclude<JointType, 'F'>;
  /** Eklem ekseni (birim) ve üzerindeki nokta */
  axis: V3;
  point: V3;
  v: V3;
  w: V3;
}

const cross = (a: V3, b: V3): V3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const originOf = (m: Mat4): V3 => [m[3]!, m[7]!, m[11]!];

export function jacobian(
  rows: readonly DhValues[],
  joints: readonly JointType[],
): { columns: JacobianColumn[]; tip: V3 } {
  const frames = chain(rows);
  const tip = originOf(frames[frames.length - 1]!);
  const columns: JacobianColumn[] = [];
  rows.forEach((r, row) => {
    const joint = joints[row];
    if (joint !== 'R' && joint !== 'P') return;
    // Eklemin önündeki çerçeve: z ekseni eklem ekseni
    const before =
      r.convention === 'std'
        ? frames[row]!
        : [frames[row]!, rotation('x', r.alpha), translation(r.a, 0, 0)].reduce(multiply);
    const axis: V3 = [before[2]!, before[6]!, before[10]!];
    const point = originOf(before);
    const v =
      joint === 'P' ? axis : cross(axis, [tip[0] - point[0], tip[1] - point[1], tip[2] - point[2]]);
    columns.push({ row, joint, axis, point, v, w: joint === 'R' ? axis : [0, 0, 0] });
  });
  return { columns, tip };
}

/** Simetrik 3 × 3 matrisin özdeğer ve özvektörleri (Jacobi dönmeleri). */
export function symmetricEigen3(input: readonly number[]): { values: V3; vectors: V3[] } {
  const a = [...input];
  const v = [1, 0, 0, 0, 1, 0, 0, 0, 1];
  for (let sweep = 0; sweep < 32; sweep++) {
    const off = Math.abs(a[1]!) + Math.abs(a[2]!) + Math.abs(a[5]!);
    if (off < 1e-14) break;
    for (const [p, q] of [
      [0, 1],
      [0, 2],
      [1, 2],
    ] as const) {
      const apq = a[3 * p + q]!;
      if (Math.abs(apq) < 1e-300) continue;
      const theta = (a[3 * q + q]! - a[3 * p + p]!) / (2 * apq);
      const t = Math.sign(theta || 1) / (Math.abs(theta) + Math.sqrt(theta * theta + 1));
      const c = 1 / Math.sqrt(t * t + 1);
      const s = t * c;
      for (let k = 0; k < 3; k++) {
        const akp = a[3 * k + p]!;
        const akq = a[3 * k + q]!;
        a[3 * k + p] = c * akp - s * akq;
        a[3 * k + q] = s * akp + c * akq;
      }
      for (let k = 0; k < 3; k++) {
        const apk = a[3 * p + k]!;
        const aqk = a[3 * q + k]!;
        a[3 * p + k] = c * apk - s * aqk;
        a[3 * q + k] = s * apk + c * aqk;
      }
      for (let k = 0; k < 3; k++) {
        const vkp = v[3 * k + p]!;
        const vkq = v[3 * k + q]!;
        v[3 * k + p] = c * vkp - s * vkq;
        v[3 * k + q] = s * vkp + c * vkq;
      }
    }
  }
  return {
    values: [a[0]!, a[4]!, a[8]!],
    vectors: [0, 1, 2].map((j) => [v[j]!, v[3 + j]!, v[6 + j]!] as V3),
  };
}

export interface DlsOptions {
  /** En büyük sönüm λ₀ ve sönümün başladığı tekil değer ε */
  lambda: number;
  epsilon: number;
}

const DLS: DlsOptions = { lambda: 0.08, epsilon: 0.05 };

/** Konum görevi için tek DLS adımı: Δq (sütun sırasıyla). */
export function dlsStep(
  columns: readonly Pick<JacobianColumn, 'v'>[],
  error: V3,
  options: DlsOptions = DLS,
): number[] {
  const jjt = new Array<number>(9).fill(0);
  for (const { v } of columns)
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) jjt[3 * i + j]! += v[i]! * v[j]!;
  const { values, vectors } = symmetricEigen3(jjt);
  // JᵀΣ: uᵢ yönündeki hatanın payı; J Jᵀ özdeğeri σ²
  const dx: V3 = [0, 0, 0];
  values.forEach((eigen, i) => {
    const sigma2 = Math.max(eigen, 0);
    const sigma = Math.sqrt(sigma2);
    const damping =
      sigma < options.epsilon ? (1 - (sigma / options.epsilon) ** 2) * options.lambda ** 2 : 0;
    const denom = sigma2 + damping;
    if (denom < 1e-18) return;
    const u = vectors[i]!;
    const proj = (u[0] * error[0] + u[1] * error[1] + u[2] * error[2]) / denom;
    for (let k = 0; k < 3; k++) dx[k]! += proj * u[k]!;
  });
  return columns.map(({ v }) => v[0]! * dx[0] + v[1]! * dx[1] + v[2]! * dx[2]);
}

export interface IkJoint {
  /** Satır */
  row: number;
  joint: 'R' | 'P';
  value: number;
  limits: readonly [number, number] | null;
}

export interface DlsResult {
  /** Eklem değerleri (`joints` sırasıyla) */
  q: number[];
  tip: V3;
  error: number;
  converged: boolean;
  iterations: number;
}

/** Bir kare içinde en çok yineleme, adım başına görev ve eklem sınırı. */
const MAX_ITERATIONS = 40;
const TOLERANCE = 1e-4;
const MAX_TASK_STEP = 0.25;
const MAX_JOINT_STEP = 0.35;

const place = (rows: readonly DhValues[], joints: readonly IkJoint[], q: readonly number[]) => {
  const out = rows.map((r) => ({ ...r }));
  joints.forEach((j, i) => {
    if (j.joint === 'R') out[j.row]!.theta = q[i]!;
    else out[j.row]!.d = q[i]!;
  });
  return out;
};

/**
 * Hedef uç konumuna DLS yinelemesi (eklem limitleriyle). Ulaşılamazsa en yakın duruş döner
 * (`converged: false`, kalan hata `error`). Uzunluk ölçeği `scale` (kolun boyu) görev adımını
 * ve toleransı belirler.
 */
export function dlsSolve(
  rows: readonly DhValues[],
  jointTypes: readonly JointType[],
  joints: readonly IkJoint[],
  target: V3,
  scale = 1,
): DlsResult {
  let q = joints.map((j) => j.value);
  let best = { q, tip: [0, 0, 0] as V3, error: Infinity };
  let iterations = 0;
  for (; iterations < MAX_ITERATIONS; iterations++) {
    const { columns, tip } = jacobian(place(rows, joints, q), jointTypes);
    const e: V3 = [target[0] - tip[0], target[1] - tip[1], target[2] - tip[2]];
    const error = Math.hypot(...e);
    if (error < best.error) best = { q, tip, error };
    if (error < TOLERANCE * scale) break;
    const limit = MAX_TASK_STEP * scale;
    const clipped = error > limit ? (e.map((c) => (c * limit) / error) as V3) : e;
    const step = dlsStep(columns, clipped);
    const largest = Math.max(...step.map(Math.abs));
    const shrink = largest > MAX_JOINT_STEP ? MAX_JOINT_STEP / largest : 1;
    q = q.map((v, i) => {
      const next = v + step[i]! * shrink;
      const l = joints[i]!.limits;
      return l ? Math.min(l[1], Math.max(l[0], next)) : next;
    });
  }
  return { ...best, converged: best.error < 10 * TOLERANCE * scale, iterations };
}
