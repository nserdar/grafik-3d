import { describe, expect, it } from 'vitest';
import type { SurfaceJet } from './geodesic.ts';
import { curvatureIntegral, transportAroundCircle, wrapAngle } from './parallelTransport.ts';

const { PI, cos, sin } = Math;

const sphere: SurfaceJet = (u, v) => [
  [sin(u) * cos(v), sin(u) * sin(v), cos(u)],
  [cos(u) * cos(v), cos(u) * sin(v), -sin(u)],
  [-sin(u) * sin(v), sin(u) * cos(v), 0],
  [-sin(u) * cos(v), -sin(u) * sin(v), -cos(u)],
  [-cos(u) * sin(v), cos(u) * cos(v), 0],
  [-sin(u) * cos(v), -sin(u) * sin(v), 0],
];
const graph =
  (f: (x: number, y: number) => number[]): SurfaceJet =>
  (x, y) => {
    const [z, zx, zy, zxx, zxy, zyy] = f(x, y) as [number, number, number, number, number, number];
    return [
      [x, y, z],
      [1, 0, zx],
      [0, 1, zy],
      [0, 0, zxx],
      [0, 0, zxy],
      [0, 0, zyy],
    ];
  };

describe('paralel taşıma ve holonomi', () => {
  it('düzlemde vektör dönmez', () => {
    const plane = graph(() => [0, 0, 0, 0, 0, 0]);
    const t = transportAroundCircle(plane, [0.3, -0.2], 1.2, [1, 0.5])!;
    expect(t.holonomy).toBeCloseTo(0, 10);
    expect(t.vectors[100]![0]).toBeCloseTo(1, 10);
  });

  it('silindirde (K = 0, eğri ama açılabilir) holonomi 0', () => {
    const cyl: SurfaceJet = (u, v) => [
      [cos(u), sin(u), v],
      [-sin(u), cos(u), 0],
      [0, 0, 1],
      [-cos(u), -sin(u), 0],
      [0, 0, 0],
      [0, 0, 0],
    ];
    const t = transportAroundCircle(cyl, [0, 0], 0.8, [0, 1])!;
    expect(t.holonomy).toBeCloseTo(0, 8);
  });

  it.each([
    [1, 0.3],
    [PI / 2, 0.6],
    [2, 0.4],
  ])('kürede Gauss–Bonnet: Δφ = ∬K dA (merkez u = %d, ρ = %d)', (u0, rho) => {
    const t = transportAroundCircle(sphere, [u0, 0.5], rho, [1, 0])!;
    const area = curvatureIntegral(sphere, [u0, 0.5], rho);
    expect(t.drift).toBeLessThan(1e-8);
    expect(t.holonomy).toBeCloseTo(wrapAngle(area), 6);
    expect(area).toBeGreaterThan(0);
  });

  it('kürede enlem çemberi: Δφ = 2π(1 − cos θ)', () => {
    // Enlem çemberi (u, v) çemberi değil: kutupta merkezli küre yaması z = √(1 − x² − y²)
    const cap = graph((x, y) => {
      const w = Math.sqrt(1 - x * x - y * y);
      return [w, -x / w, -y / w, -(1 - y * y) / w ** 3, -(x * y) / w ** 3, -(1 - x * x) / w ** 3];
    });
    const rho = 0.6;
    const t = transportAroundCircle(cap, [0, 0], rho, [1, 0])!;
    const theta = Math.asin(rho);
    expect(t.holonomy).toBeCloseTo(2 * PI * (1 - cos(theta)), 5);
    expect(curvatureIntegral(cap, [0, 0], rho)).toBeCloseTo(2 * PI * (1 - cos(theta)), 6);
  });

  it('eyerde (K < 0) holonomi ve ∬K dA eşit ve negatif', () => {
    const saddle = graph((x, y) => [x * x - y * y, 2 * x, -2 * y, 2, 0, -2]);
    const t = transportAroundCircle(saddle, [0, 0], 0.7, [1, 0])!;
    const k = curvatureIntegral(saddle, [0, 0], 0.7);
    expect(k).toBeLessThan(0);
    expect(t.holonomy).toBeCloseTo(k, 6);
  });
});
