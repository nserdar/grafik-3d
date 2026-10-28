import { describe, expect, it } from 'vitest';
import { explicitCurvature, implicitCurvature, parametricCurvature } from './curvature.ts';

describe('eğrilikler', () => {
  it('açık: paraboloid z = (x² + y²)/2 tepesinde K = 1, H = 1; eyer K = −1, H = 0', () => {
    expect(explicitCurvature(0, 0, 1, 0, 1)).toMatchObject({ K: 1, H: 1, k1: 1, k2: 1 });
    const s = explicitCurvature(0, 0, 1, 0, -1);
    expect(s.K).toBe(-1);
    expect(s.H).toBe(0);
    expect(s.k1).toBe(1);
    expect(s.k2).toBe(-1);
  });

  it('açık: z = √(r² − x² − y²) küre kapağı her yerde K = 1/r², H = −1/r (yukarı normal dışa)', () => {
    const r = 2;
    for (const [x, y] of [
      [0, 0],
      [0.7, -0.4],
      [1.2, 0.9],
    ] as const) {
      const z = Math.sqrt(r * r - x * x - y * y);
      const fx = -x / z;
      const fy = -y / z;
      const fxx = -(r * r - y * y) / z ** 3;
      const fyy = -(r * r - x * x) / z ** 3;
      const fxy = (-x * y) / z ** 3;
      const c = explicitCurvature(fx, fy, fxx, fxy, fyy);
      expect(c.K).toBeCloseTo(1 / (r * r), 10);
      expect(c.H).toBeCloseTo(-1 / r, 10);
    }
  });

  it('örtük (Goldman): küre x² + y² + z² − r² → K = 1/r², H = −1/r', () => {
    const r = 3;
    const p = [1, 2, 2] as const; // |p| = 3
    const c = implicitCurvature([2 * p[0], 2 * p[1], 2 * p[2]], [2, 0, 0, 2, 0, 2]);
    expect(c.K).toBeCloseTo(1 / 9, 12);
    expect(c.H).toBeCloseTo(-1 / r, 12);
    expect(c.k1).toBeCloseTo(-1 / r, 6);
    expect(c.k2).toBeCloseTo(-1 / r, 6);
  });

  it('örtük ve açık aynı yüzeyde aynı K: z = xy ⇔ F = xy − z', () => {
    const [x, y] = [0.6, -1.1];
    const e = explicitCurvature(y, x, 0, 1, 0);
    const i = implicitCurvature([y, x, -1], [0, 1, 0, 0, 0, 0]);
    expect(i.K).toBeCloseTo(e.K, 12);
    // Normaller zıt (∇F aşağı bakar): H işaret değiştirir
    expect(i.H).toBeCloseTo(-e.H, 12);
  });

  it('parametrik tor: dış ekvatorda K = 1/(r(R + r)), iç ekvatorda K = −1/(r(R − r))', () => {
    const [R, r] = [3, 1];
    // r(u, v) = ((R + r cos v) cos u, (R + r cos v) sin u, r sin v)
    const at = (u: number, v: number) => {
      const [cu, su, cv, sv] = [Math.cos(u), Math.sin(u), Math.cos(v), Math.sin(v)];
      const a = R + r * cv;
      return parametricCurvature(
        [-a * su, a * cu, 0],
        [-r * sv * cu, -r * sv * su, r * cv],
        [-a * cu, -a * su, 0],
        [r * sv * su, -r * sv * cu, 0],
        [-r * cv * cu, -r * cv * su, -r * sv],
      );
    };
    expect(at(0.3, 0).K).toBeCloseTo(1 / (r * (R + r)), 12);
    expect(at(0.3, Math.PI).K).toBeCloseTo(-1 / (r * (R - r)), 12);
  });
});
