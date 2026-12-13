import { describe, expect, it } from 'vitest';
import { DEFAULT_BOUNDS } from '../core/bounds.ts';
import type { CurvatureMode } from '../core/curvature.ts';
import { DEFAULT_SHADING } from '../core/shading.ts';
import { curvatureValues } from '../geometry/curvatureMap.ts';
import { runJob } from '../geometry/jobs.ts';
import { jobFor, resolveObjects, type Quality } from './analyze.ts';
import { newObject, type PlotObject } from './objects.ts';

const row = (latex: string, mode: CurvatureMode): PlotObject => ({
  ...newObject(latex),
  shading: { ...DEFAULT_SHADING, colorMode: mode },
});

const build = (obj: PlotObject) => {
  const job = jobFor(obj, DEFAULT_BOUNDS, resolveObjects([obj]), 'draft')!;
  if (!('curvature' in job) || !job.curvature) throw new Error('eğrilik yok');
  const mesh = runJob(job);
  return { mesh, values: curvatureValues(mesh, job.curvature, job.params) };
};

describe('eğriliğe göre boyama (uçtan uca)', () => {
  it('örtük küre r = 3: her düğümde K = 1/9; renkler ve simetrik ölçek', () => {
    const { mesh, values } = build(row('x^2+y^2+z^2=9', 'K'));
    for (const v of values) expect(v).toBeCloseTo(1 / 9, 6);
    expect(mesh.colors!.length).toBe(mesh.positions.length);
    expect(mesh.curvatureRange![1]).toBeCloseTo(1 / 9, 6);
    expect(mesh.curvatureRange![0]).toBeCloseTo(-1 / 9, 6);
  });

  it('açık eyer z = xy: K < 0 her yerde, H tepede 0', () => {
    const { values } = build(row('z=xy', 'K'));
    expect(Math.max(...values)).toBeLessThan(0);
    const { mesh, values: h } = build(row('z=xy', 'H'));
    let at0 = Infinity;
    for (let k = 0; k < h.length; k++) {
      const r = Math.hypot(mesh.positions[3 * k]!, mesh.positions[3 * k + 1]!);
      if (r < 0.3) at0 = Math.min(at0, Math.abs(h[k]!));
    }
    expect(at0).toBeLessThan(0.05);
  });

  it('parametrik tor: dışta K > 0, içte K < 0 (u, v düğüm parametrelerinden)', () => {
    const obj = {
      ...row(
        '\\left(\\left(3+\\cos v\\right)\\cos u,\\left(3+\\cos v\\right)\\sin u,\\sin v\\right)',
        'K',
      ),
      vRange: ['0', '2\\pi'] as [string, string],
    };
    const { values } = build(obj);
    expect(Math.max(...values)).toBeCloseTo(1 / 4, 2);
    expect(Math.min(...values)).toBeCloseTo(-1 / 2, 2);
  });

  it('düz renkte eğrilik işi eklenmez', () => {
    const obj = newObject('z=xy');
    const job = jobFor(obj, DEFAULT_BOUNDS, resolveObjects([obj]), 'draft')!;
    expect('curvature' in job && job.curvature).toBeFalsy();
  });
});

describe('sayısal öz-denetimler (Gauss–Bonnet, minimal yüzey)', () => {
  const stats = (obj: PlotObject, quality: Quality = 'full') => {
    const job = jobFor(obj, DEFAULT_BOUNDS, resolveObjects([obj]), quality)!;
    return runJob(job).curvatureStats!;
  };
  const surface = (latex: string, v: [string, string]) => ({
    ...row(latex, 'K'),
    vRange: v,
  });

  it('parametrik küre: ∫∫K dA = 4π, kapalı, χ = 2', () => {
    const s = stats(
      surface('\\left(2\\sin v\\cos u,2\\sin v\\sin u,2\\cos v\\right)', ['0', '\\pi']),
    );
    expect(s.chi).toBe(2);
    expect(s.totalK / (4 * Math.PI)).toBeCloseTo(1, 2);
    expect(s.area / (16 * Math.PI)).toBeCloseTo(1, 2);
    expect(s.maxH).toBeCloseTo(0.5, 6);
  });

  it('parametrik tor: ∫∫K dA = 0, χ = 0', () => {
    const s = stats(
      surface(
        '\\left(\\left(3+\\cos v\\right)\\cos u,\\left(3+\\cos v\\right)\\sin u,\\sin v\\right)',
        ['0', '2\\pi'],
      ),
    );
    expect(s.chi).toBe(0);
    expect(Math.abs(s.totalK)).toBeLessThan(1e-6);
    expect(s.area / (12 * Math.PI ** 2)).toBeCloseTo(1, 3);
  });

  it('örtük küre: ∫∫K dA ≈ 4π, χ = 2', () => {
    const s = stats(row('x^2+y^2+z^2=9', 'K'));
    expect(s.chi).toBe(2);
    expect(s.totalK / (4 * Math.PI)).toBeCloseTo(1, 1);
  });

  it('katenoid minimal: max |H| ≈ 0; açık (χ yok), ∫∫K dA < 0', () => {
    const s = stats(surface('\\left(\\cosh v\\cos u,\\cosh v\\sin u,v\\right)', ['-1', '1']));
    expect(s.maxH).toBeLessThan(1e-9);
    expect(s.chi).toBeNull();
    // Kapalı biçim: −4π tanh(1)
    expect(s.totalK / (-4 * Math.PI * Math.tanh(1))).toBeCloseTo(1, 3);
  });

  it('açık eyer z = xy: alan √(1 + x² + y²) ile, sınırlı', () => {
    const s = stats(row('z=xy', 'K'), 'draft');
    expect(s.chi).toBeNull();
    expect(s.totalK).toBeLessThan(0);
    expect(s.area).toBeGreaterThan(100);
  });
});

describe('sınırlı Gauss–Bonnet (açık yüzey)', () => {
  const total = (b: { interior: number; geodesic: number; corners: number }) =>
    b.interior + b.geodesic + b.corners;

  it('z = xy: tanım kutusunda toplam 2π; ∫∫K dA çizilen parçadan bağımsız', () => {
    const { mesh } = build(row('z=\\frac{xy}{5}', 'K'));
    const b = mesh.curvatureStats!.boundary!;
    expect(mesh.curvatureStats!.chi).toBeNull();
    expect(b.interior).toBeLessThan(0);
    expect(total(b)).toBeCloseTo(2 * Math.PI, 8);
  });

  it('parametrik katenoid: iç = −4π tanh 1 (v ∈ [−1, 1]); toplam 2π', () => {
    const obj = {
      ...row('\\left(\\cosh v\\cos u,\\cosh v\\sin u,v\\right)', 'K' as const),
      uRange: ['0', '2\\pi'] as [string, string],
      vRange: ['-1', '1'] as [string, string],
    };
    const { mesh } = build(obj);
    const b = mesh.curvatureStats!.boundary!;
    expect(b.interior).toBeCloseTo(-4 * Math.PI * Math.tanh(1), 8);
    expect(total(b)).toBeCloseTo(2 * Math.PI, 8);
  });

  it('kapalı yüzeyde (χ var) sınır terimi eklenmez', () => {
    const { mesh } = build(row('x^2+y^2+z^2=9', 'K'));
    expect(mesh.curvatureStats!.boundary).toBeUndefined();
  });
});
