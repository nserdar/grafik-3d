import { describe, expect, it } from 'vitest';
import { compile } from './compile.ts';
import { ParseIssue } from './issues.ts';
import { parseExpression, tokenizeName } from './normalize.ts';
import { preprocess } from './text.ts';

const VARS = ['x', 'y', 'z'] as const;

/** Metni ayrıştırıp (x, y, z) = (2, 3, 5) noktasında değerlendirir. */
function at(text: string, params: Record<string, number> = {}) {
  const f = compile(parseExpression(preprocess(text)), VARS);
  return f(2, 3, 5, params);
}

describe('örtük çarpım', () => {
  it.each([
    ['xy', 6],
    ['2x', 4],
    ['x2', 4],
    ['xyz', 30],
    ['3 x y', 18],
    ['2(x+1)', 6],
    ['x(y+1)', 8],
    ['(x+1)(y-1)', 6],
    ['ax', 2 * 7],
  ])('%s = %d', (text, expected) => {
    expect(at(text, { a: 7 })).toBe(expected);
  });
});

describe('fonksiyonlar', () => {
  it.each([
    ['sin(x)cos(y)', Math.sin(2) * Math.cos(3)],
    ['sin x', Math.sin(2)],
    ['2 sin x', 2 * Math.sin(2)],
    ['-sin x', -Math.sin(2)],
    ['-sin x cos y', -Math.sin(2) * Math.cos(3)],
    ['1+-cosh x', 1 - Math.cosh(2)],
    ['xsin(y)', 2 * Math.sin(3)],
    ['ln(x)', Math.log(2)],
    ['log(100)', 2],
    ['log(8, 2)', 3],
    ['arctan(x)', Math.atan(2)],
    ['tg(x)', Math.tan(2)],
    ['sqrt(x^2 + y^2)', Math.sqrt(13)],
    ['|x - y|', 1],
    ['nthRoot(-8, 3)', -2],
    ['mod(-1, 3)', 2],
    ['e^x', Math.exp(2)],
    ['2π', 2 * Math.PI],
    ['-x^2', -4],
    ['x^-1', 0.5],
  ])('%s', (text, expected) => {
    expect(at(text)).toBeCloseTo(expected, 12);
  });
});

describe('semboller', () => {
  it.each([
    ['theta', ['theta']],
    ['atheta', ['a', 'theta']],
    ['a_1', ['a_1']],
    ['theta_k', ['theta_k']],
    ['xa_1', ['x', 'a_1']],
    ['x2y', ['x', '2', 'y']],
    ['θ', ['θ']],
  ])('%s → %j', (name, tokens) => {
    expect(tokenizeName(name)).toEqual(tokens);
  });

  it('parametreler p nesnesinden okunur', () => {
    expect(at('a_1 x + theta', { a_1: 10, theta: 1 })).toBe(21);
  });
});

describe('hatalar', () => {
  it.each([
    ['x^2 +', 'syntax'],
    ['sin(x', 'syntax'],
    ['x!', 'unsupported'],
    ['x > 1', 'invalid-condition'], // karşılaştırma yalnızca koşul yerinde
    ['[1, 2]', 'unsupported'],
    ['foo(1, 2)', 'unknown-function'],
    ['sin(x, y)', 'arity'],
    ['"a"', 'unsupported'],
  ])('%s → %s', (text, code) => {
    try {
      parseExpression(preprocess(text));
      expect.fail('hata bekleniyordu');
    } catch (e) {
      expect(e).toBeInstanceOf(ParseIssue);
      expect((e as ParseIssue).code).toBe(code);
    }
  });
});
