import { describe, expect, it } from 'vitest';
import { DEFAULT_BOUNDS } from '../core/bounds.ts';
import type { CurvatureMode } from '../core/curvature.ts';
import { DEFAULT_SHADING } from '../core/shading.ts';
import { curvatureValues } from '../geometry/curvatureMap.ts';
import { runJob } from '../geometry/jobs.ts';
import { jobFor, resolveObjects } from './analyze.ts';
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
