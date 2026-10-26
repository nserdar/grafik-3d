import { convertLatexToAsciiMath } from 'mathlive/ssr';
import { describe, expect, it } from 'vitest';
import { DEFAULT_BOUNDS } from './bounds.ts';
import { classify, type Entry } from './classify.ts';
import { compile } from './compile.ts';
import { latexToText } from './latex.ts';
import { jobFromEntry, runJob } from '../geometry/jobs.ts';
import { extractRestrictions, preprocess, rewritePiecewise } from './text.ts';

/** Açık yüzeyi (x, y) noktasında değerlendirir. */
function zAt(e: Entry, x: number, y = 0, params: Record<string, number> = {}) {
  if (e.kind !== 'explicit') throw new Error(e.kind === 'error' ? e.issue.code : e.kind);
  return compile(e.expr, ['x', 'y'])(x, y, params);
}

const z = (text: string) => classify(text);

describe('metin dönüşümleri', () => {
  it.each([
    ['{x>0: x^2, -x}', 'piecewise((x>0),(x^2),(-x))'],
    ['{x<0: 1, x<1: 2, 3}', 'piecewise((x<0),(1),(x<1),(2),(3))'],
    ['{x>0: 1}', 'piecewise((x>0),(1))'],
    ['{x>0: {y>0: 1, 2}, 3}', 'piecewise((x>0),(piecewise((y>0),(1),(2))),(3))'],
    ['2 + {x>0: max(x, 1), 0}', '2 + piecewise((x>0),(max(x, 1)),(0))'],
  ])('%s → %s', (input, expected) => {
    expect(rewritePiecewise(input)).toBe(expected);
  });

  it('ortadaki iki noktasız grup kısıttır, desteklenmez', () => {
    expect(rewritePiecewise('x^2 {x>0} + 1')).toBeNull();
    expect(rewritePiecewise('{x>0, y>0}')).toBeNull();
  });

  it('satır sonu kısıtları ayrılır; parçalı ifade kısıt sayılmaz', () => {
    expect(extractRestrictions('z = x^2 {0<x<2} {y>0}')).toEqual({
      body: 'z = x^2',
      conditions: ['0<x<2', 'y>0'],
    });
    expect(extractRestrictions('z = {x>0: 1, 2}')).toEqual({
      body: 'z = {x>0: 1, 2}',
      conditions: [],
    });
  });

  it('MathLive işaretleri', () => {
    expect(preprocess('z=x^2\\{0≤x≤2\\}')).toBe('z=x^2{0<=x<=2}');
    expect(preprocess('x≥1, x≠2')).toBe('x>=1, x!=2');
  });
});

describe('parçalı ifadeler', () => {
  it('iki dal', () => {
    const e = z('z = {x>0: x^2, -x}');
    expect(zAt(e, 2)).toBe(4);
    expect(zAt(e, -3)).toBe(3);
  });

  it('çok dal, ilk sağlanan kazanır', () => {
    const e = z('z = {x<0: 1, x<1: 2, 3}');
    expect([zAt(e, -5), zAt(e, 0.5), zAt(e, 7)]).toEqual([1, 2, 3]);
  });

  it('varsayılan yoksa koşul dışı NaN', () => {
    const e = z('z = {x>0: 1}');
    expect(zAt(e, 1)).toBe(1);
    expect(zAt(e, -1)).toBeNaN();
  });

  it('<=, !=, and, or, not ve zincir', () => {
    expect(zAt(z('z = {x<=1: 1, 0}'), 1)).toBe(1);
    expect(zAt(z('z = {x != 1: 1, 0}'), 1)).toBe(0);
    const and = z('z = {x>0 and y>0: 1, 0}');
    expect([zAt(and, 1, 1), zAt(and, 1, -1)]).toEqual([1, 0]);
    expect(zAt(z('z = {x<0 or y<0: 1, 0}'), 1, -1)).toBe(1);
    expect(zAt(z('z = {not (x>0): 1, 0}'), -1)).toBe(1);
    const chain = z('z = {0 < x < 2: 1, 0}');
    expect([zAt(chain, 1), zAt(chain, 2), zAt(chain, -1)]).toEqual([1, 0, 0]);
  });

  it('iç içe', () => {
    const e = z('z = {x>0: {y>0: 1, 2}, 3}');
    expect([zAt(e, 1, 1), zAt(e, 1, -1), zAt(e, -1, 1)]).toEqual([1, 2, 3]);
  });

  it('koşuldaki parametre deps’e girer', () => {
    expect(z('z = {x < a: 1, 0}')).toMatchObject({ kind: 'explicit', deps: ['a'] });
  });
});

