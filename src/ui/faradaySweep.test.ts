import { describe, expect, it } from 'vitest';
import { lenzSign, sampleAt } from './faradaySweep.ts';

const s = { at: [0, 1, 2], flux: [0, 2, 4], emf: [-2, -2, -2] };

describe('Faraday taraması', () => {
  it('doğrusal aradeğer, aralık dışında uç değer', () => {
    expect(sampleAt(s, 'flux', 0.25)).toBe(0.5);
    expect(sampleAt(s, 'flux', 1.5)).toBe(3);
    expect(sampleAt(s, 'flux', -1)).toBe(0);
    expect(sampleAt(s, 'flux', 9)).toBe(4);
  });
  it('Lenz işareti: ölçeğe göre sıfır eşiği', () => {
    expect(lenzSign(s, -2)).toBe(-1);
    expect(lenzSign(s, 1)).toBe(1);
    expect(lenzSign(s, 1e-4)).toBe(0);
  });
});
