import { describe, expect, it } from 'vitest';
import { formatNumber } from './format.ts';

describe('formatNumber', () => {
  it.each([
    [1.5, 2, '1.5'],
    [2, 1, '2'],
    [-0.0001, 1, '0'],
    [0.1 + 0.2, 1, '0.3'],
    [-3.25, 2, '-3.25'],
    [100, 0, '100'],
    [Math.PI, 6, '3.141593'],
  ])('%d (%d hane) → %s', (v, d, s) => {
    expect(formatNumber(v, d)).toBe(s);
  });
});
