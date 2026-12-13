import { describe, expect, it } from 'vitest';
import { cartesianPath } from './cartesianPath.ts';
import { chain, type DhValues, type JointType } from './dh.ts';
import { sampleTrajectory, samplePath, type TrajectorySettings } from './trajectory.ts';

// Düzlemsel 2R (l = 1, 1)
const rows: DhValues[] = [
  { theta: 0, d: 0, a: 1, alpha: 0, convention: 'std' },
  { theta: 0, d: 0, a: 1, alpha: 0, convention: 'std' },
];
const types: JointType[] = ['R', 'R'];
const ik = [
  { row: 0, joint: 'R' as const, value: 0, limits: null },
  { row: 1, joint: 'R' as const, value: 0, limits: null },
];
const tip = (q: number[]) => {
  const m = chain(rows.map((r, i) => ({ ...r, theta: q[i]! }))).at(-1)!;
  return [m[3]!, m[7]!, m[11]!];
};

describe('Kartezyen yörünge', () => {
  const a = [0.3, 1.2];
  const b = [1.1, 0.6];
  const c = cartesianPath(rows, types, ik, a, b);

  it('uç her örnekte A–B doğrusunda, B duruşuna varır', () => {
    expect(c.deviation).toBeLessThan(1e-3);
    expect(c.endMismatch).toBeLessThan(1e-2);
    for (const q of c.path.filter((_, i) => i % 10 === 0)) {
      const p = tip(q);
      const d = [c.to[0] - c.from[0], c.to[1] - c.from[1]];
      const r = [p[0]! - c.from[0], p[1]! - c.from[1]];
      // Doğruya dik uzaklık
      expect(Math.abs(d[0]! * r[1]! - d[1]! * r[0]!) / Math.hypot(d[0]!, d[1]!)).toBeLessThan(2e-3);
    }
  });

  it('eklem uzayı yolu çizgiden sapar (karşılaştırma)', () => {
    const tr: TrajectorySettings = { profile: 'quintic', duration: 2, blend: 0.3, a, b };
    const mid = tip(sampleTrajectory(tr, 1).q);
    const d = [c.to[0] - c.from[0], c.to[1] - c.from[1]];
    const r = [mid[0]! - c.from[0], mid[1]! - c.from[1]];
    expect(Math.abs(d[0]! * r[1]! - d[1]! * r[0]!) / Math.hypot(d[0]!, d[1]!)).toBeGreaterThan(
      0.05,
    );
  });

  it('samplePath: uçlarda A ve B, q̇ uçlarda 0, ortada sonlu farkla uyumlu', () => {
    const tr: TrajectorySettings = {
      profile: 'quintic',
      duration: 2,
      blend: 0.3,
      a,
      b,
      space: 'cartesian',
    };
    expect(samplePath(tr, 0, c.path).q).toEqual(a);
    samplePath(tr, 2, c.path).q.forEach((v, i) => expect(v).toBeCloseTo(c.path.at(-1)![i]!, 12));
    samplePath(tr, 0, c.path).dq.forEach((v) => expect(v).toBeCloseTo(0, 12));
    const h = 1e-3;
    const p = samplePath(tr, 1, c.path);
    const qp = samplePath(tr, 1 + h, c.path).q;
    const qm = samplePath(tr, 1 - h, c.path).q;
    p.dq.forEach((v, i) => expect(v).toBeCloseTo((qp[i]! - qm[i]!) / (2 * h), 2));
  });
});
