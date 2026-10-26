import { convertLatexToAsciiMath } from 'mathlive/ssr';
import { describe, expect, it } from 'vitest';
import { classify, type Entry } from './classify.ts';
import { compile } from './compile.ts';
import { expandFunctions } from './functions.ts';
import { latexToText } from './latex.ts';

const XYZ = ['x', 'y', 'z'] as const;
const P: [number, number, number] = [0.7, -1.3, 2.1];

/** Satırları sınıflandırır ve açar; kimlikler "r0", "r1"… */
function expand(...lines: string[]) {
  const raw = lines.map((text, i) => ({ id: `r${i}`, entry: classify(text) }));
  return expandFunctions(raw);
}

/** Alanın bileşenlerini P noktasında değerlendirir. */
function fieldAt(e: Entry | undefined) {
  if (e?.kind !== 'field') throw new Error(e?.kind === 'error' ? e.issue.code : e?.kind);
  return e.comps.map((c) => compile(c, XYZ)(...P, {}));
}

/** Örtük yüzeyin sol − sağ ifadesini P noktasında değerlendirir. */
function implicitAt(e: Entry | undefined) {
  if (e?.kind !== 'implicit') throw new Error(e?.kind === 'error' ? e.issue.code : e?.kind);
  return compile(e.expr, XYZ)(...P, {});
}

const [x, y, z] = P;
const close = (a: number[], b: number[]) => a.forEach((v, i) => expect(v).toBeCloseTo(b[i]!, 10));

describe('grad', () => {
  it('grad(x^2 + y^2 + z^2) = 2(x, y, z)', () => {
    close(fieldAt(expand('grad(x^2 + y^2 + z^2)').entries.r0), [2 * x, 2 * y, 2 * z]);
  });

  it('adlı fonksiyonun gradyanı: G = grad f', () => {
    const r = expand('f(x, y, z) = x y z', 'G = grad(f)');
    close(fieldAt(r.entries.r1), [y * z, x * z, x * y]);
  });

  it('iki değişkenli fonksiyon: ∂/∂z = 0', () => {
    const r = expand('f(x, y) = sin(x) y', 'grad(f)');
    close(fieldAt(r.entries.r1), [Math.cos(x) * y, Math.sin(x), 0]);
  });
});

describe('div ve curl', () => {
  it('div F', () => {
    const r = expand('F = (x^2, x y, z^3)', 'div(F) = 0');
    expect(implicitAt(r.entries.r1)).toBeCloseTo(2 * x + x + 3 * z ** 2, 10);
  });

  it('curl F', () => {
    const r = expand('F = (-y, x, x z)', 'curl(F)');
    close(fieldAt(r.entries.r1), [0, -z, 2]);
  });

  it('div(grad f) = Laplasyen', () => {
    const r = expand('f(x, y, z) = x^2 y + z^3', 'div(grad(f)) = 0');
    expect(implicitAt(r.entries.r1)).toBeCloseTo(2 * y + 6 * z, 10);
  });

  it('div(curl F) = 0 ve curl(grad f) = 0', () => {
    const r = expand(
      'F = (sin(y z), x^2 z, exp(x y))',
      'f(x, y, z) = x^2 sin(y) z',
      'div(curl(F)) = 0',
      'curl(grad(f))',
    );
    expect(implicitAt(r.entries.r2)).toBeCloseTo(0, 10);
    close(fieldAt(r.entries.r3), [0, 0, 0]);
  });

  it('bileşimden alan: H = curl F; div H', () => {
    const r = expand('F = (y, z, x)', 'H = curl(F)', 'div(H) = 1');
    close(fieldAt(r.entries.r1), [-1, -1, -1]);
    expect(implicitAt(r.entries.r2)).toBeCloseTo(-1, 10);
  });
});

describe('LaTeX girdisi (MathLive)', () => {
  const text = (latex: string) => latexToText(latex, convertLatexToAsciiMath);

  it.each([
    ['\\nabla\\left(x^2+y^2+z^2\\right)', 'field'],
    ['\\nabla\\times\\vec{F}', 'field'],
    ['\\nabla\\cdot\\vec{F}=0', 'implicit'],
  ])('%s → %s', (latex, kind) => {
    const r = expand('F = (-y, x, z)', text(latex));
    expect(r.entries.r1?.kind).toBe(kind);
  });

  it('∇·F değeri', () => {
    const r = expand('F = (x, y, z^2)', text('\\nabla\\cdot\\vec{F}=0'));
    expect(implicitAt(r.entries.r1)).toBeCloseTo(2 + 2 * z, 10);
  });
});

describe('hatalar', () => {
  it.each([
    [['div(g) = 0'], 'not-a-field'], // tanımsız ad
    [['f(x, y) = x y', 'div(f) = 0'], 'not-a-field'], // fonksiyon alan değil
    [['F = (x, y, z)', 'z = grad(F)'], 'vector-in-scalar'],
    [['z = grad(x y) + 1'], 'vector-in-scalar'],
    [['F = curl(F)'], 'cycle'],
  ])('%j → %s', (lines, code) => {
    const r = expand(...lines);
    const id = `r${lines.length - 1}`;
    const e = r.entries[id];
    const issue = r.issues[id] ?? (e?.kind === 'error' ? e.issue : undefined);
    expect(issue?.code).toBe(code);
  });
});

describe('iç içe ∇ (MathLive)', () => {
  const text = (latex: string) => latexToText(latex, convertLatexToAsciiMath);

  it.each(['\\nabla\\cdot\\nabla f=0', '\\nabla\\cdot\\left(\\nabla f\\right)=0'])(
    '%s',
    (latex) => {
      const r = expand('f(x, y, z) = x^2 y + z^3', text(latex));
      expect(implicitAt(r.entries.r1)).toBeCloseTo(2 * y + 6 * z, 10);
    },
  );
});
