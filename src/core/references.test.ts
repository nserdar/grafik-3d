/**
 * Kaynaklara karşı denetim: formüller ders kitabı/referans koddaki kesin değerlerle.
 * - Modern Robotics (Lynch & Park) Python referans kodu, modern_robotics/core.py
 *   (NxRLab/ModernRobotics) docstring örnekleri: MatrixExp3/Log3, MatrixExp6/Log6, Adjoint,
 *   FKinSpace/FKinBody, JacobianSpace/JacobianBody (8 basamakla verilmiş; tolerans 1e-7).
 * - do Carmo, Differential Geometry of Curves and Surfaces, §4-3: dönel yüzeyde Christoffel
 *   sembolleri ve meridyen/paralel jeodezikleri.
 * - Wang, Jüttler, Zheng, Liu (2008), "Computation of rotation minimizing frames", ACM TOG:
 *   çift yansıma yönteminin genel hatası O(h⁴).
 */
import { describe, expect, it } from 'vitest';
import { chain, type DhValues, type JointType } from './dh.ts';
import { multiply, type Mat4 } from './frames.ts';
import { christoffel, shootGeodesic, type SurfaceJet, type Vec3 } from './geodesic.ts';
import { bishopFrames } from './rmf.ts';
import type { CurveJet } from './curveProbe.ts';
import {
  adjoint,
  homeRows,
  jacobianBodyFromScrews,
  jacobianSpaceFromScrews,
  productOfExponentials,
  screwExp,
  screwLog,
  spaceScrews,
  type Twist,
} from './screw.ts';

/** 4×4 satır düzenli matris karşılaştırması. */
function expectMat(got: Mat4, want: number[][], digits = 7) {
  want.flat().forEach((w, i) => expect(got[i]!, `eleman ${i}`).toBeCloseTo(w, digits));
}

/** Sütunları vida olan 6×n matris (MR'de Slist .T ile yazılır) → satırlar. */
const columnsToRows = (cols: Twist[]) => [0, 1, 2, 3, 4, 5].map((r) => cols.map((c) => c[r]!));

