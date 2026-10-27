import { describe, expect, it } from 'vitest';
import { DEFAULT_BOUNDS } from '../core/bounds.ts';
import { DEFAULT_FIELD, DEFAULT_FLUX, type FluxSettings } from '../geometry/field.ts';
import { resolveObjects } from './analyze.ts';
import { fluxOf } from './flux.ts';
import { newObject, type PlotObject } from './objects.ts';

const withFlux = (latex: string, flux: Partial<FluxSettings>): PlotObject => {
  const o = newObject(latex);
  return { ...o, field: { ...DEFAULT_FIELD, flux: { ...DEFAULT_FLUX, enabled: true, ...flux } } };
};

describe('fluxOf', () => {
  it('kapalıyken null', () => {
    const o = newObject('F=\\left(x,y,z\\right)');
    expect(fluxOf(o, resolveObjects([o]), DEFAULT_BOUNDS)).toBeNull();
  });

  it('parametreli alan: Φ/V ve merkezde div F; bileşenler ∂Fᵢ/∂xᵢ', () => {
    const objects = [
      withFlux('F=\\left(ax^2,y,0\\right)', { center: [1, 0, 0], size: 0.5 }),
      newObject('a=3'),
    ];
    const r = fluxOf(objects[0]!, resolveObjects(objects), DEFAULT_BOUNDS)!;
    // div = 2a x + 1 = 7 merkezde; küpte doğrusal div için Φ/V tam
    expect(r.divergence).toBeCloseTo(7, 12);
    expect(r.flux / r.volume).toBeCloseTo(7, 10);
    expect(r.partials).toEqual([6, 1, 0]);
    expect(r.components[0] / r.volume).toBeCloseTo(6, 10);
  });

  it('merkez yoksa kutunun ortası; grad ile tanımlı alan', () => {
    const objects = [
      newObject('f\\left(x,y,z\\right)=x^2+y^2+z^2'),
      { ...withFlux('\\nabla f', { shape: 'sphere' }) },
    ];
    const r = fluxOf(objects[1]!, resolveObjects(objects), DEFAULT_BOUNDS)!;
    expect(r.center).toEqual([0, 0, 0]);
    expect(r.divergence).toBeCloseTo(6, 12); // Laplasyen
    expect(r.flux / r.volume).toBeCloseTo(6, 10);
  });
});
