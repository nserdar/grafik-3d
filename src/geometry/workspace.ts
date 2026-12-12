import type { DhValues, JointType } from '../core/dh.ts';
import { jacobian } from '../core/jacobian.ts';
import { genericRank, NEAR_RATIO, poseIndex } from '../core/manipulability.ts';
import { viridis } from './field.ts';

/**
 * Monte Carlo çalışma alanı: eklem değişkenleri limitleri içinde düzgün dağılımla örneklenir, her
 * duruşta uç konumu ve manipülabilite w hesaplanır. Renk w'nin değeridir; nokta yoğunluğu ise
 * eklem uzayındaki düzgün örneklemenin izdüşümüdür, kol o bölgede "iyi" demek değildir.
 * Tohum sabit: aynı tablo aynı bulutu verir.
 */
export interface WorkspaceVar {
  /** Bu değişkeni kullanan tablo satırları (aynı ad birden çok satırda olabilir). */
  rows: readonly number[];
  kind: 'R' | 'P';
  limits: readonly [number, number];
}

export interface WorkspaceJob {
  rows: readonly DhValues[];
  joints: readonly JointType[];
  vars: readonly WorkspaceVar[];
  count: number;
}

export interface WorkspaceStats {
  count: number;
  /** Tabandan en uzak uç */
  reach: number;
  /** Renk ölçeğinin üstü: en büyük w */
  wMax: number;
  wMean: number;
  /** Tekilliğe yakın duruşların oranı (σ_r/σ₁ < 0,05) */
  nearShare: number;
  /** Bulutun sınır kutusu (veri) */
  min: [number, number, number];
  max: [number, number, number];
}

export interface WorkspaceResult {
  /** Veri koordinatında */
  positions: Float32Array;
  /** Doğrusal RGB */
  colors: Float32Array;
  stats: WorkspaceStats;
}

const SEED = 0x9e3779b9;

/** mulberry32: küçük, tohumlu üreteç. */
function random(seed: number) {
  let a = seed | 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function sampleWorkspace(job: WorkspaceJob): WorkspaceResult {
  const { joints, vars, count } = job;
  const rank = genericRank(job.rows, joints);
  const next = random(SEED);
  const rows = job.rows.map((r) => ({ ...r }));
  const positions = new Float32Array(3 * count);
  const w = new Float64Array(count);
  let wMax = 0;
  let wSum = 0;
  let near = 0;
  let reach = 0;
  const min: [number, number, number] = [Infinity, Infinity, Infinity];
  const max: [number, number, number] = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < count; i++) {
    for (const v of vars) {
      const q = v.limits[0] + next() * (v.limits[1] - v.limits[0]);
      for (const row of v.rows) {
        if (v.kind === 'R') rows[row]!.theta = q;
        else rows[row]!.d = q;
      }
    }
    const { columns, tip } = jacobian(rows, joints);
    positions[3 * i] = tip[0];
    positions[3 * i + 1] = tip[1];
    positions[3 * i + 2] = tip[2];
    reach = Math.max(reach, Math.hypot(...tip));
    for (let c = 0; c < 3; c++) {
      min[c] = Math.min(min[c]!, tip[c]!);
      max[c] = Math.max(max[c]!, tip[c]!);
    }
    const p = poseIndex(columns, rank);
    w[i] = p.w;
    wMax = Math.max(wMax, p.w);
    wSum += p.w;
    if (p.ratio < NEAR_RATIO) near++;
  }
  const colors = new Float32Array(3 * count);
  for (let i = 0; i < count; i++) colors.set(viridis(wMax > 0 ? w[i]! / wMax : 0), 3 * i);
  return {
    positions,
    colors,
    stats: {
      count,
      reach,
      wMax,
      wMean: count ? wSum / count : 0,
      nearShare: count ? near / count : 0,
      min,
      max,
    },
  };
}
