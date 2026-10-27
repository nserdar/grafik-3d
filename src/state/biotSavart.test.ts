import { describe, expect, it } from 'vitest';
import { DEFAULT_BOUNDS } from '../core/bounds.ts';
import { classify } from '../core/classify.ts';
import { runIntegral } from '../geometry/integralJob.ts';
import { runJob } from '../geometry/jobs.ts';
import { jobFor, resolveObjects } from './analyze.ts';
import { integralJob } from './IntegralSync.ts';
import { newObject, type PlotObject } from './objects.ts';

const { PI } = Math;
const rows = (...items: (string | [string, Partial<PlotObject>])[]) =>
  items.map((it) => (typeof it === 'string' ? newObject(it) : { ...newObject(it[0]), ...it[1] }));

describe('biotsavart', () => {
  it('sınıflandırma ve hatalar', () => {
    expect(classify('B = biotsavart(C, 2)')).toMatchObject({ kind: 'field', deps: [] });
    expect(classify('B = biotsavart(C)')).toMatchObject({ issue: { code: 'arity' } });
    const objects = rows('S(u,v)=(u,v,0)', 'B=biotsavart(S,1)');
    expect(resolveObjects(objects).issues[objects[1]!.id]).toMatchObject({
      code: 'integral-target',
    });
    const missing = rows('B=biotsavart(K,1)');
    expect(resolveObjects(missing).issues[missing[0]!.id]).toMatchObject({
      code: 'undefined-symbol',
      detail: 'K',
    });
  });

  it('teller eğrinin t aralığından ve akım parametresinden', () => {
    const objects = rows(['C(t)=(0,0,t)', { tRange: ['-10', '10'] }], 'I=3', 'B=biotsavart(C,I)');
    const r = resolveObjects(objects);
    const wires = r.wires[objects[2]!.id]!;
    expect(wires).toHaveLength(1);
    expect(wires[0]!.current).toBe(3);
    expect(wires[0]!.points.slice(0, 3)).toEqual(new Float64Array([0, 0, -10]));
  });

  it('div/curl gibi sembolik işleçler desteklenmez', () => {
    const objects = rows('C(t)=(0,0,t)', 'B=biotsavart(C,1)', 'div(B)=0');
    expect(resolveObjects(objects).issues[objects[2]!.id]).toMatchObject({ code: 'unsupported' });
  });

  it('alan işi okları çizer', () => {
    const objects = rows(['C(t)=(\\cos t,\\sin t,0)', {}], 'B=biotsavart(C,1)');
    const job = jobFor(objects[1]!, DEFAULT_BOUNDS, resolveObjects(objects), 'draft')!;
    expect(runJob(job).instances!.count).toBeGreaterThan(0);
  });

  it('Ampère: kabloyu saran halkada ∮B·dl = 4π I; sarmayan halkada 0', () => {
    for (const [loop, expected] of [
      ['L(t)=(2\\cos t,2\\sin t,1)', 4 * PI * 2],
      ['L(t)=(3+\\cos t,\\sin t,0)', 0],
    ] as const) {
      const objects = rows(
        ['C(t)=(0,0,t)', { tRange: ['-1000', '1000'] }],
        'I=2',
        'B=biotsavart(C,I)',
        loop,
        'lineint(B, L)',
      );
      const resolution = resolveObjects(objects);
      const job = integralJob(objects[4]!, objects, resolution, DEFAULT_BOUNDS)!;
      const r = runIntegral(job);
      expect(r.closed).toBe(true);
      expect(r.value!.value).toBeCloseTo(expected, 2);
    }
  });
});
