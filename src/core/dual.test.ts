import { describe, expect, it } from 'vitest';
import { compile } from './compile.ts';
import { bindDual, dualSize, hessianIndex, toDualSource } from './dual.ts';
import { math } from './math.ts';
import { parseExpression } from './normalize.ts';
import { preprocess } from './text.ts';

const XYZ = ['x', 'y', 'z'] as const;
const parse = (s: string) => parseExpression(preprocess(s));

/** Deterministik sözde rastgele noktalar [lo, hi]³ içinde. */
function points(count: number, lo = 0.3, hi = 1.2): [number, number, number][] {
  let s = 12345;
  const r = () => {
    s = (s * 1103515245 + 12345) % 2 ** 31;
    return lo + (hi - lo) * (s / 2 ** 31);
  };
  return Array.from({ length: count }, () => [r(), r(), r()]);
}

/** Dual fonksiyonu değerlendirir: [değer, gradyan, Hessian (tam 3×3)]. */
function evalDual(text: string, p: [number, number, number], params = {}, order: 1 | 2 = 2) {
  const f = bindDual(toDualSource(parse(text), XYZ, XYZ, order), params);
  const out = new Float64Array(dualSize(3, order));
  const v = f(...p, out);
  const grad = [out[1]!, out[2]!, out[3]!];
  const hess = XYZ.map((_, i) => XYZ.map((__, j) => out[hessianIndex(3, i, j)]!));
  return { v, grad, hess, out };
}

const close = (a: number, b: number, tol = 1e-9) =>
  expect(Math.abs(a - b)).toBeLessThanOrEqual(tol * (1 + Math.abs(b)));

describe('dual-number AD: sembolik türevle karşılaştırma', () => {
  const cases = [
    'x^2 y + sin(x z)',
    'exp(-(x^2 + y^2)/4) cos(z)',
    'sqrt(x^2 + y^2 + z^2)',
    'log(x^2 + 1) atan(y)',
    'tan(x/3) + cosh(y) - sinh(z)',
    'x^3 - 3 x y^2 + z^4',
    '(x + y)/(1 + z^2)',
    'x^(1/3) + cbrt(y) z',
    'asin(x/2) + acos(y/3)',
    '2^x y',
    'x^y',
    'exp(x y z)',
  ];

  it.each(cases)('%s', (text) => {
    const node = parse(text);
    const first = XYZ.map((v) => compile(math.derivative(node, v), XYZ));
    const second = XYZ.map((a) =>
      XYZ.map((b) => compile(math.derivative(math.derivative(node, a), b), XYZ)),
    );
    const value = compile(node, XYZ);
    for (const p of points(8)) {
      const { v, grad, hess } = evalDual(text, p);
      close(v, value(...p, {}));
      grad.forEach((g, i) => close(g, first[i]!(...p, {}), 1e-8));
      hess.forEach((row, i) => row.forEach((h, j) => close(h, second[i]![j]!(...p, {}), 1e-7)));
    }
  });
});

/** Merkezi farkla gradyan. */
function fdGrad(text: string, p: [number, number, number], h = 1e-6) {
  const f = compile(parse(text), XYZ);
  return XYZ.map((_, i) => {
    const a = [...p] as [number, number, number];
    const b = [...p] as [number, number, number];
    a[i] = a[i]! + h;
    b[i] = b[i]! - h;
    return (f(...a, {}) - f(...b, {})) / (2 * h);
  });
}

describe('dual-number AD: sonlu farkla karşılaştırma (sembolik türevin desteklemediği yapılar)', () => {
  it.each<[string, [number, number, number]]>([
    ['{x > 0: x^2 y, -x y}', [0.7, 1.3, 0]],
    ['{x > 0: x^2 y, -x y}', [-0.7, 1.3, 0]],
    ['|x - y| z', [0.2, 0.9, 1.5]],
    ['min(x, y) + max(y, z)', [0.4, 0.9, 0.5]],
    ['atan2(y, x)', [-1.2, 0.5, 0]],
    ['x^(1/3)', [-8, 0, 0]],
    ['x^(2/3)', [-8, 0, 0]],
    ['nthRoot(x, 3) y', [-2, 3, 0]],
    ['tanh(x) + log10(y) + log2(z)', [0.3, 2, 5]],
    ['sec(x) + csc(y) + cot(z)', [0.4, 1.1, 0.7]],
    ['mod(x, 2) y', [3.3, 1.5, 0]],
    ['log(x, y)', [5, 3, 0]],
    ['{0 < x < 2: x^3, 0} + y^2', [1, 2, 0]],
  ])('%s, %j', (text, p) => {
    const { grad } = evalDual(text, p, {}, 1);
    fdGrad(text, p).forEach((g, i) => close(grad[i]!, g, 1e-5));
  });

  it('koşul dışı: değer NaN', () => {
    expect(evalDual('{x > 0: x}', [-1, 0, 0]).v).toBeNaN();
  });
});

describe('dual-number AD: yapı', () => {
  it('Hessian üst üçgen düzeni', () => {
    expect(dualSize(3, 1)).toBe(4);
    expect(dualSize(3, 2)).toBe(10);
    // [f, gx, gy, gz, Hxx, Hxy, Hxz, Hyy, Hyz, Hzz]
    expect([0, 1, 2].map((j) => hessianIndex(3, 0, j))).toEqual([4, 5, 6]);
    expect(hessianIndex(3, 1, 1)).toBe(7);
    expect(hessianIndex(3, 2, 1)).toBe(8);
    expect(hessianIndex(3, 2, 2)).toBe(9);
  });

  it('parametrelerin türevi yok; değerleri sabitlenir', () => {
    const { v, grad, hess } = evalDual('a x^2 + b y', [2, 3, 0], { a: 5, b: 7 });
    expect(v).toBe(20 + 21);
    expect(grad).toEqual([20, 7, 0]);
    expect(hess[0]![0]).toBe(10);
    expect(hess[1]![1]).toBe(0);
  });

  it('yalnızca seçilen değişkenlere göre türev (u, v; t sabit)', () => {
    const src = toDualSource(parse('u^2 v + t'), ['u', 'v', 't'], ['u', 'v'], 1);
    const out = new Float64Array(dualSize(2, 1));
    bindDual(src, {})(2, 3, 10, out);
    expect([...out]).toEqual([22, 12, 4]);
  });

  it('sıfır türevler kod üretmez (sabit alt ifade)', () => {
    const src = toDualSource(parse('sin(a) + x'), XYZ, XYZ, 2);
    // sin(a) parametreye bağlı: türev yerelleri üretilmez; sin bir kez değer olarak hesaplanır
    expect(src.body.match(/Math\.cos/g)).toBeNull();
  });
});