describe('Modern Robotics referans kodu (core.py docstring örnekleri)', () => {
  it('MatrixExp3 / MatrixLog3', () => {
    // so3mat = [ω] , ω = (1, 2, 3) (θ = |ω| içinde)
    const T = screwExp([1, 2, 3, 0, 0, 0], 1);
    const want = [
      [-0.69492056, 0.71352099, 0.08929286],
      [-0.19200697, -0.30378504, 0.93319235],
      [0.69297817, 0.6313497, 0.34810748],
    ];
    want.forEach((row, r) => row.forEach((w, c) => expect(T[4 * r + c]!).toBeCloseTo(w, 7)));
    const { S, theta } = screwLog([0, 0, 1, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1]);
    // MatrixLog3 çıktısı [ωθ], ωθ = 1.20919958 (1, 1, 1)
    for (let i = 0; i < 3; i++) expect(S[i]! * theta).toBeCloseTo(1.20919958, 7);
  });

  it('MatrixExp6 / MatrixLog6', () => {
    // se3mat: ωθ = (1.57079632, 0, 0), vθ = (0, 2.35619449, 2.35619449)
    const theta = 1.57079632;
    const T = screwExp([1, 0, 0, 0, 2.35619449 / theta, 2.35619449 / theta], theta);
    const want = [
      [1, 0, 0, 0],
      [0, 0, -1, 0],
      [0, 1, 0, 3],
      [0, 0, 0, 1],
    ];
    expectMat(T, want);
    const log = screwLog(want.flat());
    const se3 = log.S.map((x) => x * log.theta);
    [1.57079633, 0, 0, 0, 2.35619449, 2.35619449].forEach((w, i) =>
      expect(se3[i]!).toBeCloseTo(w, 7),
    );
  });

  it('Adjoint', () => {
    const T = [1, 0, 0, 0, 0, 0, -1, 0, 0, 1, 0, 3, 0, 0, 0, 1];
    const want = [
      [1, 0, 0, 0, 0, 0],
      [0, 0, -1, 0, 0, 0],
      [0, 1, 0, 0, 0, 0],
      [0, 0, 3, 1, 0, 0],
      [3, 0, 0, 0, 0, -1],
      [0, 0, 0, 0, 1, 0],
    ];
    const cols = [0, 1, 2, 3, 4, 5].map((i) =>
      adjoint(T, [0, 1, 2, 3, 4, 5].map((j) => (j === i ? 1 : 0)) as Twist),
    );
    expect(columnsToRows(cols)).toEqual(want.map((r) => r.map((x) => expect.closeTo(x, 12))));
  });

  const M = [-1, 0, 0, 0, 0, 1, 0, 6, 0, 0, -1, 2, 0, 0, 0, 1];
  const fk = [
    [0, 1, 0, -5],
    [1, 0, 0, 4],
    [0, 0, -1, 1.68584073],
    [0, 0, 0, 1],
  ];
  const fkTheta = [Math.PI / 2, 3, Math.PI];

  it('FKinSpace: T = e^{[S₁]θ₁}⋯e^{[Sₙ]θₙ} M', () => {
    const Slist: Twist[] = [
      [0, 0, 1, 4, 0, 0],
      [0, 0, 0, 0, 1, 0],
      [0, 0, -1, -6, 0, -0.1],
    ];
    expectMat(productOfExponentials(Slist, fkTheta, M), fk);
  });

  it('FKinBody: T = M e^{[B₁]θ₁}⋯e^{[Bₙ]θₙ}', () => {
    const Blist: Twist[] = [
      [0, 0, -1, 2, 0, 0],
      [0, 0, 0, 0, 1, 0],
      [0, 0, 1, 0, 0, 0.1],
    ];
    const T = Blist.map((B, i) => screwExp(B, fkTheta[i]!)).reduce(multiply, M);
    expectMat(T, fk);
  });

  const list: Twist[] = [
    [0, 0, 1, 0, 0.2, 0.2],
    [1, 0, 0, 2, 0, 3],
    [0, 1, 0, 0, 2, 1],
    [1, 0, 0, 0.2, 0.3, 0.4],
  ];
  const jTheta = [0.2, 1.1, 0.1, 1.2];

  it('JacobianSpace', () => {
    const want = [
      [0, 0.98006658, -0.09011564, 0.95749426],
      [0, 0.19866933, 0.4445544, 0.28487557],
      [1, 0, 0.89120736, -0.04528405],
      [0, 1.95218638, -2.21635216, -0.51161537],
      [0.2, 0.43654132, -2.43712573, 2.77535713],
      [0.2, 2.96026613, 3.23573065, 2.22512443],
    ];
    const got = columnsToRows(jacobianSpaceFromScrews(list, jTheta));
    want.forEach((row, r) => row.forEach((w, c) => expect(got[r]![c]!).toBeCloseTo(w, 7)));
  });

  it('JacobianBody', () => {
    const want = [
      [-0.04528405, 0.99500417, 0, 1],
      [0.74359313, 0.09304865, 0.36235775, 0],
      [-0.66709716, 0.03617541, -0.93203909, 0],
      [2.32586047, 1.66809, 0.56410831, 0.2],
      [-1.44321167, 2.94561275, 1.43306521, 0.3],
      [-2.06639565, 1.82881722, -1.58868628, 0.4],
    ];
    const got = columnsToRows(jacobianBodyFromScrews(list, jTheta));
    want.forEach((row, r) => row.forEach((w, c) => expect(got[r]![c]!).toBeCloseTo(w, 7)));
  });

  it("DH robotunun Jacobian'ı (o anki konumda vida eksenleri) = MR JacobianSpace(ev vidaları, q)", () => {
    const rows = (q: number[]): DhValues[] => [
      { theta: q[0]!, d: 0.4, a: 0, alpha: Math.PI / 2, convention: 'std' },
      { theta: q[1]!, d: 0, a: 0.8, alpha: 0, convention: 'std' },
      { theta: q[2]!, d: 0.1, a: 0.6, alpha: -Math.PI / 2, convention: 'std' },
      { theta: 0.3, d: q[3]!, a: 0.05, alpha: 0.2, convention: 'std' },
    ];
    const joints: JointType[] = ['R', 'R', 'R', 'P'];
    const q = [0.7, -0.4, 1.1, 0.35];
    const home = homeRows(rows(q), joints, q)!;
    const S = spaceScrews(home, joints).map((s) => s.S);
    const mr = jacobianSpaceFromScrews(S, q);
    const ours = spaceScrews(rows(q), joints).map((s) => s.S);
    ours.forEach((col, i) => col.forEach((x, k) => expect(x).toBeCloseTo(mr[i]![k]!, 12)));
    // ve uç çerçevesi: log ∘ exp gidiş-dönüş
    const T = chain(rows(q)).at(-1)!;
    const { S: s, theta } = screwLog(T);
    expectMat(
      screwExp(s, theta),
      [0, 1, 2, 3].map((r) => T.slice(4 * r, 4 * r + 4)),
      12,
    );
  });

  it('MatrixLog6 tam yarım dönmede (θ = π) ve saf ötelemede', () => {
    const Rz = [-1, 0, 0, 1, 0, -1, 0, 2, 0, 0, 1, 0.5, 0, 0, 0, 1];
    const a = screwLog(Rz);
    expect(a.theta).toBeCloseTo(Math.PI, 12);
    expectMat(
      screwExp(a.S, a.theta),
      [0, 1, 2, 3].map((r) => Rz.slice(4 * r, 4 * r + 4)),
      12,
    );
    const tr = screwLog([1, 0, 0, 3, 0, 1, 0, 0, 0, 0, 1, 4, 0, 0, 0, 1]);
    expect(tr.theta).toBeCloseTo(5, 12);
    expect(tr.S).toEqual([0, 0, 0, 0.6, 0, 0.8]);
  });
});

