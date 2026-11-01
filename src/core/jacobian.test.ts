import { describe, expect, it } from 'vitest';
import { chain, type DhValues, type JointType } from './dh.ts';
import { dlsSolve, dlsStep, jacobian, symmetricEigen3, type IkJoint, type V3 } from './jacobian.ts';

const std = (theta: number, d: number, a: number, alpha: number): DhValues => ({
  theta,
  d,
  a,
  alpha,
  convention: 'std',
});
const mdh = (theta: number, d: number, a: number, alpha: number): DhValues => ({
  ...std(theta, d, a, alpha),
  convention: 'mdh',
});
const tipOf = (rows: DhValues[]) => {
  const T = chain(rows).at(-1)!;
  return [T[3]!, T[7]!, T[11]!] as V3;
};

const MIXED: DhValues[] = [
  std(0.4, 0.3, 0.2, Math.PI / 2),
  mdh(-0.7, 0.1, 0.5, -0.6),
  std(0.2, 0.25, 0, 0.9),
  mdh(1.1, 0, 0.3, Math.PI / 2),
  std(0.6, 0.15, 0.1, 0),
];
const TYPES: JointType[] = ['R', 'R', 'P', 'R', 'F'];

describe('geometrik Jacobian', () => {
  it('sütunlar sonlu farkla aynı (karışık DH/MDH, prizmatik, sabit satır)', () => {
    const { columns, tip } = jacobian(MIXED, TYPES);
    expect(columns.map((c) => c.row)).toEqual([0, 1, 2, 3]);
    const h = 1e-6;
    for (const c of columns) {
      const rows = MIXED.map((r) => ({ ...r }));
      if (c.joint === 'R') rows[c.row]!.theta += h;
      else rows[c.row]!.d += h;
      const p = tipOf(rows);
      c.v.forEach((v, i) => expect((p[i]! - tip[i]!) / h).toBeCloseTo(v, 5));
    }
  });

  it('düzlemsel 2R: J = [−y, x; −a₂s₁₂, a₂c₁₂]', () => {
    const q = [0.5, 0.9];
    const { columns, tip } = jacobian([std(q[0]!, 0, 1, 0), std(q[1]!, 0, 0.8, 0)], ['R', 'R']);
    expect(columns[0]!.v[0]).toBeCloseTo(-tip[1], 12);
    expect(columns[0]!.v[1]).toBeCloseTo(tip[0], 12);
    expect(columns[1]!.v[0]).toBeCloseTo(-0.8 * Math.sin(1.4), 12);
    expect(columns[1]!.v[1]).toBeCloseTo(0.8 * Math.cos(1.4), 12);
    expect(columns[1]!.w).toEqual([0, 0, 1]);
  });
});

describe('DLS', () => {
  it('Jacobi özdeğerleri: izi korur, A u = λ u', () => {
    const a = [4, 1, 0.5, 1, 3, -1, 0.5, -1, 2];
    const { values, vectors } = symmetricEigen3(a);
    expect(values[0] + values[1] + values[2]).toBeCloseTo(9, 10);
    values.forEach((l, i) => {
      const u = vectors[i]!;
      for (let r = 0; r < 3; r++) {
        const au = a[3 * r]! * u[0] + a[3 * r + 1]! * u[1] + a[3 * r + 2]! * u[2];
        expect(au).toBeCloseTo(l * u[r]!, 10);
      }
    });
  });

  it('tekillikten uzakta tam sözde ters: JΔq = e', () => {
    const { columns } = jacobian([std(0.5, 0, 1, 0), std(0.9, 0, 0.8, 0)], ['R', 'R']);
    const e: V3 = [0.01, -0.02, 0];
    const dq = dlsStep(columns, e);
    [0, 1].forEach((i) => {
      const out = columns.reduce((s, c, k) => s + c.v[i]! * dq[k]!, 0);
      expect(out).toBeCloseTo(e[i]!, 9);
    });
  });

  it('tam tekillikte (gergin 2R) Δq sınırlı, patlamaz', () => {
    const { columns } = jacobian([std(0, 0, 1, 0), std(1e-9, 0, 0.8, 0)], ['R', 'R']);
    const dq = dlsStep(columns, [0.1, 0, 0]);
    expect(Math.max(...dq.map(Math.abs))).toBeLessThan(5);
  });

  const six: DhValues[] = [
    std(0, 0, 0, Math.PI / 2),
    std(0.6, 0, 0.43, 0),
    std(-0.4, 0.15, 0.02, -Math.PI / 2),
    std(0, 0.43, 0, Math.PI / 2),
    std(0.5, 0, 0, -Math.PI / 2),
    std(0, 0.1, 0, 0),
  ];
  const types: JointType[] = six.map(() => 'R');
  const joints = (limits: IkJoint['limits'] = null): IkJoint[] =>
    six.map((r, row) => ({ row, joint: 'R', value: r.theta, limits }));

  it('6R: ulaşılabilir hedefe yakınsar', () => {
    const start = tipOf(six);
    const target: V3 = [start[0] - 0.15, start[1] + 0.2, start[2] + 0.1];
    const r = dlsSolve(six, types, joints(), target);
    expect(r.converged).toBe(true);
    expect(r.error).toBeLessThan(1e-3);
    const solved = six.map((row, i) => ({ ...row, theta: r.q[i]! }));
    tipOf(solved).forEach((c, i) => expect(c).toBeCloseTo(target[i]!, 2));
  });

  it('ulaşılamaz hedefte yakınsamaz; kalan hata erişim dışı mesafe', () => {
    const rows = [std(0.5, 0, 1, 0), std(0.9, 0, 0.8, 0)];
    const r = dlsSolve(
      rows,
      ['R', 'R'],
      rows.map((x, row) => ({ row, joint: 'R', value: x.theta, limits: null })),
      [3, 0, 0],
    );
    expect(r.converged).toBe(false);
    expect(r.error).toBeCloseTo(3 - 1.8, 1);
  });

  it('eklem limitleri aşılmaz', () => {
    const limits = [-0.2, 0.2] as const;
    const r = dlsSolve(
      six,
      types,
      joints(limits).map((j) => ({ ...j, value: Math.max(-0.2, Math.min(0.2, j.value)) })),
      [0.3, 0.5, 0.2],
    );
    for (const q of r.q) expect(Math.abs(q)).toBeLessThanOrEqual(0.2);
  });
});
