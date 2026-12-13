import { describe, expect, it } from 'vitest';
import { connectGeodesic, type SurfaceJet } from './geodesic.ts';

const { PI, cos, sin, acos } = Math;

const sphere: SurfaceJet = (u, v) => [
  [sin(u) * cos(v), sin(u) * sin(v), cos(u)],
  [cos(u) * cos(v), cos(u) * sin(v), -sin(u)],
  [-sin(u) * sin(v), sin(u) * cos(v), 0],
  [-sin(u) * cos(v), -sin(u) * sin(v), -cos(u)],
  [-cos(u) * sin(v), cos(u) * cos(v), 0],
  [-sin(u) * cos(v), -sin(u) * sin(v), 0],
];
const sphereOpts = {
  inDomain: (u: number) => u > 0 && u < PI,
  inBox: () => true,
  periods: [0, 2 * PI] as [number, number],
};
const at = (u: number, v: number) => [sin(u) * cos(v), sin(u) * sin(v), cos(u)];
const great = (a: [number, number], b: [number, number]) => {
  const p = at(...a);
  const q = at(...b);
  return acos(p[0]! * q[0]! + p[1]! * q[1]! + p[2]! * q[2]!);
};

describe('iki nokta arası jeodezik (atış + Newton)', () => {
  it.each([
    [
      [PI / 2, 0],
      [PI / 2, 1],
    ],
    [
      [1, 0],
      [1.5, 2],
    ],
    [
      [0.6, 0.3],
      [2.2, 5.5],
    ],
  ] as [number, number][][])('küre: büyük çember yayı %j → %j', (a, b) => {
    const c = connectGeodesic(sphere, a as [number, number], b as [number, number], sphereOpts)!;
    expect(c).not.toBeNull();
    expect(c.geodesic.arc).toBeCloseTo(great(a as [number, number], b as [number, number]), 6);
    const end = c.geodesic.points[c.geodesic.points.length - 1]!;
    const q = at(...(b as [number, number]));
    expect(Math.hypot(end[0] - q[0]!, end[1] - q[1]!, end[2] - q[2]!)).toBeLessThan(1e-6);
  });

  it('düzlem: doğru parçası', () => {
    const plane: SurfaceJet = (x, y) => [
      [x, y, 0],
      [1, 0, 0],
      [0, 1, 0],
      [0, 0, 0],
      [0, 0, 0],
      [0, 0, 0],
    ];
    const c = connectGeodesic(plane, [-1, 0.5], [2, -1], {
      inDomain: () => true,
      inBox: () => true,
    })!;
    expect(c.geodesic.arc).toBeCloseTo(Math.hypot(3, 1.5), 8);
  });

  it('eyer z = x² − y²: uç B, uzunluk kirişten büyük', () => {
    const saddle: SurfaceJet = (x, y) => [
      [x, y, x * x - y * y],
      [1, 0, 2 * x],
      [0, 1, -2 * y],
      [0, 0, 2],
      [0, 0, 0],
      [0, 0, -2],
    ];
    const c = connectGeodesic(saddle, [-1, -0.5], [1, 0.8], {
      inDomain: (x, y) => Math.abs(x) <= 2 && Math.abs(y) <= 2,
      inBox: () => true,
    })!;
    expect(c).not.toBeNull();
    const [eu, ev] = c.geodesic.uv[c.geodesic.uv.length - 1]!;
    expect(Math.hypot(eu - 1, ev - 0.8)).toBeLessThan(1e-6);
    const chord = Math.hypot(2, 1.3, 0.36 - 0.75);
    expect(c.geodesic.arc).toBeGreaterThan(chord);
  });

  it('tor: ızgara tahmini düz (u, v) tahmininden daha kısa jeodezik bulur', () => {
    const R = 3;
    const torus: SurfaceJet = (u, v) => [
      [(R + cos(v)) * cos(u), (R + cos(v)) * sin(u), sin(v)],
      [-(R + cos(v)) * sin(u), (R + cos(v)) * cos(u), 0],
      [-sin(v) * cos(u), -sin(v) * sin(u), cos(v)],
      [-(R + cos(v)) * cos(u), -(R + cos(v)) * sin(u), 0],
      [sin(v) * sin(u), -sin(v) * cos(u), 0],
      [-cos(v) * cos(u), -cos(v) * sin(u), -sin(v)],
    ];
    const o = {
      inDomain: () => true,
      inBox: () => true,
      periods: [2 * PI, 2 * PI] as [number, number],
    };
    const plain = connectGeodesic(torus, [0, 0], [2.5, 2], o)!;
    const grid = connectGeodesic(torus, [0, 0], [2.5, 2], {
      ...o,
      grid: { u: [0, 2 * PI], v: [0, 2 * PI] },
    })!;
    expect(grid.residual).toBeLessThan(1e-6);
    expect(grid.geodesic.arc).toBeLessThan(plain.geodesic.arc - 1);
    // Yüzeyde iki nokta arası yol 3B kirişten kısa olamaz
    const p = grid.geodesic.points;
    const a = p[0]!;
    const b = p[p.length - 1]!;
    expect(grid.geodesic.arc).toBeGreaterThan(Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]));
  });
});
