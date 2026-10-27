import { describe, expect, it } from 'vitest';
import { biotSavart, numericJacobian, sampleWire } from './biotSavart.ts';

const { cos, sin, PI } = Math;
const at = (f: ReturnType<typeof biotSavart>, x: number, y: number, z: number) => {
  const out = new Float64Array(3);
  f(x, y, z, out);
  return [...out];
};

describe('Biot–Savart (μ₀/4π = 1)', () => {
  it('uzun düz tel (+z akım): B = 2I/d, yönü sağ el kuralı (+y, x > 0 için)', () => {
    const f = biotSavart([sampleWire((t) => [0, 0, t], [-1e4, 1e4], 3, 2)]);
    const [bx, by, bz] = at(f, 2, 0, 0);
    expect(bx).toBeCloseTo(0, 10);
    expect(by).toBeCloseTo((2 * 3) / 2, 6);
    expect(bz).toBeCloseTo(0, 10);
  });

  it('halka merkezinde B = 2πI/R, eksen üzerinde 2πIR²/(R² + z²)^{3/2}', () => {
    const R = 2;
    const f = biotSavart([sampleWire((t) => [R * cos(t), R * sin(t), 0], [0, 2 * PI], 1, 2000)]);
    expect(at(f, 0, 0, 0)[2]).toBeCloseTo((2 * PI) / R, 4);
    const z = 1.5;
    expect(at(f, 0, 0, z)[2]).toBeCloseTo((2 * PI * R * R) / (R * R + z * z) ** 1.5, 4);
  });

  it('tel uzantısında ve üzerinde tekillik yok (0)', () => {
    const f = biotSavart([sampleWire((t) => [t, 0, 0], [0, 1], 1, 1)]);
    expect(at(f, 2, 0, 0)).toEqual([0, 0, 0]);
    expect(at(f, 0.5, 0, 0)).toEqual([0, 0, 0]);
  });

  it('dışarıda div B ≈ 0, curl B ≈ 0 (sayısal Jacobian)', () => {
    const f = biotSavart([sampleWire((t) => [cos(t), sin(t), 0], [0, 2 * PI], 1, 400)]);
    const J = numericJacobian(f, 1e-4)(0.3, 0.5, 0.8);
    expect(J[0]![0]! + J[1]![1]! + J[2]![2]!).toBeCloseTo(0, 5);
    expect(J[2]![1]! - J[1]![2]!).toBeCloseTo(0, 5);
  });
});