describe('kısıtlar', () => {
  it('açık yüzey: dışarısı NaN; birden çok kısıt "ve" anlamında', () => {
    const e = z('z = 1 {0<x<2} {y>0}');
    expect(zAt(e, 1, 1)).toBe(1);
    expect(zAt(e, 3, 1)).toBeNaN();
    expect(zAt(e, 1, -1)).toBeNaN();
  });

  it('açık yüzeyde eksenin kendisi: z = x² {z < 4}', () => {
    const e = z('z = x^2 {z < 4}');
    expect(zAt(e, 1)).toBe(1);
    expect(zAt(e, 3)).toBeNaN();
  });

  it('örtük yüzey: üst yarım küre', () => {
    const e = z('x^2 + y^2 + z^2 = 9 {z > 0}');
    if (e.kind !== 'implicit') throw new Error(e.kind);
    const f = compile(e.expr, ['x', 'y', 'z']);
    expect(f(0, 0, 3, {})).toBe(0);
    expect(f(0, 0, -3, {})).toBeNaN();
  });

  it('eğri ve yüzey kendi değişkenleriyle', () => {
    const c = z('(t, 0, 0) {t < 1}');
    if (c.kind !== 'curve') throw new Error(c.kind);
    expect(compile(c.comps[0], ['t'])(2, {})).toBeNaN();
    expect(z('(u, v, u v) {u^2 + v^2 < 1}').kind).toBe('surface');
  });

  it('fonksiyon tanımına kısıt', () => {
    const e = z('f(x, y) = x + y {x > 0}');
    if (e.kind !== 'function') throw new Error(e.kind);
    expect(compile(e.expr, ['x', 'y'])(-1, 0, {})).toBeNaN();
  });

  it('kısıt yalnızca nesnenin değişkenlerini kullanabilir', () => {
    expect(z('(cos(t), sin(t), t) {x > 0}')).toMatchObject({
      kind: 'error',
      issue: { code: 'unexpected-variable', detail: 'x' },
    });
    expect(z('z = x {t > 0}')).toMatchObject({ issue: { code: 'unexpected-variable' } });
  });

  it.each([
    ['a = 1 {x > 0}', 'unsupported'],
    ['p = (1, 2, 3) {a > 0}', 'unsupported'],
    ['z = x^2 {x>0} + 1', 'misplaced-restriction'],
    ['z = x > 1', 'invalid-condition'],
    ['z = {x: 1, 2}', 'invalid-condition'],
    ['z = x {x}', 'invalid-condition'],
  ])('%s → %s', (text, code) => {
    const e = z(text);
    expect(e.kind === 'error' && e.issue.code).toBe(code);
  });
});

describe('MathLive ve ağ', () => {
  const text = (latex: string) => latexToText(latex, convertLatexToAsciiMath);

  it('klavyeyle yazılan \\lbrace … \\rbrace', () => {
    const e = z(text('z=1\\lbrace y<x\\rbrace'));
    expect(zAt(e, 1, 0)).toBe(1);
    expect(zAt(e, 0, 1)).toBeNaN();
  });

  it('MathLive çıktısı: kısıt ve parçalı ifade', () => {
    expect(zAt(z(text('z=x^2\\left\\{0\\le x\\le2\\right\\}')), 1)).toBe(1);
    expect(zAt(z(text('z=x^2\\left\\{0\\le x\\le2\\right\\}')), 3)).toBeNaN();
    expect(zAt(z(text('z=\\left\\{x>0:x^2,-x\\right\\}')), -2)).toBe(2);
  });

  it('z = 1 {x² + y² < 4}: disk, izdüşüm alanı 4π (sınır ikiye bölmeyle)', () => {
    const job = jobFromEntry(z('z = 1 {x^2 + y^2 < 4}'), DEFAULT_BOUNDS, {})!;
    const m = runJob(job);
    let area = 0;
    for (let t = 0; t < m.indices.length; t += 3) {
      const a = m.indices[t]!;
      const b = m.indices[t + 1]!;
      const c = m.indices[t + 2]!;
      const ax = m.positions[3 * a]!;
      const ay = m.positions[3 * a + 1]!;
      area +=
        Math.abs(
          (m.positions[3 * b]! - ax) * (m.positions[3 * c + 1]! - ay) -
            (m.positions[3 * b + 1]! - ay) * (m.positions[3 * c]! - ax),
        ) / 2;
    }
    expect(area / (4 * Math.PI)).toBeCloseTo(1, 2);
  });
});
