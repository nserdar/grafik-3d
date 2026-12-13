import { describe, expect, it } from 'vitest';
import { classify } from '../core/classify.ts';
import { runJob, type MeshJob } from '../geometry/jobs.ts';
import { DEFAULT_BOUNDS } from '../core/bounds.ts';
import { jobFor, resolveObjects } from './analyze.ts';
import { newObject } from './objects.ts';

describe('frenet(κ, τ) satırı', () => {
  it('sınıflandırma: s serbest, diğer değişkenler hata', () => {
    const e = classify('frenet(k, s/2)');
    expect(e).toMatchObject({ kind: 'particle', mode: 'frenet', deps: ['k'] });
    expect(classify('frenet(1, x)')).toMatchObject({ kind: 'error' });
    expect(classify('frenet(1)')).toMatchObject({ kind: 'error' });
    expect(classify('C = frenet(1, 0)')).toMatchObject({ kind: 'particle', name: 'C' });
  });

  it('iş: sabit κ ile tam tur çember, kapanma açığı ~0', () => {
    const objects = [
      { ...newObject('k=0.5'), id: 'a' },
      { ...newObject('frenet(k, 0)'), id: 'b', tRange: ['0', '4\\pi'] as [string, string] },
    ];
    const resolution = resolveObjects(objects);
    const job = jobFor(objects[1]!, DEFAULT_BOUNDS, resolution, 'full') as MeshJob;
    expect(job.kind).toBe('frenet');
    const mesh = runJob(job);
    expect(mesh.frenet!.length).toBeCloseTo(4 * Math.PI, 9);
    expect(mesh.frenet!.gap).toBeLessThan(1e-9);
  });
});
