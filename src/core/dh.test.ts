import { describe, expect, it } from 'vitest';
import { compile, type Params } from './compile.ts';
import {
  chain,
  convertTable,
  dhSteps,
  linkTransform,
  maxDifference,
  partialChain,
  tableConvention,
  type DhConvention,
  type DhRow,
} from './dh.ts';
import { multiply, rotation, translation } from './frames.ts';
import { parseExpression } from './normalize.ts';
import { preprocess } from './text.ts';

const value = (text: string, p: Params) => compile(parseExpression(preprocess(text)), [])(p);
const isZero = (text: string) => value(text, {}) === 0 && !/[a-z]/i.test(text.replace(/pi/g, ''));
const numeric = (rows: readonly DhRow[], p: Params) =>
  rows.map((r) => ({
    theta: value(r.theta, p),
    d: value(r.d, p),
    a: value(r.a, p),
    alpha: value(r.alpha, p),
    convention: r.convention,
  }));
const T0n = (rows: readonly DhRow[], p: Params) => chain(numeric(rows, p)).at(-1)!;

const row = (
  theta: string,
  d: string,
  a: string,
  alpha: string,
  joint: DhRow['joint'] = 'R',
  convention: DhConvention = 'std',
): DhRow => ({ theta, d, a, alpha, joint, convention });

/** Puma 560 benzeri standart tablo (q₁…q₆ değişken). */
const PUMA: DhRow[] = [
  row('q_1', '0', '0', 'pi/2'),
  row('q_2', '0', '0.4318', '0'),
  row('q_3', '0.15', '0.0203', '-pi/2'),
  row('q_4', '0.4318', '0', 'pi/2'),
  row('q_5', '0', '0', '-pi/2'),
  row('q_6', '0', '0', '0'),
];

describe('DH dönüşümleri', () => {
  it('standart A = Rz Tz Tx Rx, modifiye A = Rx Tx Rz Tz', () => {
    const r = { theta: 0.3, d: 0.5, a: 0.7, alpha: -1.1 };
    const std = [
      rotation('z', 0.3),
      translation(0, 0, 0.5),
      translation(0.7, 0, 0),
      rotation('x', -1.1),
    ].reduce(multiply);
    expect(maxDifference(linkTransform({ ...r, convention: 'std' }), std)).toBeLessThan(1e-14);
    const mdh = [
      rotation('x', -1.1),
      translation(0.7, 0, 0),
      rotation('z', 0.3),
      translation(0, 0, 0.5),
    ].reduce(multiply);
    expect(maxDifference(linkTransform({ ...r, convention: 'mdh' }), mdh)).toBeLessThan(1e-14);
  });

  it('düzlemsel 2R: uç (cos q₁ + cos(q₁+q₂), sin q₁ + sin(q₁+q₂))', () => {
    const rows = [row('q_1', '0', '1', '0'), row('q_2', '0', '1', '0')];
    const T = T0n(rows, { q_1: 0.4, q_2: 0.9 });
    expect(T[3]).toBeCloseTo(Math.cos(0.4) + Math.cos(1.3), 12);
    expect(T[7]).toBeCloseTo(Math.sin(0.4) + Math.sin(1.3), 12);
  });
});

