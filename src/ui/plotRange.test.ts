import { describe, expect, it } from 'vitest';
import { plotRange } from './plotRange.ts';

describe('plotRange', () => {
  it('sıfırı içerir; tanımsız değerleri atlar', () => {
    expect(plotRange([2, 3, NaN, Infinity])).toEqual([0, 3]);
    expect(plotRange([-4, -1])).toEqual([-4, 0]);
  });

  it('düz ya da boş seride ±1 pay', () => {
    expect(plotRange([0, 0])).toEqual([-1, 1]);
    expect(plotRange([NaN])).toEqual([-1, 1]);
  });

  it('dayanıklı aralık uçtaki sıçramayı keser', () => {
    const values = [...Array.from({ length: 200 }, (_, i) => Math.sin(i / 10)), 1e6];
    const [lo, hi] = plotRange(values, true);
    expect(hi).toBeLessThan(2);
    expect(lo).toBeGreaterThan(-2);
  });
});
