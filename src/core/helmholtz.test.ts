import { describe, expect, it } from 'vitest';
import type { FieldEval } from './flux.ts';
import { helmholtzSplit } from './helmholtz.ts';

const box = { x: [-2.5, 2.5], y: [-2.5, 2.5], z: [-2.5, 2.5] } as const;
const g = (x: number, y: number, z: number) => Math.exp(-(x * x + y * y + z * z));
// ∇g (eğrisiz) + g·(−y, x, 0) (ıraksamasız)
const gradPart = (x: number, y: number, z: number) => {
  const v = g(x, y, z);
  return [-2 * x * v, -2 * y * v, -2 * z * v];
};
const solPart = (x: number, y: number, z: number) => {
  const v = g(x, y, z);
  return [-y * v, x * v, 0];
};
const F: FieldEval = (x, y, z, out) => {
  const a = gradPart(x, y, z);
  const b = solPart(x, y, z);
  out[0] = a[0]! + b[0]!;
  out[1] = a[1]! + b[1]!;
  out[2] = a[2]! + b[2]!;
};

const at = (f: FieldEval, p: number[]) => {
  const o = new Float64Array(3);
  f(p[0]!, p[1]!, p[2]!, o);
  return [...o];
};

describe('Helmholtz ayrışımı', () => {
  const split = helmholtzSplit(F, box, { cells: 32 });
  const pts = [
    [0.5, 0, 0],
    [0.3, -0.6, 0.2],
    [-0.8, 0.4, -0.5],
    [1.2, 1, 0.3],
    [2.5, 0, 0],
  ];

  it('kaynağı kutuda olan alanda eğrisiz parça ∇g, ıraksamasız parça g(−y, x, 0)', () => {
    const scale = 2 * Math.exp(-0.5) * Math.SQRT1_2; // |∇g| en büyüğü ≈ 0,86
    for (const p of pts) {
      const G = at(split.grad, p);
      const S = at(split.solenoidal, p);
      const eg = gradPart(p[0]!, p[1]!, p[2]!);
      const es = solPart(p[0]!, p[1]!, p[2]!);
      for (let k = 0; k < 3; k++) {
        expect(Math.abs(G[k]! - eg[k]!)).toBeLessThan(0.06 * scale);
        expect(Math.abs(S[k]! - es[k]!)).toBeLessThan(0.06 * scale);
      }
    }
  });

  it('ıraksamasız alanın eğrisiz parçası ~0', () => {
    const sol: FieldEval = (x, y, z, out) => out.set(solPart(x, y, z));
    const s = helmholtzSplit(sol, box);
    for (const p of pts) for (const c of at(s.grad, p)) expect(Math.abs(c)).toBeLessThan(1e-7);
  });

  it('ıraksamasız parçanın ıraksaması ~0', () => {
    const h = 1e-3;
    const div = (f: FieldEval, p: number[]) => {
      let s = 0;
      for (let k = 0; k < 3; k++) {
        const a = [...p];
        const b = [...p];
        a[k]! += h;
        b[k]! -= h;
        s += (at(f, a)[k]! - at(f, b)[k]!) / (2 * h);
      }
      return s;
    };
    const p = [0.31, -0.42, 0.17];
    // F'nin ıraksaması büyük (~2), S'ninki küçük
    expect(Math.abs(div(F, p))).toBeGreaterThan(1);
    // Ara değerin türevi birinci mertebe: göreli %15 içinde
    expect(Math.abs(div(split.solenoidal, p))).toBeLessThan(0.15 * Math.abs(div(F, p)));
  });

  it('kutu dışında NaN', () => {
    expect(at(split.grad, [3, 0, 0]).every(Number.isNaN)).toBe(true);
  });
});
