import { describe, expect, it } from 'vitest';
import { compile, instantiate, toSource } from './compile.ts';
import { parseExpression } from './normalize.ts';

describe('compile', () => {
  it('kaynak JSON üzerinden taşınıp yeniden kurulabilir (worker yolu)', () => {
    const src = toSource(parseExpression('a sin(x) + y^2'), ['x', 'y']);
    const f = instantiate(JSON.parse(JSON.stringify(src)));
    expect(f(Math.PI / 2, 3, { a: 2 })).toBeCloseTo(11, 12);
  });

  it('tanım dışı noktalarda NaN ya da ±∞ döner, hata fırlatmaz', () => {
    const f = compile(parseExpression('sqrt(x) + 1/y'), ['x', 'y']);
    expect(f(-1, 1, {})).toBeNaN();
    expect(f(1, 0, {})).toBe(Infinity);
  });

  it('verilmeyen parametre NaN üretir', () => {
    expect(compile(parseExpression('a x'), ['x'])(1, {})).toBeNaN();
  });

  it('geçersiz argüman adını reddeder', () => {
    expect(() => toSource(parseExpression('x'), ['x; alert(1)'])).toThrow();
  });
});
