import { describe, expect, it } from 'vitest';
import { linspace } from './grid.ts';

describe('linspace', () => {
  it('uçları dahil eşit aralıklı noktalar üretir', () => {
    expect(Array.from(linspace(-1, 1, 5))).toEqual([-1, -0.5, 0, 0.5, 1]);
  });

  it('son nokta tam olarak max olur', () => {
    const xs = linspace(0, 0.3, 4);
    expect(xs[3]).toBe(0.3);
  });

  it('n < 2 için hata verir', () => {
    expect(() => linspace(0, 1, 1)).toThrow(RangeError);
  });
});
