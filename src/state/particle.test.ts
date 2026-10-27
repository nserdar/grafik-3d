import { describe, expect, it } from 'vitest';
import { DEFAULT_BOUNDS } from '../core/bounds.ts';
import { classify } from '../core/classify.ts';
import { runJob } from '../geometry/jobs.ts';
import { entryOf, jobFor, resolveObjects } from './analyze.ts';
import { newObject, type PlotObject } from './objects.ts';

const rows = (...items: (string | [string, Partial<PlotObject>])[]) =>
  items.map((it) => (typeof it === 'string' ? newObject(it) : { ...newObject(it[0]), ...it[1] }));

describe('particle', () => {
  it('sınıflandırma', () => {
    expect(classify('particle(0, B, (0,0,0), (1,0,0), k)')).toMatchObject({
      kind: 'particle',
      e: null,
      b: 'B',
      deps: ['k'],
    });
    expect(classify('particle(E, B, P)')).toMatchObject({ issue: { code: 'arity' } });
  });

  it('alan olarak kullanılan sabit nokta alan olur (ok çizilir, nokta değil)', () => {
    const objects = rows('B=\\left(0,0,1\\right)', 'particle(0,B,(0,0,0),(1,0,0),1)');
    const r = resolveObjects(objects);
    expect(entryOf(objects[0]!, r).kind).toBe('field');
    expect(r.issues[objects[1]!.id]).toBeUndefined();
  });

  it('başvuru hataları', () => {
    const missing = rows('particle(E,0,(0,0,0),(1,0,0),1)');
    expect(resolveObjects(missing).issues[missing[0]!.id]).toMatchObject({
      code: 'undefined-symbol',
    });
    const wrong = rows('C(t)=(t,0,0)', 'particle(C,0,(0,0,0),(1,0,0),1)');
    expect(resolveObjects(wrong).issues[wrong[1]!.id]).toMatchObject({ code: 'integral-target' });
  });

  it('siklotron işi: tüp çizilir, enerji korunur, RK4 daha çok kayar', () => {
    const objects = rows('B=\\left(0,0,1\\right)', [
      'particle(0,B,(0,0,0),(1,0,0),1)',
      { tRange: ['0', '60'] },
    ]);
    const job = jobFor(objects[1]!, DEFAULT_BOUNDS, resolveObjects(objects), 'full')!;
    const m = runJob(job);
    expect(m.indices.length).toBeGreaterThan(0);
    expect(m.particle!.drift).toBeLessThan(1e-9);
    expect(m.particle!.rk4).toBeGreaterThan(m.particle!.drift);
    expect(m.particle!.stopped).toBe(false);
  });

  it('Biot–Savart alanında parçacık (tel çevresinde)', () => {
    const objects = rows(['C(t)=(0,0,t)', { tRange: ['-100', '100'] }], 'B=biotsavart(C,1)', [
      'particle(0,B,(1,0,0),(0,0,1),1)',
      { tRange: ['0', '3'] },
    ]);
    const job = jobFor(objects[2]!, DEFAULT_BOUNDS, resolveObjects(objects), 'full')!;
    const m = runJob(job);
    expect(m.particle!.drift).toBeLessThan(1e-9); // saf manyetik: enerji korunur
  });
});
