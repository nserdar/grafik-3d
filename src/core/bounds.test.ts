import { describe, expect, it } from 'vitest';
import { DEFAULT_BOUNDS, displayScale, scaleBounds } from './bounds.ts';
import { evaluateText, parseBounds } from './boundsText.ts';

describe('displayScale', () => {
  it('eşit aralıklarda iki mod da 1', () => {
    expect(displayScale(DEFAULT_BOUNDS, false)).toEqual([1, 1, 1]);
    expect(displayScale(DEFAULT_BOUNDS, true)).toEqual([1, 1, 1]);
  });

  it('küp modunda kutu küp olur; en uzun eksen ölçeklenmez', () => {
    const b = { x: [-5, 5], y: [0, 2], z: [-100, 100] } as const;
    const s = displayScale(b, false);
    expect(s).toEqual([20, 100, 1]);
    const w = scaleBounds(b, s);
    for (const a of ['x', 'y', 'z'] as const) expect(w[a][1] - w[a][0]).toBe(200);
  });

  it('1:1 modunda ölçek yok', () => {
    expect(displayScale({ x: [-5, 5], y: [0, 2], z: [-100, 100] }, true)).toEqual([1, 1, 1]);
  });
});

describe('evaluateText / parseBounds', () => {
  it.each([
    ['10', 10],
    ['-2pi', -2 * Math.PI],
    ['1e3', 1000],
    [' 2.5 ', 2.5],
    ['', NaN],
    ['abc', NaN],
    ['1/0', NaN],
  ])('%s → %d', (text, value) => {
    expect(evaluateText(text)).toBe(value);
  });

  it('geçerli kutu', () => {
    expect(parseBounds({ x: ['-1', '1'], y: ['0', 'pi'], z: ['-10', '10'] })).toEqual({
      x: [-1, 1],
      y: [0, Math.PI],
      z: [-10, 10],
    });
  });

  it('min ≥ max ya da geçersiz sayı kutuyu reddeder', () => {
    expect(parseBounds({ x: ['1', '1'], y: ['0', '1'], z: ['0', '1'] })).toBeNull();
    expect(parseBounds({ x: ['0', '1'], y: ['2', '1'], z: ['0', '1'] })).toBeNull();
    expect(parseBounds({ x: ['0', '1'], y: ['0', '1'], z: ['0', ''] })).toBeNull();
  });
});
