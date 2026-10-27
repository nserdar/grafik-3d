import { describe, expect, it } from 'vitest';
import { circulation, curlFromJacobian, planeBasis, ringSamples } from './curl.ts';
import type { FieldEval } from './flux.ts';

const F =
  (fn: (x: number, y: number, z: number) => [number, number, number]): FieldEval =>
  (x, y, z, out) =>
    out.set(fn(x, y, z));

describe('halka', () => {
  it('taban sağ elli; teğet dik ve birim', () => {
    const [e1, e2] = planeBasis([0, 0, 1]);
    expect(e1[0] * e2[1] - e1[1] * e2[0]).toBeCloseTo(1, 12);
    for (const { point, tangent } of ringSamples([1, 2, 3], [0, 0, 1], 2, 8)) {
      expect(Math.hypot(point[0] - 1, point[1] - 2)).toBeCloseTo(2, 12);
      expect(Math.hypot(...tangent)).toBeCloseTo(1, 12);
      expect((point[0] - 1) * tangent[0] + (point[1] - 2) * tangent[1]).toBeCloseTo(0, 12);
    }
  });
});

describe('sirkülasyon', () => {
  it('rijit dönme (−y, x, 0): Γ = 2πr², Γ/A = 2 = (curl F)·z', () => {
    const r = circulation(
      F((x, y) => [-y, x, 0]),
      [0.5, -1, 2],
      [0, 0, 1],
      0.8,
    )!;
    // Merkezden bağımsız: curl sabit
    expect(r.circulation / r.area).toBeCloseTo(2, 10);
    // Eksen ters: işaret ters
    const back = circulation(
      F((x, y) => [-y, x, 0]),
      [0, 0, 0],
      [0, 0, -1],
      1,
    )!;
    expect(back.circulation / back.area).toBeCloseTo(-2, 10);
    // Dik eksende sıfır
    expect(
      circulation(
        F((x, y) => [-y, x, 0]),
        [0, 0, 0],
        [1, 0, 0],
        1,
      )!.circulation,
    ).toBeCloseTo(0, 10);
  });

  it('gradyan alanı: Γ = 0', () => {
    const r = circulation(
      F((x, y, z) => [2 * x * y, x * x, Math.cos(z)]),
      [1, 1, 1],
      [1, 2, 3],
      0.7,
    )!;
    expect(r.circulation).toBeCloseTo(0, 10);
  });

  it('küçüldükçe Γ/A → (curl F)·n (doğrusal olmayan alan)', () => {
    const f = F((x, y, z) => [y * z * z, Math.sin(x), x * y]);
    const c: [number, number, number] = [0.4, 0.3, 0.6];
    // curl = (x − 0, 2yz − y, cos x − z²)
    const curl = [0.4, 2 * 0.3 * 0.6 - 0.3, Math.cos(0.4) - 0.36];
    const n = [1, 1, 1].map((v) => v / Math.sqrt(3));
    const exact = curl.reduce((s, v, i) => s + v * n[i]!, 0);
    const err = (r: number) => {
      const res = circulation(f, c, [1, 1, 1], r)!;
      return Math.abs(res.circulation / res.area - exact);
    };
    expect(err(0.05)).toBeLessThan(err(0.5));
    expect(err(0.05)).toBeLessThan(1e-3);
  });

  it('tanımsız: null', () => {
    expect(
      circulation(
        F(() => [NaN, 0, 0]),
        [0, 0, 0],
        [0, 0, 1],
        1,
      ),
    ).toBeNull();
    expect(
      circulation(
        F(() => [1, 0, 0]),
        [0, 0, 0],
        [0, 0, 0],
        1,
      ),
    ).toBeNull();
  });
});

it('curlFromJacobian', () => {
  // F = (−y, x, 0): J = [[0,−1,0],[1,0,0],[0,0,0]] → curl = (0, 0, 2)
  expect(
    curlFromJacobian([
      [0, -1, 0],
      [1, 0, 0],
      [0, 0, 0],
    ]),
  ).toEqual([0, 0, 2]);
});
