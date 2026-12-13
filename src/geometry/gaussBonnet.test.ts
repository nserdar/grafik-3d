import { describe, expect, it } from 'vitest';
import type { SurfaceJet } from '../core/probe.ts';
import { patchGaussBonnet } from './gaussBonnet.ts';

const total = (c: { interior: number; geodesic: number; corners: number }) =>
  c.interior + c.geodesic + c.corners;

/** z = f(x, y) grafiği: f ve türevleri [f, fx, fy, fxx, fxy, fyy]. */
const graph =
  (f: (x: number, y: number) => number[]): SurfaceJet =>
  (x, y, out) => {
    out.set([x, 1, 0, 0, 0, 0], 0);
    out.set([y, 0, 1, 0, 0, 0], 6);
    out.set(f(x, y), 12);
  };

const sphere =
  (R: number): SurfaceJet =>
  (u, v, out) => {
    const [cu, su, cv, sv] = [Math.cos(u), Math.sin(u), Math.cos(v), Math.sin(v)];
    out.set([R * sv * cu, -R * sv * su, R * cv * cu, -R * sv * cu, -R * cv * su, -R * sv * cu], 0);
    out.set([R * sv * su, R * sv * cu, R * cv * su, -R * sv * su, R * cv * cu, -R * sv * su], 6);
    out.set([R * cv, 0, -R * sv, 0, 0, -R * cv], 12);
  };

describe('parametre dikdörtgeninde Gauss–Bonnet', () => {
  it('düzlem: K = 0, k_g = 0, dört dik köşe → 2π', () => {
    const c = patchGaussBonnet(
      graph(() => [0, 0, 0, 0, 0, 0]),
      [-1, 2],
      [0, 1],
    )!;
    expect(c.interior).toBeCloseTo(0, 12);
    expect(c.geodesic).toBeCloseTo(0, 12);
    expect(c.corners).toBeCloseTo(2 * Math.PI, 12);
  });

  it('eyer z = xy: ∫∫K dA < 0, kenarlar ve köşeler dengeler', () => {
    const c = patchGaussBonnet(
      graph((x, y) => [x * y, y, x, 0, 1, 0]),
      [-1, 1],
      [-1, 1],
    )!;
    expect(c.interior).toBeLessThan(-0.5);
    expect(total(c)).toBeCloseTo(2 * Math.PI, 9);
  });

  it('küre kuşağı v ∈ [0,3; 1,2]: ∫∫K dA = 2π(cos 0,3 − cos 1,2); toplam 2π', () => {
    const c = patchGaussBonnet(sphere(2), [0, 2 * Math.PI], [0.3, 1.2])!;
    expect(c.interior).toBeCloseTo(2 * Math.PI * (Math.cos(0.3) - Math.cos(1.2)), 9);
    expect(total(c)).toBeCloseTo(2 * Math.PI, 9);
  });

  it('küre kapağı (kutup dahil): sınırda tekil nokta → null', () => {
    expect(patchGaussBonnet(sphere(1), [0, 2 * Math.PI], [0, 1])).toBeNull();
  });

  it('tor (kapalı, dikişler): iç 0, toplam yine 2π', () => {
    const torus: SurfaceJet = (u, v, out) => {
      const [cu, su, cv, sv] = [Math.cos(u), Math.sin(u), Math.cos(v), Math.sin(v)];
      const w = 3 + cv;
      out.set([w * cu, -w * su, -sv * cu, -w * cu, sv * su, -cv * cu], 0);
      out.set([w * su, w * cu, -sv * su, -w * su, -sv * cu, -cv * su], 6);
      out.set([sv, 0, cv, 0, 0, -sv], 12);
    };
    const c = patchGaussBonnet(torus, [0, 2 * Math.PI], [0, 2 * Math.PI])!;
    expect(c.interior).toBeCloseTo(0, 9);
    expect(total(c)).toBeCloseTo(2 * Math.PI, 9);
  });
});