describe('DH ↔ MDH dönüştürücü', () => {
  const qs = [
    { q_1: 0.1, q_2: -0.7, q_3: 1.3, q_4: 0.4, q_5: -1.9, q_6: 2.2 },
    { q_1: -2.4, q_2: 0.9, q_3: -0.2, q_4: 3.0, q_5: 0.6, q_6: -1.1 },
  ];

  it('Puma DH → MDH → DH: T₀ₙ her q için aynı; takım satırı yalnızca gerekirse', () => {
    const mdh = convertTable(PUMA, 'mdh', isZero);
    expect(tableConvention(mdh)).toBe('mdh');
    expect(mdh.filter((r) => r.joint === 'R')).toHaveLength(6);
    // Craig: α_{i−1}, a_{i−1} bir satır kayar
    expect(mdh[1]).toMatchObject({ alpha: 'pi/2', theta: 'q_2' });
    expect(mdh[2]).toMatchObject({ a: '0.4318', theta: 'q_3', d: '0.15' });
    const back = convertTable(mdh, 'std', isZero);
    for (const p of qs) {
      expect(maxDifference(T0n(PUMA, p), T0n(mdh, p))).toBeLessThan(1e-12);
      expect(maxDifference(T0n(PUMA, p), T0n(back, p))).toBeLessThan(1e-12);
    }
  });

  it('2R düzlemsel → MDH: son a için sabit takım satırı', () => {
    const rows = [row('q_1', '0', '1', '0'), row('q_2', '0', '1', '0')];
    const mdh = convertTable(rows, 'mdh', isZero);
    expect(mdh).toHaveLength(3);
    expect(mdh[2]).toMatchObject({ a: '1', joint: 'F' });
    expect(maxDifference(T0n(rows, qs[0]!), T0n(mdh, qs[0]!))).toBeLessThan(1e-12);
  });

  it('karışık tablo ve prizmatik eklem (SCARA benzeri)', () => {
    const rows = [
      row('q_1', '0.4', '0.35', '0'),
      row('q_2', '0', '0.25', 'pi', 'R', 'mdh'),
      row('0', 'q_3', '0', '0', 'P'),
      row('q_4', '0.1', '0', '0', 'R', 'mdh'),
    ];
    expect(tableConvention(rows)).toBeNull();
    for (const target of ['std', 'mdh'] as const) {
      const out = convertTable(rows, target, isZero);
      expect(tableConvention(out)).toBe(target);
      expect(out.filter((r) => r.joint === 'P')).toHaveLength(1);
      for (const p of qs) expect(maxDifference(T0n(rows, p), T0n(out, p))).toBeLessThan(1e-12);
    }
  });
});

describe('adım adım DH', () => {
  const rows = numeric(PUMA.slice(0, 3), { q_1: 0.7, q_2: -0.4, q_3: 1.1 });

  it('adım sırası: DH θ → d → a → α, MDH α → a → θ → d', () => {
    expect(dhSteps(['std', 'mdh']).map((s) => `${s.row}${s.cell}`)).toEqual([
      '0theta',
      '0d',
      '0a',
      '0alpha',
      '1alpha',
      '1a',
      '1theta',
      '1d',
    ]);
  });

  it('tam sayılarda hareketteki çerçeve zincirin çerçevesine oturur; t = 4n uç', () => {
    const frames = chain(rows);
    for (let i = 0; i <= rows.length; i++) {
      const p = partialChain(rows, 4 * i);
      expect(maxDifference(p.moving, frames[i]!)).toBeLessThan(1e-12);
      expect(p.done).toHaveLength(Math.min(i, rows.length - 1) + 1);
    }
  });

  it('kesir: θ adımının yarısında dönme yarı açı, ötelemede yarı yol', () => {
    const half = partialChain(rows, 0.5);
    expect(half.step).toBe(0);
    expect(half.fraction).toBeCloseTo(0.5, 12);
    expect(maxDifference(half.moving, rotation('z', 0.35))).toBeLessThan(1e-12);
    // 2. satırın a adımı (step 6) yarıda: T₀₁·Rz(q₂)·Tz(0)·Tx(a₂/2)
    const mid = partialChain(rows, 6.5);
    const expected = [rotation('z', -0.4), translation(0.4318 / 2, 0, 0)].reduce(
      multiply,
      chain(rows)[1]!,
    );
    expect(maxDifference(mid.moving, expected)).toBeLessThan(1e-12);
  });

  it('sınırlar kırpılır', () => {
    expect(maxDifference(partialChain(rows, -3).moving, chain(rows)[0]!)).toBe(0);
    expect(maxDifference(partialChain(rows, 99).moving, chain(rows).at(-1)!)).toBeLessThan(1e-12);
  });
});
