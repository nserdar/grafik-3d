import { describe, expect, it } from 'vitest';
import { classify } from './classify.ts';
import { compile } from './compile.ts';
import { expandFunctions } from './functions.ts';
import { coulombPotential } from './charges.ts';

const XYZ = ['x', 'y', 'z'] as const;
const expand = (...lines: string[]) =>
  expandFunctions(lines.map((text, i) => ({ id: `r${i}`, entry: classify(text) })));

describe('charges', () => {
  it('tek yük: E = q r/|r|³; adlı nokta ve parametre', () => {
    const r = expand('A = (1, 0, 0)', 'E = charges(A, q)');
    const e = r.entries.r1!;
    if (e.kind !== 'field') throw new Error(e.kind);
    expect(e.deps).toEqual(['q']);
    const f = e.comps.map((c) => compile(c, XYZ));
    // (3, 0, 0) noktasında: q (2, 0, 0)/8 = q/4
    expect(f[0]!(3, 0, 0, { q: 2 })).toBeCloseTo(0.5, 12);
    expect(f[1]!(3, 0, 0, { q: 2 })).toBeCloseTo(0, 12);
    expect(e.sources).toHaveLength(1);
    expect(compile(coulombPotential(e.sources!), XYZ)(3, 0, 0, { q: 2 })).toBeCloseTo(1, 12);
  });

  it('dipol (üçlülerle): ortada alan −x yönünde değil +x yönünde (artıdan eksiye)', () => {
    const e = expand('E = charges((-1, 0, 0), 1, (1, 0, 0), -1)').entries.r0!;
    if (e.kind !== 'field') throw new Error(e.kind);
    expect(compile(e.comps[0], XYZ)(0, 0, 0, {})).toBeCloseTo(2, 12);
  });

  it('hatalar: tek sayıda argüman, nokta olmayan ad, değişkenli yük', () => {
    expect(classify('E = charges(A)')).toMatchObject({ issue: { code: 'arity' } });
    expect(expand('E = charges(B, 1)').issues.r0).toMatchObject({
      code: 'invalid-point',
      detail: 'B',
    });
    expect(classify('E = charges((0,0,0), x)')).toMatchObject({
      issue: { code: 'unexpected-variable' },
    });
  });
});
