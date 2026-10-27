import { describe, expect, it } from 'vitest';
import { DEFAULT_BOUNDS } from '../core/bounds.ts';
import { DEFAULT_CURL, DEFAULT_FIELD, type CurlSettings } from '../geometry/field.ts';
import { resolveObjects } from './analyze.ts';
import { curlAxis, curlOf } from './curl.ts';
import { newObject, type PlotObject } from './objects.ts';

const withCurl = (latex: string, curl: Partial<CurlSettings>): PlotObject => ({
  ...newObject(latex),
  field: { ...DEFAULT_FIELD, curl: { ...DEFAULT_CURL, enabled: true, ...curl } },
});
const of = (...objects: PlotObject[]) =>
  curlOf(objects[0]!, resolveObjects(objects), DEFAULT_BOUNDS);

describe('curlOf', () => {
  it('rijit dönme: curl = (0, 0, 2a), ω = a, Γ/πr² = 2a', () => {
    const r = of(withCurl('F=\\left(-ay,ax,0\\right)', {}), newObject('a=1.5'))!;
    expect(r.curl).toEqual([0, 0, 3]);
    expect(r.omega).toBeCloseTo(1.5, 12);
    expect(r.circulation / r.area).toBeCloseTo(3, 10);
  });

  it('eksen curl F yönünde: (curl F)·n = |curl F| (en hızlı dönüş)', () => {
    const r = of(withCurl('F=\\left(z,x,y\\right)', { axis: 'curl' }))!;
    expect(r.curl).toEqual([1, 1, 1]);
    expect(r.normalCurl).toBeCloseTo(Math.sqrt(3), 12);
  });

  it('serbest eksen birim yapılır; dik eksende ω = 0', () => {
    expect(curlAxis([0, 0, 5], [0, 0, 0])).toEqual([0, 0, 1]);
    const r = of(withCurl('F=\\left(-y,x,0\\right)', { axis: 'x' }))!;
    expect(r.omega).toBe(0);
  });

  it('kapalıyken null', () => {
    expect(of(newObject('F=\\left(-y,x,0\\right)'))).toBeNull();
  });
});
