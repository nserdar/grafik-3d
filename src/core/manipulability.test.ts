import { describe, expect, it } from 'vitest';
import type { DhValues, JointType } from './dh.ts';
import { ellipsoidRadii, genericRank, manipulability } from './manipulability.ts';

const std = (theta: number, d: number, a: number, alpha: number): DhValues => ({
  theta,
  d,
  a,
  alpha,
  convention: 'std',
});
const planar = (...q: number[]) => {
  const lengths = [1, 0.8, 0.4];
  return q.map((v, i) => std(v, 0, lengths[i]!, 0));
};
const R = (n: number): JointType[] => Array.from({ length: n }, () => 'R');

describe('manipülabilite', () => {
  it('2R: w = a₁a₂|sin q₂| (Yoshikawa), rank 2 ve 3 × 3 det 0 değil', () => {
    for (const q2 of [0.4, 1.2, 2.5, -0.9]) {
      const m = manipulability(planar(0.7, q2), R(2));
      expect(m.rank).toBe(2);
      expect(m.w).toBeCloseTo(0.8 * Math.abs(Math.sin(q2)), 9);
      expect(m.condition).toBeCloseTo(m.sigma[0] / m.sigma[1], 9);
    }
  });

  it('gergin 2R tam tekil: kaybolan yön kol boyunca', () => {
    const m = manipulability(planar(0.5, 0), R(2));
    expect(m.state).toBe('singular');
    expect(m.condition).toBe(Infinity);
    expect(Math.abs(m.lost![0] * Math.cos(0.5) + m.lost![1] * Math.sin(0.5))).toBeCloseTo(1, 6);
  });

  it('tekilliğe yakın ve uzak ayrımı', () => {
    expect(manipulability(planar(0, 0.02), R(2)).state).toBe('near');
    const far = manipulability(planar(0, 1.5), R(2));
    expect(far.state).toBe('regular');
    expect(far.lost).toBeNull();
  });

  it('genel rank: 3R düzlemsel 2, üç boyutlu kol 3, tek eklem 1', () => {
    expect(genericRank(planar(0.1, 0.2, 0.3), R(3))).toBe(2);
    const arm = [std(0, 0.3, 0, Math.PI / 2), std(0, 0, 0.4, 0), std(0, 0, 0.3, 0)];
    expect(genericRank(arm, R(3))).toBe(3);
    expect(genericRank([std(0, 0, 1, 0)], R(1))).toBe(1);
    // Sıfır duruşta kol gergin olsa da genel rank 3: gerçek tekillik yakalanır
    expect(manipulability(arm, R(3)).state).toBe('singular');
  });

  it('hız ve kuvvet yarı eksenleri ters; yapısal olmayan yön 0, kuvvet sınırlı', () => {
    const m = manipulability(planar(0.3, 1), R(2));
    const v = ellipsoidRadii(m, 'velocity', 5);
    const f = ellipsoidRadii(m, 'force', 5);
    expect(v[0] * f[0]).toBeCloseTo(1, 12);
    expect(v[1] * f[1]).toBeCloseTo(1, 12);
    expect(v[2]).toBe(0);
    expect(f[2]).toBe(0);
    const s = manipulability(planar(0.3, 0), R(2));
    expect(ellipsoidRadii(s, 'force', 5)[1]).toBe(5);
  });
});
