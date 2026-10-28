import { describe, expect, it } from 'vitest';
import { DEFAULT_BOUNDS } from '../core/bounds.ts';
import { DEFAULT_GEODESIC } from '../core/geodesicSettings.ts';
import { entryOf, resolveObjects } from './analyze.ts';
import { geodesicOf, surfaceParam } from './geodesics.ts';
import { newObject, type PlotObject } from './objects.ts';

const row = (latex: string, patch: Partial<PlotObject> = {}): PlotObject => ({
  ...newObject(latex),
  ...patch,
});

describe('satırdan jeodezik', () => {
  it('parametrik küre (r = 3): u periyodu bulunur; π·3 yayında antipot', () => {
    const obj = row('\\left(3\\sin v\\cos u,3\\sin v\\sin u,3\\cos v\\right)', {
      geodesic: { ...DEFAULT_GEODESIC, enabled: true, u: '0', v: 'pi/2', angle: 40, length: '3pi' },
    });
    const resolution = resolveObjects([obj]);
    const s = surfaceParam(obj, entryOf(obj, resolution), resolution.values, DEFAULT_BOUNDS)!;
    expect(s.periods[0]).toBeCloseTo(2 * Math.PI, 12);
    expect(s.periods[1]).toBe(0);
    const g = geodesicOf(obj, resolution, DEFAULT_BOUNDS)!;
    expect(g.geodesic!.stop).toBe('length');
    const [a, b] = [g.geodesic!.points[0]!, g.geodesic!.points.at(-1)!];
    a.forEach((x, i) => expect(b[i]!).toBeCloseTo(-x, 4));
  });

  it('açık dönel yüzey z = (x² + y²)/4: Clairaut sabit; prob açıkken başlangıç probdan', () => {
    const obj = row('z=\\frac{x^2+y^2}{4}', {
      geodesic: { ...DEFAULT_GEODESIC, enabled: true, length: '4' },
      probe: { ...newObject('').probe, enabled: true, at: [1, 0.5, 0], angle: 2 },
    });
    const g = geodesicOf(obj, resolveObjects([obj]), DEFAULT_BOUNDS)!;
    expect(g.start[0]).toBe(1);
    expect(g.start[1]).toBe(0.5);
    const [c0, c1] = g.geodesic!.clairaut;
    expect(c1).toBeCloseTo(c0, 5);
    expect(g.geodesic!.drift).toBeLessThan(1e-6);
  });

  it('kapalıyken ya da eğride yok', () => {
    expect(geodesicOf(row('z=x'), resolveObjects([row('z=x')]), DEFAULT_BOUNDS)).toBeNull();
    const curve = row('\\left(\\cos t,\\sin t,t\\right)', {
      geodesic: { ...DEFAULT_GEODESIC, enabled: true },
    });
    expect(geodesicOf(curve, resolveObjects([curve]), DEFAULT_BOUNDS)).toBeNull();
  });
});