/**
 * Dönel yüzey x(u, v) = (f(v) cos u, f(v) sin u, g(v)) için kesin jet ve do Carmo §4-3'teki
 * Christoffel sembolleri (u = 1, v = 2):
 *   Γ¹₁₁ = 0, Γ²₁₁ = −ff′/(f′² + g′²), Γ¹₁₂ = f′/f, Γ²₁₂ = 0, Γ¹₂₂ = 0,
 *   Γ²₂₂ = (f′f″ + g′g″)/(f′² + g′²).
 */
type Profile = (v: number) => [number, number, number, number, number, number]; // f f' f'' g g' g''
function revolution(p: Profile): SurfaceJet {
  return (u, v) => {
    const [f, f1, f2, g, g1, g2] = p(v);
    const [c, s] = [Math.cos(u), Math.sin(u)];
    return [
      [f * c, f * s, g],
      [-f * s, f * c, 0],
      [f1 * c, f1 * s, g1],
      [-f * c, -f * s, 0],
      [-f1 * s, f1 * c, 0],
      [f2 * c, f2 * s, g2],
    ];
  };
}
const torus: Profile = (v) => [
  2 + Math.cos(v),
  -Math.sin(v),
  -Math.cos(v),
  Math.sin(v),
  Math.cos(v),
  -Math.sin(v),
];
const catenoid: Profile = (v) => [Math.cosh(v), Math.sinh(v), Math.cosh(v), v, 1, 0];
const pseudoSphere: Profile = (v) => [
  1 / Math.cosh(v),
  -Math.tanh(v) / Math.cosh(v),
  (Math.tanh(v) ** 2 - 1 / Math.cosh(v) ** 2) / Math.cosh(v),
  v - Math.tanh(v),
  Math.tanh(v) ** 2,
  (2 * Math.tanh(v)) / Math.cosh(v) ** 2,
];

