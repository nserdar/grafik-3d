import { describe, expect, it } from 'vitest';
import { DEFAULT_BOUNDS } from '../core/bounds.ts';
import { classify } from '../core/classify.ts';
import { emfOf, runIntegral } from '../geometry/integralJob.ts';
import { resolveObjects } from './analyze.ts';
import { integralJob } from './IntegralSync.ts';
import { newObject, type PlotObject } from './objects.ts';

const { PI } = Math;

function rows(...items: (string | [string, Partial<PlotObject>])[]): PlotObject[] {
  return items.map((it) =>
    typeof it === 'string' ? newObject(it) : { ...newObject(it[0]), ...it[1] },
  );
}

function sweep(objects: PlotObject[]) {
  const resolution = resolveObjects(objects);
  const last = objects[objects.length - 1]!;
  expect(resolution.issues[last.id]).toBeUndefined();
  const job = integralJob(last, objects, resolution, DEFAULT_BOUNDS)!;
  expect(job.params).not.toHaveProperty('T');
  return runIntegral(job).sweep!;
}

const disk: [string, Partial<PlotObject>] = [
  'S(u,v)=(u\\cos v,u\\sin v,0)',
  { uRange: ['0', '1'], vRange: ['0', '2\\pi'] },
];

describe('Faraday / Lenz', () => {
  it('sınıflandırma: faraday üç ad, dipole çiftler', () => {
    expect(classify('faraday(B, S, T)')).toMatchObject({ kind: 'integral', param: 'T' });
    expect(classify('faraday(B, S)')).toMatchObject({ issue: { code: 'arity' } });
    expect(classify('B = dipole((0,0,1), (0,0,1))')).toMatchObject({ kind: 'field', name: 'B' });
    expect(classify('dipole((0,0,1))')).toMatchObject({ issue: { code: 'arity' } });
  });

  it('kaydırıcı yoksa tanımsız', () => {
    const objects = rows('B=(0,0,1)', disk, 'faraday(B, S, T)');
    expect(resolveObjects(objects).issues[objects[2]!.id]).toMatchObject({
      code: 'undefined-symbol',
      detail: 'T',
    });
  });

  it('eksende hareket eden mıknatıs: Φ = 2π a² / (a² + h²)^{3/2}, ε = −dΦ/dT', () => {
    const s = sweep(
      rows(['T=2', { slider: ['1', '3'] }], 'B=dipole((0,0,T),(0,0,1))', disk, 'faraday(B, S, T)'),
    );
    const phi = (h: number) => (2 * PI) / (1 + h * h) ** 1.5;
    const dphi = (h: number) => (-6 * PI * h) / (1 + h * h) ** 2.5;
    expect(s.at[0]).toBe(1);
    expect(s.at[s.at.length - 1]).toBeCloseTo(3, 12);
    s.at.forEach((h, i) => {
      expect(s.flux[i]).toBeCloseTo(phi(h), 5);
      expect(s.emf[i]).toBeCloseTo(-dphi(h), 2);
    });
    // Uzaklaşan mıknatıs: Φ azalır, ε > 0 (Lenz: akım azalmaya karşı koyar)
    expect(s.emf.every((e) => e > 0)).toBe(true);
  });

  it('dönen halka (jeneratör): Φ = π cos T, ε = π sin T', () => {
    const s = sweep(
      rows(
        ['T=0', { slider: ['0', '2\\pi'] }],
        'B=(0,0,1)',
        [
          'S(u,v)=(u\\cos v,u\\sin v\\cos T,u\\sin v\\sin T)',
          { uRange: ['0', '1'], vRange: ['0', '2\\pi'] },
        ],
        'faraday(B, S, T)',
      ),
    );
    s.at.forEach((T, i) => {
      expect(s.flux[i]).toBeCloseTo(PI * Math.cos(T), 6);
      expect(s.emf[i]).toBeCloseTo(PI * Math.sin(T), 2);
    });
  });

  it('T değişince iş aynı kalır (oynatırken tarama yeniden hesaplanmaz)', () => {
    const job = (T: string) => {
      const objects = rows(
        [`T=${T}`, { slider: ['-3', '3'] }],
        'P=(0,0,T)',
        'B=dipole(P,(0,0,1))',
        disk,
        'faraday(B, S, T)',
      );
      return JSON.stringify(
        integralJob(objects[4]!, objects, resolveObjects(objects), DEFAULT_BOUNDS),
      );
    };
    expect(job('1')).toBe(job('-2'));
  });

  it('emfOf: ikinci dereceden polinomda kesin', () => {
    const h = 0.5;
    const flux = [0, 1, 2, 3].map((i) => (i * h) ** 2);
    expect(emfOf(flux, h)).toEqual([-0, -1, -2, -3]);
  });
});
