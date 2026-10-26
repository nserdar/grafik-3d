import { describe, expect, it } from 'vitest';
import { preprocess, splitTopLevel, splitTuple } from './text.ts';

describe('preprocess', () => {
  it.each([
    ['x² + y³', 'x^2 + y^3'],
    ['2π·r', '2pi*r'],
    ['a − b × c ÷ d', 'a - b * c / d'],
    ['|x|', 'abs(x)'],
    ['|x| + |y|', 'abs(x) + abs(y)'],
    ['||x| - 1|', 'abs(abs(x) - 1)'],
    ['2|x-1|', '2abs(x-1)'],
    ['  z = x  ', 'z = x'],
  ])('%s → %s', (input, expected) => {
    expect(preprocess(input)).toBe(expected);
  });
});

describe('splitTopLevel', () => {
  it('parantez içindeki ayırıcıları atlar', () => {
    expect(splitTopLevel('atan2(y, x), t, max(a, b)', ',')).toEqual([
      'atan2(y, x)',
      ' t',
      ' max(a, b)',
    ]);
  });
});

describe('splitTuple', () => {
  it('üçlüyü ve vektörü tanır', () => {
    expect(splitTuple('(cos(t), sin(t), t)')).toEqual({
      brackets: '()',
      parts: ['cos(t)', ' sin(t)', ' t'],
    });
    expect(splitTuple('<1, 0, 2>')).toEqual({ brackets: '<>', parts: ['1', ' 0', ' 2'] });
  });

  it('tüm ifadeyi sarmayan parantezi üçlü saymaz', () => {
    expect(splitTuple('(x+1)(x-1)')).toBeNull();
    expect(splitTuple('(x+1)')).toBeNull();
  });
});
