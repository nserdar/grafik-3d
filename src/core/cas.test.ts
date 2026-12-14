import { describe, expect, it } from 'vitest';
import { analyze } from '../state/analyze.ts';
import { casCapable, casOps, casRequest, casRow, cleanCasLatex, type CasOp } from './cas.ts';
import { runCasSync } from './casEngine.ts';
import { compile } from './compile.ts';
import { toMathJson } from './mathjson.ts';
import { parseExpression } from './normalize.ts';

const entryOf = (latex: string) => {
  const e = analyze(latex).entry;
  if (!casCapable(e)) throw new Error(`CAS dışı: ${latex}`);
  return e;
};

/** İşlemi çalıştırıp eklenecek satırları döndürür. */
function rows(latex: string, op: CasOp, v: string): string[] {
  const entry = entryOf(latex);
  const req = casRequest(entry, op, v)!;
  const r = runCasSync(req);
  if (!r.ok) throw new Error(`${latex} ${op}: ${r.reason}`);
  return r.latex.map((l) => casRow(entry, op, v, l));
}

/** Satırın sağ yanı (açık yüzey) x, y'de sayısal. */
function rhs(row: string) {
  const e = analyze(row).entry;
  if (e.kind !== 'explicit') throw new Error(`açık yüzey değil: ${row} (${e.kind})`);
  const f = compile(e.expr, ['x', 'y', 'z']);
  return (x: number, y: number, z = 0) => f(x, y, z, {});
}

const pts = [
  [0.3, 0.7],
  [1.1, -0.4],
  [-0.8, 1.3],
] as const;

describe('MathJSON çevirisi', () => {
  it('işleçler, fonksiyonlar ve sabitler', () => {
    const j = (s: string) => toMathJson(entryOf(`z=${s}`).expr);
    expect(j('x^2 + 3')).toEqual(['Add', ['Power', 'x', 2], 3]);
    expect(j('\\sin(x) \\ln(y)')).toEqual(['Multiply', ['Sin', 'x'], ['Ln', 'y']]);
    expect(j('\\pi e')).toEqual(['Multiply', 'Pi', 'ExponentialE']);
    expect(j('\\sqrt[3]{x}')).toEqual(['Root', 'x', 3]);
    expect(() => toMathJson(parseExpression('x > 0 and y < 1'))).toThrow();
  });

  it('CE LaTeX temizliği', () => {
    expect(cleanCasLatex('\\exponentialE^{x}\\times y')).toBe('e^{x}\\cdot y');
    expect(cleanCasLatex('2\\imaginaryI')).toBeNull();
  });
});

describe('sembolik işlemler (Compute Engine)', () => {
  it('integral: türevi asıl fonksiyonu verir', () => {
    for (const [src, f] of [
      ['z=x\\sin x', (x: number) => x * Math.sin(x)],
      ['z=e^{x}\\cos x', (x: number) => Math.exp(x) * Math.cos(x)],
      ['z=\\frac{1}{1+x^2}+y', (x: number, y: number) => 1 / (1 + x * x) + y],
    ] as const) {
      const [row] = rows(src, 'integrate', 'x');
      const F = rhs(row!);
      for (const [x, y] of pts) {
        const h = 1e-5;
        expect((F(x + h, y) - F(x - h, y)) / (2 * h), `${src} → ${row}`).toBeCloseTo(f(x, y), 5);
      }
    }
  });

  it('türev, açma, çarpanlara ayırma, sadeleştirme: değer korunur ya da beklenen sonuç', () => {
    const [d] = rows('z=x^2\\sin(xy)', 'derivative', 'x');
    for (const [x, y] of pts)
      expect(rhs(d!)(x, y)).toBeCloseTo(2 * x * Math.sin(x * y) + x * x * y * Math.cos(x * y), 9);
    const [e] = rows('z=(x+y)^3', 'expand', 'x');
    expect(e).not.toMatch(/\^\{?3\}?\s*$/);
    for (const [x, y] of pts) expect(rhs(e!)(x, y)).toBeCloseTo((x + y) ** 3, 9);
    const [fa] = rows('z=x^3-x', 'factor', 'x');
    expect(fa).toMatch(/\(x-1\)|\(-1\+x\)/);
    expect(rows('z=\\sin^2x+\\cos^2x', 'simplify', 'x')).toEqual(['z=1']);
  });

  it('çözme: örtük küre z için iki açık yarı küre; açık yüzey x için', () => {
    const sols = rows('x^2+y^2+z^2=4', 'solve', 'z');
    expect(sols).toHaveLength(2);
    const vals = sols.map((s) => rhs(s)(0.5, 0.5)).sort((a, b) => a - b);
    expect(vals[0]).toBeCloseTo(-Math.sqrt(3.5), 9);
    expect(vals[1]).toBeCloseTo(Math.sqrt(3.5), 9);
    const [xs] = rows('z=2x+y', 'solve', 'x');
    expect(analyze(xs!).entry.kind).toBe('explicit');
  });

  it('örtük yüzeyde integral seçeneği yok; çözülemeyen integral bildirilir', () => {
    expect(casOps(entryOf('x^2+y^2=1'))).not.toContain('integrate');
    const r = runCasSync(casRequest(entryOf('z=e^{x^2}\\sin(x^3)'), 'integrate', 'x')!);
    expect(r.ok).toBe(false);
  });
});
