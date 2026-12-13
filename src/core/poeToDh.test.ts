import { describe, expect, it } from 'vitest';
import { chain, type DhValues } from './dh.ts';
import type { Mat4 } from './frames.ts';
import { poeRowsToDh, poeToDh, type PoeRow } from './poeToDh.ts';
import { productOfExponentials, type Twist } from './screw.ts';

/** q ile DH zinciri (sayısal): döner θ += q, prizmatik d += q. */
const dhTip = (rows: PoeRow[], q: number[]) => {
  let i = 0;
  const values: DhValues[] = rows.map((r) => {
    const v = { theta: r.theta, d: r.d, a: r.a, alpha: r.alpha, convention: 'std' as const };
    if (r.joint === 'R') v.theta += q[i++]!;
    else if (r.joint === 'P') v.d += q[i++]!;
    return v;
  });
  return chain(values).at(-1)!;
};

const close = (a: Mat4, b: Mat4) => a.forEach((x, k) => expect(x).toBeCloseTo(b[k]!, 9));

// Modern Robotics örnek 4.5'e benzer 3R + rastgele yönelimli eksenler, bir prizmatik
const L1 = 1;
const L2 = 0.7;
const cases: { name: string; S: Twist[]; M: Mat4 }[] = [
  {
    name: 'düzlemsel 3R (MR Örn. 4.1 benzeri)',
    S: [
      [0, 0, 1, 0, 0, 0],
      [0, 0, 1, 0, -L1, 0],
      [0, 0, 1, 0, -(L1 + L2), 0],
    ],
    M: [1, 0, 0, L1 + L2 + 0.3, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1],
  },
  {
    name: 'genel eksenler + prizmatik',
    S: [
      // Döner satırlarda son üçlü eksen üzerindeki nokta (aşağıda v = −ω × q yapılır)
      [0, 1, 0, -0.5, 0, 0.2],
      [1, 0, 0, 0, 0.4, -0.3],
      [0, 0, 0, 0.6, 0, 0.8],
      [0, 0.6, 0.8, 0.1, -0.24, 0.18],
    ],
    M: (() => {
      const c = Math.cos(0.7);
      const s = Math.sin(0.7);
      return [c, 0, s, 0.3, 0, 1, 0, -0.2, -s, 0, c, 1.4, 0, 0, 0, 1];
    })(),
  },
];

/** Döner satırlar (ω, nokta q) → sıfır hatveli vida (ω, −ω × q). */
const revolute = (list: Twist[]) =>
  list.map((s): Twist => {
    if (Math.hypot(s[0], s[1], s[2]) < 1e-12) return s;
    const [w0, w1, w2, p0, p1, p2] = s;
    return [w0, w1, w2, -(w1 * p2 - w2 * p1), -(w2 * p0 - w0 * p2), -(w0 * p1 - w1 * p0)];
  });

describe('PoE → DH', () => {
  for (const { name, S: raw, M } of cases) {
    const S = revolute(raw);
    it(`${name}: her q'da DH zinciri = PoE`, () => {
      const res = poeToDh(S, M);
      if ('error' in res) throw new Error(res.error);
      for (const q of [
        S.map(() => 0),
        S.map((_, i) => 0.3 * (i + 1) - 0.4),
        S.map((_, i) => Math.sin(i * 2.1) * 1.3),
      ])
        close(dhTip(res.rows, q), productOfExponentials(S, q, M));
    });
  }

  it('düzlemsel 3R sabit satırsız ve okunaklı', () => {
    const res = poeToDh(cases[0]!.S, cases[0]!.M);
    if ('error' in res) throw new Error(res.error);
    expect(res.rows.map((r) => r.joint)).toEqual(['R', 'R', 'R']);
    expect(poeRowsToDh(res.rows).rows.map((r) => [r.theta, r.d, r.a, r.alpha])).toEqual([
      ['q_1', '0', '1', '0'],
      ['q_2', '0', '0.7', '0'],
      ['q_3', '0', '0.3', '0'],
    ]);
  });

  it('ofsetler kaydırıcı başlangıcı: q = home iken DH zinciri M', () => {
    const res = poeToDh(revolute(cases[1]!.S), cases[1]!.M);
    if ('error' in res) throw new Error(res.error);
    const { rows, home } = poeRowsToDh(res.rows);
    expect(home).toHaveLength(4);
    let k = 0;
    const values: DhValues[] = rows.map((r) => {
      const num = (c: string) => (c.startsWith('q_') ? home[k++]! : Number(c));
      const theta = num(r.theta);
      const d = num(r.d);
      return { theta, d, a: Number(r.a), alpha: Number(r.alpha), convention: 'std' };
    });
    chain(values)
      .at(-1)!
      .forEach((x, i) => expect(x).toBeCloseTo(cases[1]!.M[i]!, 5));
  });

  it('hatalar: helisel vida, sıfır vida, katı olmayan M', () => {
    const I: Mat4 = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
    expect(poeToDh([[0, 0, 1, 0, 0, 0.1]], I)).toEqual({ error: 'pitch', joint: 0 });
    expect(poeToDh([[0, 0, 0, 0, 0, 0]], I)).toEqual({ error: 'zero', joint: 0 });
    expect(poeToDh([[0, 0, 1, 0, 0, 0]], [2, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1])).toEqual(
      {
        error: 'notRigid',
      },
    );
  });
});
