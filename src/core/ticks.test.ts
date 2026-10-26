import { describe, expect, it } from 'vitest';
import { formatTick, niceStep, ticks } from './ticks.ts';

describe('niceStep', () => {
  it.each([
    [10, 1],
    [20, 2],
    [2, 0.2],
    [100, 10],
    [7, 1],
    [40, 5],
  ])('aralık %d → adım %d', (span, step) => {
    expect(niceStep(span)).toBe(step);
  });

  it('geçersiz aralıkta hata verir', () => {
    expect(() => niceStep(0)).toThrow(RangeError);
    expect(() => niceStep(NaN)).toThrow(RangeError);
  });
});

describe('ticks', () => {
  it('adımın katlarını uçlar dahil üretir', () => {
    expect(ticks(-5, 5)).toEqual([-5, -4, -3, -2, -1, 0, 1, 2, 3, 4, 5]);
  });

  it('kayan nokta artığı bırakmaz', () => {
    expect(ticks(0, 1, 0.1)).toEqual([0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1]);
  });

  it('aralık adımın katında başlamıyorsa içeriden başlar', () => {
    expect(ticks(-2.5, 3.7, 1)).toEqual([-2, -1, 0, 1, 2, 3]);
  });
});

describe('formatTick', () => {
  it('-0 ve gereksiz haneleri temizler', () => {
    expect(formatTick(-0)).toBe('0');
    expect(formatTick(0.30000000000000004)).toBe('0.3');
    expect(formatTick(-2)).toBe('-2');
  });
});
