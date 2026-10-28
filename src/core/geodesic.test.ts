import { describe, expect, it } from 'vitest';
import {
  geodesicCircles,
  shootGeodesic,
  tangentAngleDirection,
  type SurfaceJet,
  type Vec3,
} from './geodesic.ts';

const everywhere = { inDomain: () => true, inBox: () => true };

/** Birim küre r = (sin v cos u, sin v sin u, cos v). */
const sphere: SurfaceJet = (u, v) => {
  const [cu, su, cv, sv] = [Math.cos(u), Math.sin(u), Math.cos(v), Math.sin(v)];
  return [
    [sv * cu, sv * su, cv],
    [-sv * su, sv * cu, 0],
    [cv * cu, cv * su, -sv],
    [-sv * cu, -sv * su, 0],
    [-cv * su, cv * cu, 0],
    [-sv * cu, -sv * su, -cv],
  ];
};

/** Paraboloit (dönel): r = (v cos u, v sin u, v²/2). */
const paraboloid: SurfaceJet = (u, v) => {
  const [cu, su] = [Math.cos(u), Math.sin(u)];
  return [
    [v * cu, v * su, (v * v) / 2],
    [-v * su, v * cu, 0],
    [cu, su, v],
    [-v * cu, -v * su, 0],
    [-su, cu, 0],
    [0, 0, 1],
  ];
};

/** Düzlem z = 0.3x − y (açık yüzey: u = x, v = y). */
const plane: SurfaceJet = (u, v) => [
  [u, v, 0.3 * u - v],
  [1, 0, 0.3],
  [0, 1, -1],
  [0, 0, 0],
  [0, 0, 0],
  [0, 0, 0],
];

const dist = (a: Vec3, b: Vec3) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

describe('jeodezikler', () => {
  it('küre: ekvatordan eğik atış büyük çemberde kalır; π yayında antipota varır', () => {
    const g = shootGeodesic(sphere, 0.3, Math.PI / 2, 1, -0.7, { ...everywhere, length: Math.PI })!;
    expect(g.stop).toBe('length');
    expect(g.arc).toBeCloseTo(Math.PI, 9);
    const p0 = g.points[0]!;
    const end = g.points.at(-1)!;
    end.forEach((x, i) => expect(x).toBeCloseTo(-p0[i]!, 6));
    // Büyük çember: noktalar orijinden geçen tek bir düzlemde
    const [a, b] = [g.points[1]!, g.points[Math.floor(g.points.length / 2)]!];
    const n: Vec3 = [
      a[1] * b[2] - a[2] * b[1],
      a[2] * b[0] - a[0] * b[2],
      a[0] * b[1] - a[1] * b[0],
    ];
    for (const p of g.points)
      expect(Math.abs(n[0] * p[0] + n[1] * p[1] + n[2] * p[2])).toBeLessThan(1e-6);
    expect(g.drift).toBeLessThan(1e-7);
  });

  it('düzlem: jeodezik doğru parçası, yay uzunluğu = uç uzaklığı', () => {
    const g = shootGeodesic(plane, -1, 0.5, 0.6, 0.8, { ...everywhere, length: 2 })!;
    expect(dist(g.points[0]!, g.points.at(-1)!)).toBeCloseTo(2, 9);
  });

  it('dönel paraboloit: Clairaut L_z sabit, başlangıçla son aynı', () => {
    const g = shootGeodesic(paraboloid, 0.2, 1.2, 1, 0.4, { ...everywhere, length: 6 })!;
    expect(g.clairaut[0]).not.toBe(0);
    expect(g.clairaut[1]).toBeCloseTo(g.clairaut[0], 6);
    expect(g.drift).toBeLessThan(1e-6);
  });

  it('bölge dışına çıkınca durur', () => {
    const g = shootGeodesic(plane, 0, 0, 1, 0, {
      inDomain: (u) => u < 0.5,
      inBox: () => true,
      length: 3,
    })!;
    expect(g.stop).toBe('domain');
    expect(g.arc).toBeLessThan(0.6);
  });

  it('küre: R yarıçaplı jeodezik çember noktaları başlangıca 2 sin(R/2) kiriş uzaklığında', () => {
    const [u0, v0] = [0.4, 1.1];
    const p0 = sphere(u0, v0)![0]!;
    const { circles, spokes } = geodesicCircles(sphere, u0, v0, [0.5, 1], 12, everywhere);
    expect(spokes).toHaveLength(12);
    for (const [k, R] of [
      [0, 0.5],
      [1, 1],
    ] as const) {
      for (const q of circles[k]!) expect(dist(q!, p0)).toBeCloseTo(2 * Math.sin(R / 2), 3);
    }
  });

  it('metrik açı: φ ve φ + π/2 yönleri teğet düzlemde dik', () => {
    const [u, v] = [0.2, 0.9];
    const j = paraboloid(u, v)!;
    const w = (phi: number) => {
      const [a, b] = tangentAngleDirection(paraboloid, u, v, phi)!;
      return [0, 1, 2].map((i) => a * j[1]![i]! + b * j[2]![i]!);
    };
    const [x, y] = [w(0.3), w(0.3 + Math.PI / 2)];
    expect(x[0]! * y[0]! + x[1]! * y[1]! + x[2]! * y[2]!).toBeCloseTo(0, 12);
    expect(Math.hypot(...x)).toBeCloseTo(1, 12);
  });
});
