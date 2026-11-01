import { describe, expect, it } from 'vitest';
import { ellipsoidMesh } from './ellipsoid.ts';

describe('ellipsoidMesh', () => {
  const c = Math.SQRT1_2;
  const axes = [
    [c, c, 0],
    [-c, c, 0],
    [0, 0, 1],
  ] as const;

  it('yarı eksen uzunlukları, merkez ve birim normaller', () => {
    const m = ellipsoidMesh([1, 2, 3], axes, [2, 0.5, 1], 1e-3);
    let max = [0, 0, 0];
    for (let i = 0; i < m.positions.length; i += 3) {
      const p = [m.positions[i]! - 1, m.positions[i + 1]! - 2, m.positions[i + 2]! - 3];
      max = axes.map((u, a) =>
        Math.max(max[a]!, Math.abs(u[0] * p[0]! + u[1] * p[1]! + u[2] * p[2]!)),
      );
      expect(Math.hypot(m.normals[i]!, m.normals[i + 1]!, m.normals[i + 2]!)).toBeCloseTo(1, 5);
    }
    expect(max[0]).toBeCloseTo(2, 2);
    expect(max[1]).toBeCloseTo(0.5, 2);
    expect(max[2]).toBeCloseTo(1, 2);
  });

  it('sıfır yarıçap düz diske iner, NaN üretmez', () => {
    const m = ellipsoidMesh([0, 0, 0], axes, [1, 1, 0], 1e-3);
    expect(m.positions.every(Number.isFinite)).toBe(true);
    expect(m.normals.every(Number.isFinite)).toBe(true);
  });
});
