import { describe, expect, it } from 'vitest';
import { bind, compile, instantiate, toSource } from './compile.ts';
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

describe('üsler', () => {
  const at = (text: string, x: number) => compile(parseExpression(text), ['x'])(x, {});

  it.each([
    ['x^(1/3)', -8, -2],
    ['x^(2/3)', -8, 4],
    ['x^(-1/3)', -8, -0.5],
    ['x^(3/5)', -32, -8],
    ['x^(2/6)', -8, -2], // 1/3'e sadeleşir
    ['x^(1/3)', 27, 3],
    ['x^2', -3, 9],
    ['x^3', -2, -8],
    ['x^4', -2, 16],
    ['x^(-1)', 4, 0.25],
    ['x^(-2)', 2, 0.25],
    ['(x+1)^2', 2, 9],
    ['x^1', 5, 5],
    ['x^0', 0, 1],
    ['2^x', 3, 8],
    ['x^2.5', 4, 32],
  ])('%s, x = %d → %d', (text, x, expected) => {
    expect(at(text, x)).toBeCloseTo(expected, 12);
  });

  it.each([
    ['x^(1/2)', -4], // çift payda: gerçel kök yok
    ['x^0.5', -4], // ondalık üs kesir sayılmaz
    ['x^(1/3)', NaN],
  ])('%s, x = %d → NaN', (text, x) => {
    expect(at(text, x)).toBeNaN();
  });
});

describe('bind', () => {
  it('parametreleri sabitler; instantiate ile aynı sonucu verir', () => {
    const src = toSource(parseExpression('a sin(x) + b_1 y^2 + a'), ['x', 'y']);
    expect(src.params).toEqual(['a', 'b_1']);
    const p = { a: 2, b_1: 3 };
    const bound = bind(src, p);
    expect(bound(Math.PI / 2, 2)).toBeCloseTo(2 + 12 + 2, 12);
    expect(bound(Math.PI / 2, 2)).toBe(instantiate(src)(Math.PI / 2, 2, p));
  });

  it('argümansız ve parametresiz ifade', () => {
    expect(bind(toSource(parseExpression('2 pi'), []), {})()).toBeCloseTo(2 * Math.PI, 12);
  });

  it('parametre adı kaynağa kod olarak girmez', () => {
    const src = toSource(parseExpression('x + a'), ['x']);
    expect(src.body).not.toContain('a');
    expect(bind(src, { a: 1 })(2)).toBe(3);
  });
});
