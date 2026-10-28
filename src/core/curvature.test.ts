import { describe, expect, it } from 'vitest';
import {
  dupinCurve,
  explicitCurvature,
  explicitShape,
  implicitCurvature,
  implicitShape,
  normalCurvature,
  parametricCurvature,
} from './curvature.ts';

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

describe('nokta şekli', () => {
  it('açık eyer z = (x² − y²)/2 tepesinde: κ₁ = 1 (x yönü), κ₂ = −1 (y yönü)', () => {
    const s = explicitShape(0, 0, 1, 0, -1);
    expect(s).toMatchObject({ E: 1, F: 0, G: 1, L: 1, M: 0, N: -1, K: -1, H: 0, umbilic: false });
    expect(Math.abs(s.dir1[0])).toBeCloseTo(1, 12);
    expect(Math.abs(s.dir2[1])).toBeCloseTo(1, 12);
  });

  it('döndürülmüş eyer z = xy: asal yönler köşegen (45°), birbirine dik', () => {
    const s = explicitShape(0, 0, 0, 1, 0);
    expect(s.k1).toBeCloseTo(1, 12);
    expect(Math.abs(s.dir1[0])).toBeCloseTo(Math.SQRT1_2, 12);
    expect(Math.abs(s.dir1[1])).toBeCloseTo(Math.SQRT1_2, 12);
    expect(s.dir1[0] * s.dir2[0] + s.dir1[1] * s.dir2[1] + s.dir1[2] * s.dir2[2]).toBeCloseTo(
      0,
      12,
    );
  });

  it('eğik noktada asal yön ikinci temel formun özvektörü: II(d, d) = κ', () => {
    // z = x²/2 + 2y² + xy/3 + x/2 (eğim var: E, F, G birim değil)
    const [fx, fy, fxx, fxy, fyy] = [0.5, 0, 1, 1 / 3, 4];
    const s = explicitShape(fx, fy, fxx, fxy, fyy);
    // d = a r_x + b r_y; ortak tabanda (a, b) için II/I oranı κ olmalı
    // r_x, r_y'nin x, y bileşenleri birim: d'nin x, y'si (a, b)'ye orantılı
    const ab = (d: readonly number[]): [number, number] => [d[0]!, d[1]!];
    for (const [d, k] of [
      [s.dir1, s.k1],
      [s.dir2, s.k2],
    ] as const) {
      const [a, b] = ab(d);
      const I = s.E * a * a + 2 * s.F * a * b + s.G * b * b;
      const II = s.L * a * a + 2 * s.M * a * b + s.N * b * b;
      expect(II / I).toBeCloseTo(k, 10);
    }
  });

  it('küre: umbilik (örtük ve açık)', () => {
    expect(implicitShape([2, 4, 4], [2, 0, 0, 2, 0, 2]).umbilic).toBe(true);
    expect(explicitShape(0, 0, -0.5, 0, -0.5).umbilic).toBe(true);
    expect(explicitShape(0, 0, 1, 0, 1.01).umbilic).toBe(false);
  });

  it('örtük ⇔ açık asal eğrilikler: F = xy − z (normal zıt: işaretler ters)', () => {
    const [x, y] = [0.6, -1.1];
    const e = explicitShape(y, x, 0, 1, 0);
    const i = implicitShape([y, x, -1], [0, 1, 0, 0, 0, 0]);
    expect(i.k1).toBeCloseTo(-e.k2, 10);
    expect(i.k2).toBeCloseTo(-e.k1, 10);
  });

  it('Euler: κ(0) = κ₁, κ(π/2) = κ₂, ortalama H', () => {
    const s = { k1: 3, k2: -1 };
    expect(normalCurvature(s, 0)).toBe(3);
    expect(normalCurvature(s, Math.PI / 2)).toBeCloseTo(-1, 12);
    expect(normalCurvature(s, Math.PI / 4)).toBeCloseTo(1, 12);
  });

  it('Dupin: elipste hepsi tanımlı ve aynı işaret; hiperbolde asimptotlar kesilir', () => {
    const ellipse = dupinCurve({ k1: 4, k2: 1 }, 72);
    expect(ellipse.every((p) => p.sign === 1 && p.radius > 0 && p.radius <= 1)).toBe(true);
    expect(Math.min(...ellipse.map((p) => p.radius))).toBeCloseTo(0.5, 6);
    const hyper = dupinCurve({ k1: 1, k2: -1 }, 72);
    expect(hyper.some((p) => Number.isNaN(p.radius))).toBe(true);
    expect(new Set(hyper.filter((p) => !Number.isNaN(p.radius)).map((p) => p.sign))).toEqual(
      new Set([1, -1]),
    );
  });
});
