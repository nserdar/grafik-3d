import { describe, expect, it } from 'vitest';
import { familyDirection, familyLines, forms, traceLine } from './curvatureLines.ts';
import type { SurfaceJet, Vec3 } from './geodesic.ts';

const { PI, cos, sin } = Math;

/** z = f(x, y) jeti: f ve türevleri [fx, fy, fxx, fxy, fyy]. */
const graph =
  (f: (x: number, y: number) => number[]): SurfaceJet =>
  (x, y) => {
    const [z, fx, fy, fxx, fxy, fyy] = f(x, y) as [number, number, number, number, number, number];
    return [
      [x, y, z],
      [1, 0, fx],
      [0, 1, fy],
      [0, 0, fxx],
      [0, 0, fxy],
      [0, 0, fyy],
    ];
  };

const R = 3;
const r = 1;
const torus: SurfaceJet = (u, v) => [
  [(R + r * cos(v)) * cos(u), (R + r * cos(v)) * sin(u), r * sin(v)],
  [-(R + r * cos(v)) * sin(u), (R + r * cos(v)) * cos(u), 0],
  [-r * sin(v) * cos(u), -r * sin(v) * sin(u), r * cos(v)],
  [-(R + r * cos(v)) * cos(u), -(R + r * cos(v)) * sin(u), 0],
  [r * sin(v) * sin(u), -r * sin(v) * cos(u), 0],
  [-r * cos(v) * cos(u), -r * cos(v) * sin(u), -r * sin(v)],
];
const sphere: SurfaceJet = (u, v) => [
  [sin(u) * cos(v), sin(u) * sin(v), cos(u)],
  [cos(u) * cos(v), cos(u) * sin(v), -sin(u)],
  [-sin(u) * sin(v), sin(u) * cos(v), 0],
  [-sin(u) * cos(v), -sin(u) * sin(v), -cos(u)],
  [-cos(u) * sin(v), cos(u) * cos(v), 0],
  [-sin(u) * cos(v), -sin(u) * sin(v), 0],
];

const along = (w: [number, number] | null, axis: 0 | 1) => {
  expect(w).not.toBeNull();
  const n = Math.hypot(...w!);
  expect(Math.abs(w![1 - axis]!) / n).toBeLessThan(1e-12);
};

describe('asal ve asimptotik yönler', () => {
  it('z = x² − y²: κ₁ x yönünde, κ₂ y yönünde (orijinde)', () => {
    const f = forms(graph((x, y) => [x * x - y * y, 2 * x, -2 * y, 2, 0, -2])(0, 0)!)!;
    along(familyDirection(f, 'k1'), 0);
    along(familyDirection(f, 'k2'), 1);
  });

  it('tor: asal yönler parametre çizgileri', () => {
    for (const [u, v] of [
      [0.3, 0.7],
      [2, 2.5],
      [4, 5],
    ] as const) {
      const f = forms(torus(u, v)!)!;
      const a = familyDirection(f, 'k1')!;
      const b = familyDirection(f, 'k2')!;
      // biri u, öbürü v yönünde
      const isU = (w: [number, number]) => Math.abs(w[1]) / Math.hypot(...w) < 1e-12;
      const isV = (w: [number, number]) => Math.abs(w[0]) / Math.hypot(...w) < 1e-12;
      expect((isU(a) && isV(b)) || (isV(a) && isU(b))).toBe(true);
    }
  });

  it('küre: her nokta göbek, asal yön tanımsız; asimptotik yok (K > 0)', () => {
    const f = forms(sphere(1, 2)!)!;
    expect(familyDirection(f, 'k1')).toBeNull();
    expect(familyDirection(f, 'a1')).toBeNull();
  });

  it('z = xy: asimptotik yönler eksenler', () => {
    const f = forms(graph((x, y) => [x * y, y, x, 0, 1, 0])(0.4, -0.2)!)!;
    const a = familyDirection(f, 'a1')!;
    const b = familyDirection(f, 'a2')!;
    // L = N = 0: yönler (1, 0) ve (0, 1)
    const axes = [a, b].map((w) => (Math.abs(w[1]) < 1e-12 ? 0 : Math.abs(w[0]) < 1e-12 ? 1 : -1));
    expect(axes.sort()).toEqual([0, 1]);
  });
});

describe('çizgi izleme', () => {
  const box = { inDomain: () => true, inBox: () => true };

  it('z = xy asimptotik çizgisi düz doğru (x ya da y sabit)', () => {
    const jet = graph((x, y) => [x * y, y, x, 0, 1, 0]);
    for (const fam of ['a1', 'a2'] as const) {
      const { uv } = traceLine(jet, 0.3, 0.2, fam, 1, { ...box, step: 0.05, maxSteps: 20 });
      expect(uv.length).toBe(21);
      const dx = Math.max(...uv.map((p) => Math.abs(p[0] - 0.3)));
      const dy = Math.max(...uv.map((p) => Math.abs(p[1] - 0.2)));
      expect(Math.min(dx, dy)).toBeLessThan(1e-9);
    }
  });

  it('tor eğrilik çizgileri: paraleller ve meridyenler, kapanınca durur', () => {
    const opts = {
      ...box,
      step: 0.05,
      maxSteps: 2000,
      periods: [2 * PI, 2 * PI] as [number, number],
      u: [0, 2 * PI] as const,
      v: [0, 2 * PI] as const,
      seeds: 4,
      cells: 16,
    };
    for (const fam of ['k1', 'k2'] as const) {
      const lines = familyLines(torus, fam, opts);
      expect(lines.length).toBeGreaterThan(1);
      for (const line of lines) {
        // Paralel: z sabit; meridyen: y/x sabit (u sabit)
        const zs = line.map((p: Vec3) => p[2]);
        const angles = line.map((p: Vec3) => Math.atan2(p[1], p[0]));
        const flatZ = Math.max(...zs) - Math.min(...zs) < 1e-6;
        const flatU = Math.max(...angles) - Math.min(...angles) < 1e-6;
        expect(flatZ || flatU).toBe(true);
        // Kapalı eğri bir turdan uzun sürmez
        expect(line.length).toBeLessThan((2 * PI * (R + r)) / 0.05 + 20);
      }
    }
  });
});
