import { describe, expect, it } from 'vitest';
import { bindDual, toDualSource } from './dual.ts';
import { parseExpression } from './normalize.ts';
import {
  explicitProbe,
  implicitProbe,
  normalizeAngle,
  projectToImplicit,
  tangentPlaneLatex,
} from './probe.ts';
import { preprocess } from './text.ts';

const parse = (s: string) => parseExpression(preprocess(s));
const dual2 = (s: string) => {
  const f = bindDual(toDualSource(parse(s), ['x', 'y'], ['x', 'y'], 1), {});
  return (x: number, y: number, out: Float64Array) => f(x, y, out);
};
const dual3 = (s: string) => {
  const f = bindDual(toDualSource(parse(s), ['x', 'y', 'z'], ['x', 'y', 'z'], 1), {});
  return (x: number, y: number, z: number, out: Float64Array) => f(x, y, z, out);
};

describe('açık yüzey probu', () => {
  it('z = x² − y² (1, 2) noktasında', () => {
    const p = explicitProbe(dual2('x^2 - y^2'), 1, 2, 0)!;
    expect(p.point).toEqual([1, 2, -3]);
    expect(p.gradient).toEqual([2, -4]);
    expect(p.slope).toBeCloseTo(2); // u = (1, 0)
    const n = Math.hypot(2, 4, 1);
    p.normal.forEach((c, i) => expect(c).toBeCloseTo([-2 / n, 4 / n, 1 / n][i]!));
  });

  it('yönlü türev: en büyük eğim gradyan yönünde, dik yönde sıfır', () => {
    const f = dual2('x^2 + 3y');
    const [gx, gy] = explicitProbe(f, 1, 0, 0)!.gradient;
    const along = explicitProbe(f, 1, 0, Math.atan2(gy, gx))!;
    expect(along.slope).toBeCloseTo(Math.hypot(gx, gy));
    expect(explicitProbe(f, 1, 0, Math.atan2(gy, gx) + Math.PI / 2)!.slope).toBeCloseTo(0);
  });

  it('tanım dışı nokta: null', () => {
    expect(explicitProbe(dual2('sqrt(1 - x^2 - y^2)'), 2, 0, 0)).toBeNull();
  });
});

describe('örtük yüzey probu', () => {
  const sphere = dual3('x^2 + y^2 + z^2 - 9');

  it('kürede normal dışa bakar', () => {
    const p = implicitProbe(sphere, [0, 0, 3])!;
    expect(p.gradient).toEqual([0, 0, 6]);
    expect(p.normal).toEqual([0, 0, 1]);
  });

  it('yakın nokta yüzeye izdüşer', () => {
    const q = projectToImplicit(sphere, [1, 1, 2.6], 1)!;
    expect(Math.hypot(...q)).toBeCloseTo(3, 10);
  });

  it('çok uzağa kayacaksa ya da gradyan sıfırsa null', () => {
    expect(projectToImplicit(sphere, [0, 0, 0.001], 0.5)).toBeNull();
    expect(projectToImplicit(dual3('x^2 + y^2 + z^2'), [0, 0, 0], 1)).toBeNull();
  });
});

it('normalizeAngle', () => {
  expect(normalizeAngle(-Math.PI / 2)).toBeCloseTo((3 * Math.PI) / 2);
  expect(normalizeAngle(5 * Math.PI)).toBeCloseTo(Math.PI);
});

describe('teğet düzlem denklemi', () => {
  it('açık yüzey', () => {
    expect(tangentPlaneLatex(explicitProbe(dual2('x^2 - y^2'), 1, 2, 0)!)).toBe(
      'z=-3+2\\left(x-1\\right)-4\\left(y-2\\right)',
    );
    // Başlangıç noktası: sabit sıfır ve merkez sıfır sadeleşir
    expect(tangentPlaneLatex(explicitProbe(dual2('x + 2y'), 0, 0, 0)!)).toBe('z=x+2y');
    expect(tangentPlaneLatex(explicitProbe(dual2('3'), 1, 1, 0)!)).toBe('z=3');
  });

  it('örtük yüzey', () => {
    expect(tangentPlaneLatex(implicitProbe(dual3('x^2 + y^2 + z^2 - 9'), [0, 0, 3])!)).toBe(
      '6\\left(z-3\\right)=0',
    );
    expect(tangentPlaneLatex(implicitProbe(dual3('x^2 + y^2 + z^2 - 2'), [-1, 1, 0])!)).toBe(
      '-2\\left(x+1\\right)+2\\left(y-1\\right)=0',
    );
  });
});
