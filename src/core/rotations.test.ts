import { describe, expect, it } from 'vitest';
import { maxDifference } from './dh.ts';
import { multiply, rotation, translation } from './frames.ts';
import {
  axisAngle,
  eulerZYX,
  eulerZYZ,
  fromAxisAngle,
  fromQuaternion,
  fromZYX,
  fromZYZ,
  quaternion,
} from './rotations.ts';

const p = [0.3, -1.2, 2] as const;
const samples = [
  fromZYX(0.4, -0.9, 2.1, p),
  fromZYX(-2.8, 1.2, -0.3, p),
  multiply(translation(...p), rotation('x', Math.PI)),
  multiply(translation(...p), multiply(rotation('y', 3.0), rotation('z', -1))),
];

describe('dönme gösterimleri', () => {
  it.each(samples.map((m, i) => [i, m] as const))('%i: dört gösterim gidiş-dönüş', (_, m) => {
    const pos = [m[3]!, m[7]!, m[11]!] as const;
    const zyx = eulerZYX(m).angles;
    expect(maxDifference(fromZYX(...zyx, pos), m)).toBeLessThan(1e-12);
    const zyz = eulerZYZ(m).angles;
    expect(maxDifference(fromZYZ(...zyz, pos), m)).toBeLessThan(1e-12);
    const { axis, angle } = axisAngle(m);
    expect(Math.hypot(...axis)).toBeCloseTo(1, 12);
    expect(angle).toBeGreaterThanOrEqual(0);
    expect(angle).toBeLessThanOrEqual(Math.PI + 1e-12);
    expect(maxDifference(fromAxisAngle(axis, angle, pos), m)).toBeLessThan(1e-12);
    const q = quaternion(m);
    expect(q[0]).toBeGreaterThanOrEqual(0);
    expect(maxDifference(fromQuaternion([...q], pos), m)).toBeLessThan(1e-12);
  });

  it('ZYX okunan açılar yazılanlarla aynı (kilit dışında)', () => {
    const e = eulerZYX(fromZYX(0.4, -0.9, 2.1));
    expect(e.locked).toBe(false);
    expect(e.near).toBe(false);
    expect(eulerZYX(fromZYX(0.4, Math.PI / 2 - 0.01, 2.1))).toMatchObject({
      locked: false,
      near: true,
    });
    e.angles.forEach((a, i) => expect(a).toBeCloseTo([0.4, -0.9, 2.1][i]!, 12));
  });

  it('gimbal kilidi: ZYX θ = π/2 iken yalnızca ψ − φ belirlenir', () => {
    const a = fromZYX(0.7, Math.PI / 2, 0.2);
    const b = fromZYX(0.9, Math.PI / 2, 0.4); // aynı ψ − φ
    expect(maxDifference(a, b)).toBeLessThan(1e-12);
    const e = eulerZYX(a);
    expect(e.locked).toBe(true);
    expect(e.angles[2]).toBe(0);
    expect(e.angles[0]).toBeCloseTo(0.5, 12);
    expect(maxDifference(fromZYX(...e.angles), a)).toBeLessThan(1e-12);
  });

  it('gimbal kilidi: ZYZ θ = 0 ve π', () => {
    for (const theta of [0, Math.PI]) {
      const m = fromZYZ(0.6, theta, -0.2);
      const e = eulerZYZ(m);
      expect(e.locked).toBe(true);
      expect(maxDifference(fromZYZ(...e.angles), m)).toBeLessThan(1e-12);
    }
  });

  it('eksen-açı: x çevresinde 90°, sıfır eksen birim', () => {
    const { axis, angle } = axisAngle(rotation('x', Math.PI / 2));
    expect(axis[0]).toBeCloseTo(1, 12);
    expect(angle).toBeCloseTo(Math.PI / 2, 12);
    expect(maxDifference(fromAxisAngle([0, 0, 0], 1), translation(0, 0, 0))).toBe(0);
  });
});