describe('do Carmo §4-3: dönel yüzeyde Christoffel sembolleri ve jeodezikler', () => {
  it.each([
    ['tor', torus],
    ['katenoit', catenoid],
    ['psödoküre', pseudoSphere],
  ] as const)('%s: kapalı formlar', (_name, p) => {
    const jet = revolution(p);
    for (const [u, v] of [
      [0.3, 0.4],
      [2.1, 1.3],
      [-1, -0.8],
    ] as const) {
      const [f, f1, f2, , g1, g2] = p(v);
      const c = christoffel(jet(u, v)!)!;
      const q = f1 * f1 + g1 * g1;
      expect(c.E).toBeCloseTo(f * f, 12);
      expect(c.F).toBeCloseTo(0, 12);
      expect(c.G).toBeCloseTo(q, 12);
      expect(c.G1[0]).toBeCloseTo(0, 12);
      expect(c.G2[0]).toBeCloseTo((-f * f1) / q, 12);
      expect(c.G1[1]).toBeCloseTo(f1 / f, 12);
      expect(c.G2[1]).toBeCloseTo(0, 12);
      expect(c.G1[2]).toBeCloseTo(0, 12);
      expect(c.G2[2]).toBeCloseTo((f1 * f2 + g1 * g2) / q, 12);
    }
  });

  const shoot = (jet: SurfaceJet, u: number, v: number, du: number, dv: number) =>
    shootGeodesic(jet, u, v, du, dv, {
      length: 4,
      inDomain: () => true,
      inBox: () => true,
      tolerance: 1e-10,
    })!;

  it('meridyenler jeodeziktir; paralel yalnızca f′(v) = 0 iken (torun dış/iç ekvatoru)', () => {
    const jet = revolution(torus);
    const meridian = shoot(jet, 0.7, 0.2, 0, 1);
    for (const [u] of meridian.uv) expect(u).toBeCloseTo(0.7, 9);
    const outer = shoot(jet, 0, 0, 1, 0);
    for (const [, v] of outer.uv) expect(v).toBeCloseTo(0, 9);
    const inner = shoot(jet, 0, Math.PI, 1, 0);
    for (const [, v] of inner.uv) expect(v).toBeCloseTo(Math.PI, 9);
    // v = π/2 paraleli (f′ ≠ 0) jeodezik değil: v'den ayrılır
    const top = shoot(jet, 0, Math.PI / 2, 1, 0);
    expect(Math.abs(top.uv.at(-1)![1] - Math.PI / 2)).toBeGreaterThan(0.1);
  });
});

describe('Wang vd. 2008: çift yansıma', () => {
  it('helis: Bishop çerçevesinin dönme açısı hatası adım yarılanınca ~16 kat azalır (O(h⁴))', () => {
    const [a, b] = [2, 0.5];
    const helix: CurveJet = (t, out) => {
      const [c, s] = [Math.cos(t), Math.sin(t)];
      out.set([a * c, -a * s, -a * c, a * s, a * c, -a * s, b * t, b, 0]);
    };
    const speed = Math.hypot(a, b);
    const tau = b / (a * a + b * b);
    const end = 2 * Math.PI;
    // Frenet: N = (−cos t, −sin t, 0), B = (b sin t, −b cos t, a)/|r′|
    const angle = (steps: number) => {
      const fr = bishopFrames(helix, 0, end, [end], steps)[0]!;
      const N: Vec3 = [-Math.cos(end), -Math.sin(end), 0];
      const B: Vec3 = [(b * Math.sin(end)) / speed, (-b * Math.cos(end)) / speed, a / speed];
      const d = (x: Vec3, y: Vec3) => x[0] * y[0] + x[1] * y[1] + x[2] * y[2];
      return Math.atan2(d(fr.M1, B), d(fr.M1, N));
    };
    // Kesin: M₁ Frenet'e göre ∓τ s döner (başta M₁ = N)
    const exact = tau * speed * end;
    const fine = angle(4096);
    const signed = Math.sign(fine) * exact;
    expect(Math.abs(fine - signed)).toBeLessThan(1e-9);
    const errors = [16, 32, 64].map((n) => Math.abs(angle(n) - signed));
    expect(errors[0]! / errors[1]!).toBeGreaterThan(12);
    expect(errors[0]! / errors[1]!).toBeLessThan(20);
    expect(errors[1]! / errors[2]!).toBeGreaterThan(12);
    expect(errors[1]! / errors[2]!).toBeLessThan(20);
  });
});
