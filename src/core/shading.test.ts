import { describe, expect, it } from 'vitest';
import { DEFAULT_BOUNDS } from './bounds.ts';
import { classify } from './classify.ts';
import { DEFAULT_SHADING, paramStep, resolveShading } from './shading.ts';

const all = { colorMode: 'height', contours: true, grid: true, opacity: 1, lines: 'none' } as const;

describe('resolveShading', () => {
  it('açık yüzey: yükseklik ekseni, kontur adımı, yükseklik ekseni dışında ızgara', () => {
    const r = resolveShading(all, classify('x = y^2'), DEFAULT_BOUNDS)!;
    expect(r).toMatchObject({ axis: 0, range: [-5, 5], heightColor: true, contours: true });
    expect(r.grid).toEqual({ source: 'position', axes: [false, true, true], step: [1, 1, 1] });
  });

  it('örtük yüzey: üç eksende ızgara', () => {
    const r = resolveShading(all, classify('x^2 + y^2 + z^2 = 4'), DEFAULT_BOUNDS)!;
    expect(r.grid).toMatchObject({ axes: [true, true, true] });
  });

  it('parametrik yüzey: π aralıklarında π/8 adım, başlangıç kayması', () => {
    const r = resolveShading(all, classify('(u, v, 0)'), DEFAULT_BOUNDS, {
      u: [0, 2 * Math.PI],
      v: [-1, 3],
    })!;
    expect(r.grid).toEqual({ source: 'params', divisions: [16, 8], offset: [0, -2] });
  });

  it('eğri: yalnızca renk; nokta ve alan boyanmaz', () => {
    expect(resolveShading(all, classify('(t, t, t)'), DEFAULT_BOUNDS)).toEqual({
      axis: 2,
      range: [-5, 5],
      heightColor: true,
      contours: false,
      grid: null,
    });
    expect(resolveShading(all, classify('(1, 2, 3)'), DEFAULT_BOUNDS)).toBeNull();
    expect(resolveShading(all, classify('F = (y, x, 0)'), DEFAULT_BOUNDS)).toBeNull();
  });

  it('varsayılan: düz renk, ızgara açık', () => {
    expect(resolveShading(DEFAULT_SHADING, classify('z = x'), DEFAULT_BOUNDS)).toMatchObject({
      heightColor: false,
      contours: false,
      grid: { source: 'position' },
    });
  });

  it('paramStep', () => {
    expect(paramStep(Math.PI)).toBeCloseTo(Math.PI / 8);
    expect(paramStep(4)).toBe(0.5);
  });
});
