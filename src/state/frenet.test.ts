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

describe('Helmholtz alan ayarı', () => {
  it("worker işi: ıraksamasız parçada div haritası F'ninkinden çok küçük", () => {
    const latex =
      'F=\\left(\\left(-2x-y\\right)e^{-x^2-y^2-z^2},\\left(x-2y\\right)e^{-x^2-y^2-z^2},-2ze^{-x^2-y^2-z^2}\\right)';
    const bounds = { x: [-2.5, 2.5], y: [-2.5, 2.5], z: [-2.5, 2.5] } as const;
    const range = (helmholtz: 'none' | 'solenoidal') => {
      const obj = {
        ...newObject(latex),
        field: {
          ...newObject(latex).field,
          slice: 'z' as const,
          helmholtz,
          map: { quantity: 'div' as const, axis: 'z' as const, at: '0' },
        },
      };
      const job = jobFor(obj, bounds, resolveObjects([obj]), 'full') as MeshJob;
      const map = runJob(job).extras!.find((e) => e.role === 'map')!;
      return Math.max(...map.range!.map(Math.abs));
    };
    expect(range('none')).toBeGreaterThan(1);
    expect(range('solenoidal')).toBeLessThan(0.2 * range('none'));
  });
});

describe('jeodezik uzaklık boyaması (worker işi)', () => {
  it('örtük küre: kaynak kutupta, en büyük uzaklık ≈ πR, paylaşımda kalır', () => {
    const bounds = { x: [-2.5, 2.5], y: [-2.5, 2.5], z: [-2.5, 2.5] } as const;
    const base = newObject('x^2+y^2+z^2=4');
    const obj = {
      ...base,
      shading: {
        ...base.shading,
        colorMode: 'distance' as const,
        distanceFrom: [0, 0, 3] as [number, number, number],
      },
    };
    const job = jobFor(obj, bounds, resolveObjects([obj]), 'full') as MeshJob;
    const mesh = runJob(job);
    expect(mesh.colors).toBeDefined();
    expect(mesh.distance!.source[2]).toBeGreaterThan(1.9);
    expect(mesh.distance!.max).toBeGreaterThan(0.95 * 2 * Math.PI);
    expect(mesh.distance!.max).toBeLessThan(1.05 * 2 * Math.PI);
  });
});
