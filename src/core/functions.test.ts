import { describe, expect, it } from 'vitest';
import { classify, type Entry } from './classify.ts';
import { compile } from './compile.ts';
import { expandFunctions, isSurfaceFunction } from './functions.ts';
import { resolveParams } from './params.ts';

/** Satırları "r0", "r1"… kimlikleriyle sınıflandırır, fonksiyonları açar, parametreleri çözer. */
function resolve(...lines: string[]) {
  const raw = lines.map((text, i) => ({ id: `r${i}`, entry: classify(text) }));
  const expanded = expandFunctions(raw);
  const params = resolveParams(raw.map(({ id }) => ({ id, entry: expanded.entries[id]! })));
  return {
    entries: expanded.entries,
    issues: { ...params.issues, ...expanded.issues },
    values: params.values,
  };
}

/** Açık yüzeyi (x, y) = (2, 3) noktasında değerlendirir. */
function zAt(entry: Entry | undefined, params: Record<string, number> = {}) {
  if (entry?.kind !== 'explicit') throw new Error(entry?.kind);
  return compile(entry.expr, ['x', 'y'])(2, 3, params);
}

describe('fonksiyon tanımı (sınıflandırma)', () => {
  it.each([
    ['f(x, y) = x^2 + y^2', 'function'],
    ['g(t) = sin(t) + a', 'function'],
    ['h(s) = s^2', 'function'], // argüman koordinat olmak zorunda değil
    ['r(t) = (cos(t), sin(t), t)', 'curve'],
    ['S(u, v) = (u, v, u v)', 'surface'],
    ['a(x + 1) = 3', 'implicit'], // argüman tek ad değil: çarpım
    ['x(y + 1) = 3', 'implicit'], // x fonksiyon olamaz
    ['sin(x) = y', 'implicit'], // yerleşik fonksiyon tanımlanamaz
  ])('%s → %s', (text, kind) => {
    expect(classify(text).kind).toBe(kind);
  });

  it('gövde kendi argümanları dışında değişken kullanamaz', () => {
    const e = classify('f(x) = x + y');
    expect(e.kind === 'error' && e.issue).toEqual({ code: 'unexpected-variable', detail: 'y' });
  });

  it('vektör değerli fonksiyon yalnızca r(t) ve S(u,v) biçiminde', () => {
    const e = classify('F(x, y) = (x, y, 0)');
    expect(e.kind === 'error' && e.issue.code).toBe('unsupported');
  });

  it('argümanlar ve deps', () => {
    const e = classify('g(t) = a t + b');
    expect(e).toMatchObject({ kind: 'function', name: 'g', args: ['t'], deps: ['a', 'b'] });
  });
});

describe('expandFunctions', () => {
  it('z = f(x, y): gövde yerine konur', () => {
    const r = resolve('f(x, y) = x^2 + y^2', 'z = f(x, y)');
    expect(zAt(r.entries.r1)).toBe(13);
    expect(r.issues).toEqual({});
  });

  it('argümanlar ifadeyle: f(x + 1, 2y) parantezle yerleştirilir', () => {
    const r = resolve('f(x, y) = x^2 - y', 'z = f(x + 1, 2y)');
    expect(zAt(r.entries.r1)).toBe(9 - 6);
  });

  it('iç içe fonksiyonlar ve gövdedeki parametre', () => {
    const r = resolve('f(s) = a s^2', 'g(s) = f(s) + 1', 'z = g(x) + g(y)', 'a = 2');
    expect(r.entries.r2).toMatchObject({ kind: 'explicit', deps: ['a'] });
    expect(zAt(r.entries.r2, r.values)).toBe(2 * 4 + 1 + 2 * 9 + 1);
  });

  it('tanımsız tek argümanlı çağrı çarpımdır: a(x + 1) → a·(x + 1)', () => {
    const r = resolve('z = a(x + 1)');
    expect(r.entries.r0).toMatchObject({ kind: 'explicit', deps: ['a'] });
    expect(r.issues.r0).toEqual({ code: 'undefined-symbol', detail: 'a' });
    expect(zAt(r.entries.r0, { a: 5 })).toBe(15);
  });

  it('aynı a tanımlı bir fonksiyonsa çağrıdır', () => {
    const r = resolve('a(s) = s^3', 'z = a(x + 1)');
    expect(zAt(r.entries.r1)).toBe(27);
  });

  it('eğri ve parametre içinde çağrı', () => {
    const r = resolve('f(s) = s^2', '(f(t), t, 0)', 'k = f(3)');
    expect(r.entries.r1?.kind).toBe('curve');
    expect(r.values.k).toBe(9);
  });

  it('argüman sayısı uyuşmazlığı', () => {
    const r = resolve('f(x, y) = x y', 'z = f(x)');
    expect(r.issues.r1).toEqual({ code: 'arity', detail: 'f' });
  });

  it('döngüsel tanım: f → g → f', () => {
    const r = resolve('f(s) = g(s) + 1', 'g(s) = f(s)', 'z = f(x)');
    expect(r.issues.r0?.code).toBe('cycle');
    expect(r.issues.r1?.code).toBe('cycle');
    expect(r.issues.r2?.code).toBe('cycle');
  });

  it('kendini çağıran fonksiyon', () => {
    expect(resolve('f(s) = f(s - 1)').issues.r0?.code).toBe('cycle');
  });

  it('tanımsız çok argümanlı çağrı', () => {
    expect(resolve('z = q(x, y)').issues.r0).toEqual({ code: 'unknown-function', detail: 'q' });
  });

  it('fonksiyon, parametre ve nokta aynı adı paylaşamaz', () => {
    const r = resolve('f(x) = x', 'f = 2');
    expect(r.issues.r0?.code).toBe('duplicate-name');
    expect(r.issues.r1?.code).toBe('duplicate-name');
  });

  it('gövdedeki tanımsız parametre fonksiyon satırında da bildirilir', () => {
    const r = resolve('f(x, y) = c x y');
    expect(r.issues.r0).toEqual({ code: 'undefined-symbol', detail: 'c' });
  });

  it('isSurfaceFunction yalnızca (x, y) fonksiyonları', () => {
    expect(isSurfaceFunction(classify('f(x, y) = x y'))).toBe(true);
    expect(isSurfaceFunction(classify('f(y, x) = x y'))).toBe(false);
    expect(isSurfaceFunction(classify('g(t) = t'))).toBe(false);
  });
});
