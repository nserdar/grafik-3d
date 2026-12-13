import { describe, expect, it } from 'vitest';
import { chain, maxDifference, type DhValues, type JointType } from './dh.ts';
import { inverse, multiply } from './frames.ts';
import { jacobian } from './jacobian.ts';
import {
  adjoint,
  bodyScrews,
  homeRows,
  productOfExponentials,
  screwExp,
  screwParameters,
  spaceScrews,
  type Twist,
} from './screw.ts';

// 3R + P (std ve mdh karışık değil: iki ayrı tablo)
const table = (q: number[], convention: 'std' | 'mdh'): DhValues[] => [
  { theta: q[0]!, d: 0.4, a: 0, alpha: Math.PI / 2, convention },
  { theta: q[1]!, d: 0, a: 0.8, alpha: 0, convention },
  { theta: q[2]!, d: 0.1, a: 0.6, alpha: -Math.PI / 2, convention },
  { theta: 0.3, d: q[3]!, a: 0.05, alpha: 0.2, convention },
];
const joints: JointType[] = ['R', 'R', 'R', 'P'];
const q = [0.7, -0.4, 1.1, 0.35];

describe('vida eksenleri, PoE ve Jacobian', () => {
  it.each(['std', 'mdh'] as const)('PoE, DH zinciriyle aynı uç çerçevesini verir (%s)', (c) => {
    const rows = table(q, c);
    const home = homeRows(rows, joints, q)!;
    const screws = spaceScrews(home, joints).map((s) => s.S);
    const M = chain(home).at(-1)!;
    const T = productOfExponentials(screws, q, M);
    expect(maxDifference(T, chain(rows).at(-1)!)).toBeLessThan(1e-12);
  });

  it('J_s sütunu: [Ṫ T⁻¹] = [S] q̇ (sonlu fark)', () => {
    const rows = table(q, 'std');
    const T = chain(rows).at(-1)!;
    const Js = spaceScrews(rows, joints);
    const h = 1e-6;
    Js.forEach((col, i) => {
      const qq = [...q];
      qq[i]! += h;
      const dT = chain(table(qq, 'std'))
        .at(-1)!
        .map((x, k) => (x - T[k]!) / h);
      const X = multiply(dT, inverse(T)!); // [S] = [[ω] v; 0 0]
      const S: Twist = [X[9]!, X[2]!, X[4]!, X[3]!, X[7]!, X[11]!];
      S.forEach((v, k) => expect(v).toBeCloseTo(col.S[k]!, 4));
    });
  });

  it('geometrik Jacobian ile ilişki: v_uç = v_s + ω × p_uç; J_b = Ad_{T⁻¹} J_s', () => {
    const rows = table(q, 'std');
    const { columns, tip } = jacobian(rows, joints);
    const Js = spaceScrews(rows, joints);
    Js.forEach((c, i) => {
      const w = [c.S[0], c.S[1], c.S[2]];
      const vt = [
        c.S[3] + w[1]! * tip[2] - w[2]! * tip[1],
        c.S[4] + w[2]! * tip[0] - w[0]! * tip[2],
        c.S[5] + w[0]! * tip[1] - w[1]! * tip[0],
      ];
      vt.forEach((v, k) => expect(v).toBeCloseTo(columns[i]!.v[k]!, 12));
    });
    const T = chain(rows).at(-1)!;
    const Jb = bodyScrews(rows, joints);
    // Geri: Ad_T J_b = J_s
    Jb.forEach((c, i) =>
      adjoint(T, c.S).forEach((v, k) => expect(v).toBeCloseTo(Js[i]!.S[k]!, 12)),
    );
  });

  it('vida parametreleri ve üstel eşleme', () => {
    // z ekseni (1, 2, 0) noktasından, hatve 0,5
    const S: Twist = [0, 0, 1, 2, -1, 0.5];
    const p = screwParameters(S);
    expect(p.pitch).toBeCloseTo(0.5, 12);
    expect(p.point![0]).toBeCloseTo(1, 12);
    expect(p.point![1]).toBeCloseTo(2, 12);
    // Tam tur: yalnızca eksen boyunca 2π h öteleme
    const T = screwExp(S, 2 * Math.PI);
    expect(T[3]).toBeCloseTo(0, 10);
    expect(T[11]).toBeCloseTo(Math.PI, 10);
    expect(screwParameters([0, 0, 0, 0, 3, 4]).pitch).toBe(Infinity);
  });

  it('eklem değişkeni ifade ise ev konumu yok', () => {
    expect(homeRows(table(q, 'std'), joints, [0.7, null, 1.1, 0.35])).toBeNull();
  });
});
