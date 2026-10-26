import { convertLatexToAsciiMath } from 'mathlive/ssr';
import { describe, expect, it } from 'vitest';
import { classify } from './classify.ts';
import { compile } from './compile.ts';
import { latexToText } from './latex.ts';

const text = (latex: string) => latexToText(latex, convertLatexToAsciiMath);

/** LaTeX'i sınıflandırır ve (x, y) = (2, 3) noktasında z'yi değerlendirir. */
function zAt(latex: string) {
  const e = classify(text(latex));
  if (e.kind !== 'explicit') throw new Error(`${e.kind}: ${text(latex)}`);
  return compile(e.expr, ['x', 'y'])(2, 3, {});
}

describe('latexToText: MathLive çıktısının düzeltilmesi', () => {
  it.each([
    ['\\operatorname{arctan}(x)', 'arctan (x)'],
    ['\\mathrm{arctan}(x)', 'arctan (x)'],
    ['\\sgn(x)', 'sgn (x)'],
    ['\\operatorname{tg}x', 'tg x'],
    ['\\sqrt[3]{x}', 'nthRoot(x, 3)'],
    ['\\sqrt[3]{\\sqrt[3]{x}}', 'nthRoot(nthRoot(x, 3), 3)'],
    ['a_{12}', 'a_12'],
    ['\\left\\langle1,0,2\\right\\rangle', '<1,0,2>'],
    ['\\log_{2}\\left(x\\right)', 'log(x, 2)'],
    ['\\log_2x', 'log(x, 2)'],
    ['\\frac{1}{2}x', '((1)/(2))x'],
    ['\\frac{\\frac{a}{b}}{c}', '((((a)/(b)))/(c))'],
  ])('%s → %s', (latex, expected) => {
    expect(text(latex)).toBe(expected);
  });
});

describe('latexToText → classify: anlam korunur', () => {
  it.each([
    ['\\sin\\left(x\\right)\\cos\\left(y\\right)', Math.sin(2) * Math.cos(3)],
    ['\\sin x\\cos y', Math.sin(2) * Math.cos(3)],
    ['\\frac{1}{x^2+y^2}', 1 / 13],
    ['-\\frac{y}{2}', -1.5],
    ['2\\cdot\\frac{1}{2}x', 2],
    ['\\frac{1}{2}x', 1],
    ['\\frac{x}{y}\\frac{y}{x}', 1],
    ['\\frac{\\frac{x}{2}}{y}', 1 / 3],
    ['\\sqrt{16-x^2-y^2}', Math.sqrt(3)],
    ['\\sqrt[3]{-8}x', -4],
    ['\\left|x-y\\right|', 1],
    ['e^{-x}', Math.exp(-2)],
    ['\\exponentialE^{x}', Math.exp(2)],
    ['2\\pi x', 4 * Math.PI],
    ['x\\times y', 6],
    ['xy', 6],
    ['x^{\\frac{1}{2}}', Math.SQRT2],
    ['\\ln\\left(x\\right)', Math.log(2)],
    ['\\log_2x', 1],
    ['\\log\\left(100\\right)x', 4],
    ['\\sin^2x+\\cos^2x', 1],
    ['\\sin^{2}\\left(x+y\\right)', Math.sin(5) ** 2],
    ['\\operatorname{arctan}\\left(x\\right)', Math.atan(2)],
    ['\\sgn\\left(x-y\\right)', -1],
    ['\\left(x+1\\right)\\left(x-1\\right)', 3],
  ])('z = %s', (latex, expected) => {
    expect(zAt(latex)).toBeCloseTo(expected, 12);
  });

  it.each([
    ['x^2+y^2+z^2=16', 'implicit'],
    ['z=\\sin x', 'explicit'],
    ['\\left(\\cos t,\\sin t,\\frac{t}{5}\\right)', 'curve'],
    ['F=\\left(-y,x,0\\right)', 'field'],
    ['w=\\left\\langle1,0,2\\right\\rangle', 'vector'],
    ['a_{1}=3', 'parameter'],
    ['\\theta=\\frac{\\pi}{4}', 'parameter'],
    ['', 'empty'],
  ])('%s → %s', (latex, kind) => {
    expect(classify(text(latex)).kind).toBe(kind);
  });

  it('yarım yazılmış ifadeler hata verir, çökmez', () => {
    for (const latex of ['z=', '\\frac{x}{}', '\\sqrt{}', '\\placeholder{}', 'x\\ne1', '\\infty']) {
      expect(classify(text(latex)).kind).toBe('error');
    }
  });
});

describe('anahtar kelimeler', () => {
  it.each([
    ['segment(p,q)', 'segment(p,q)'],
    ['\\operatorname{segment}\\left(p,q\\right)', 'segment (p,q)'],
    ['vector\\left(\\left(1,2,3\\right),q\\right)', 'vector((1,2,3),q)'],
    // Tamamlanmamış kelime birleştirilmez: s·e·g çarpımı olarak kalır
    ['seg', 's e g'],
  ])('%s → %s', (latex, expected) => {
    expect(text(latex)).toBe(expected);
  });

  it('MathLive çıktısı sınıflandırılır', () => {
    expect(classify(text('segment\\left(p,q\\right)')).kind).toBe('segment');
    expect(classify(text('w=vector\\left(A,B\\right)')).kind).toBe('vector');
  });
});
