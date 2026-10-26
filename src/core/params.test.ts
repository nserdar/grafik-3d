import { describe, expect, it } from 'vitest';
import { classify } from './classify.ts';
import { pickParams, resolveParams } from './params.ts';

/** Satırları "r0", "r1"… kimlikleriyle sınıflandırıp çözer. */
function resolve(...lines: string[]) {
  return resolveParams(lines.map((text, i) => ({ id: `r${i}`, entry: classify(text) })));
}

describe('resolveParams', () => {
  it('sabit ve türetilmiş parametreler, sıradan bağımsız', () => {
    const r = resolve('k = 2a + b', 'a = 3', 'b = pi', 'z = k x');
    expect(r.values).toEqual({ a: 3, b: Math.PI, k: 6 + Math.PI });
    expect(r.issues).toEqual({});
  });

  it('tanımsız ad hem parametrede hem nesnede bildirilir', () => {
    const r = resolve('k = 2q', 'x^2 + y^2 + z^2 = c d');
    expect(r.issues).toEqual({
      r0: { code: 'undefined-symbol', detail: 'q' },
      r1: { code: 'undefined-symbol', detail: 'c,d' },
    });
  });

  it('tanımsız ada bağlı parametre de tanımsız: hata zinciri taşınır', () => {
    const r = resolve('a = q', 'b = 2a', 'z = b');
    expect(r.issues.r0).toEqual({ code: 'undefined-symbol', detail: 'q' });
    expect(r.issues.r1).toEqual({ code: 'undefined-symbol', detail: 'a' });
    expect(r.issues.r2).toEqual({ code: 'undefined-symbol', detail: 'b' });
    expect(r.values).toEqual({});
  });

  it('dairesel bağımlılık: döngüdeki tüm satırlar', () => {
    const r = resolve('a = b + 1', 'b = c', 'c = a', 'd = 5', 'f = a');
    expect(r.issues.r0?.code).toBe('cycle');
    expect(r.issues.r1?.code).toBe('cycle');
    expect(r.issues.r2?.code).toBe('cycle');
    expect(r.issues.r4).toEqual({ code: 'undefined-symbol', detail: 'a' });
    expect(r.values).toEqual({ d: 5 });
  });

  it('kendine bağlı parametre döngüdür', () => {
    expect(resolve('a = a + 1').issues.r0?.code).toBe('cycle');
  });

  it('çift tanım: ikisi de geçersiz, kullananlar tanımsız görür', () => {
    const r = resolve('a = 1', 'a = 2', 'z = a x');
    expect(r.issues.r0).toEqual({ code: 'duplicate-name', detail: 'a' });
    expect(r.issues.r1).toEqual({ code: 'duplicate-name', detail: 'a' });
    expect(r.issues.r2).toEqual({ code: 'undefined-symbol', detail: 'a' });
  });

  it('sayı olmayan değer', () => {
    const r = resolve('a = 1/0', 'b = sqrt(-1)');
    expect(r.issues.r0?.code).toBe('invalid-value');
    expect(r.issues.r1?.code).toBe('invalid-value');
  });

  it('hatalı satırlar ve boş satırlar yok sayılır', () => {
    const r = resolve('', 'z = sin(', 'a = 1');
    expect(r.issues).toEqual({});
    expect(r.values).toEqual({ a: 1 });
  });
});

describe('pickParams', () => {
  it('yalnızca kullanılan parametreleri seçer', () => {
    expect(pickParams({ a: 1, b: 2, c: 3 }, ['c', 'a', 'q'])).toEqual({ c: 3, a: 1 });
  });
});
