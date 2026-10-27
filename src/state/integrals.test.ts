import { describe, expect, it } from 'vitest';
import { DEFAULT_BOUNDS } from '../core/bounds.ts';
import { classify } from '../core/classify.ts';
import { runIntegral } from '../geometry/integralJob.ts';
import { resolveObjects } from './analyze.ts';
import { integralJob } from './IntegralSync.ts';
import { newObject, type PlotObject } from './objects.ts';

const { PI } = Math;

function rows(...items: (string | [string, Partial<PlotObject>])[]): PlotObject[] {
  return items.map((it) =>
    typeof it === 'string' ? newObject(it) : { ...newObject(it[0]), ...it[1] },
  );
}

/** Son satırın integral işini çalıştırır. */
function run(objects: PlotObject[]) {
  const resolution = resolveObjects(objects);
  const last = objects[objects.length - 1]!;
  expect(resolution.issues[last.id]).toBeUndefined();
  const job = integralJob(last, objects, resolution, DEFAULT_BOUNDS)!;
  return runIntegral(job);
}

describe('sınıflandırma', () => {
  it.each(['lineint(F, C)', 'W = flux(F, S)', 'stokes(F, S)', 'gauss(E, B)'])('%s', (text) => {
    expect(classify(text).kind).toBe('integral');
  });
  it('argüman ad değilse hata', () => {
    expect(classify('lineint(F, (1,2,3))')).toMatchObject({ issue: { code: 'integral-argument' } });
    expect(classify('flux(F)')).toMatchObject({ issue: { code: 'arity' } });
  });
});

describe('başvurular', () => {
  const issueOf = (...lines: string[]) => {
    const objects = rows(...lines);
    return resolveObjects(objects).issues[objects[objects.length - 1]!.id];
  };
  it('tanımsız, yanlış tür, hatalı satır', () => {
    expect(issueOf('lineint(F, C)')).toMatchObject({ code: 'undefined-symbol', detail: 'F' });
    expect(issueOf('F=(y,x,0)', 'S(u,v)=(u,v,0)', 'lineint(F, S)')).toMatchObject({
      code: 'integral-target',
      detail: 'lineint:S',
    });
    expect(issueOf('F=(y,x,0)', 'C(t)=(t,0,0)', 'flux(C, C)')).toMatchObject({
      code: 'integral-target',
      detail: 'field:C',
    });
    expect(issueOf('F=(ay,x,0)', 'C(t)=(t,0,0)', 'lineint(F, C)')).toMatchObject({
      code: 'integral-target',
      detail: 'broken:F',
    });
  });
});

describe('uçtan uca', () => {
  it('çizgi integrali: parametreli dönme alanı, birim çember → 2πa', () => {
    const r = run(
      rows(
        'a=3',
        'F=\\left(-ay,ax,0\\right)',
        'C(t)=\\left(\\cos t,\\sin t,0\\right)',
        'lineint(F, C)',
      ),
    );
    expect(r.value!.value).toBeCloseTo(6 * PI, 9);
  });

  it('akı: (0,0,1) diskten π (u, v aralıkları satırdan)', () => {
    const r = run(
      rows(
        'F=\\left(0,0,1\\right)',
        [
          'S(u,v)=\\left(u\\cos v,u\\sin v,0\\right)',
          { uRange: ['0', '1'], vRange: ['0', '2\\pi'] },
        ],
        'flux(F, S)',
      ),
    );
    expect(r.value!.value).toBeCloseTo(PI, 8);
  });

  it('Stokes: yarım küre, iki taraf 2π', () => {
    const r = run(
      rows(
        'F=\\left(-y,x,z\\right)',
        [
          'S(u,v)=\\left(\\sin u\\cos v,\\sin u\\sin v,\\cos u\\right)',
          { uRange: ['0', '\\frac{\\pi}{2}'], vRange: ['0', '2\\pi'] },
        ],
        'stokes(F, S)',
      ),
    );
    expect(r.lhs!.value).toBeCloseTo(2 * PI, 7);
    expect(r.rhs!.value).toBeCloseTo(2 * PI, 7);
  });

  it('Gauss: küre, F = (x, y, z) → 4πR³; kapalı, tekil değil', () => {
    const r = run(
      rows(
        'F=\\left(x,y,z\\right)',
        [
          'S(u,v)=\\left(2\\sin u\\cos v,2\\sin u\\sin v,2\\cos u\\right)',
          { uRange: ['0', '\\pi'], vRange: ['0', '2\\pi'] },
        ],
        'gauss(F, S)',
      ),
    );
    expect(r.lhs!.value).toBeCloseTo(32 * PI, 6);
    expect(r.rhs!.value).toBeCloseTo(32 * PI, 6);
    expect(r.closed).toBe(true);
    expect(r.singular).toBe(false);
  });

  it('Gauss karşı örneği: r/|r|³ — akı 4π, hacim ≈ 0, tekil uyarısı', () => {
    const r = run(
      rows(
        'E=\\left(\\frac{x}{\\left(x^2+y^2+z^2\\right)^{1.5}},\\frac{y}{\\left(x^2+y^2+z^2\\right)^{1.5}},\\frac{z}{\\left(x^2+y^2+z^2\\right)^{1.5}}\\right)',
        [
          'S(u,v)=\\left(\\sin u\\cos v,\\sin u\\sin v,\\cos u\\right)',
          { uRange: ['0', '\\pi'], vRange: ['0', '2\\pi'] },
        ],
        'gauss(E, S)',
      ),
    );
    expect(r.lhs!.value).toBeCloseTo(4 * PI, 6);
    expect(Math.abs(r.rhs!.value)).toBeLessThan(1e-6);
    expect(r.singular).toBe(true);
  });

  it('Gauss: kapalı olmayan yüzey (yarım küre) uyarısı', () => {
    const r = run(
      rows(
        'F=\\left(x,y,z\\right)',
        [
          'S(u,v)=\\left(\\sin u\\cos v,\\sin u\\sin v,\\cos u\\right)',
          { uRange: ['0', '\\frac{\\pi}{2}'], vRange: ['0', '2\\pi'] },
        ],
        'gauss(F, S)',
      ),
    );
    expect(r.closed).toBe(false);
  });
});

it('hızla büyüyen ama düzgün alan tekil sayılmaz', () => {
  const r = run(
    rows(
      'F=\\left(e^{z},0,0\\right)',
      [
        'S(u,v)=\\left(2\\sin u\\cos v,2\\sin u\\sin v,2\\cos u\\right)',
        { uRange: ['0', '\\pi'], vRange: ['0', '2\\pi'] },
      ],
      'gauss(F, S)',
    ),
  );
  expect(r.singular).toBe(false);
});
