import { describe, expect, it } from 'vitest';
import { boris, flowPath, rk4Drift } from './boris.ts';
import type { FieldEval } from './flux.ts';

const uniform =
  (v: [number, number, number]): FieldEval =>
  (_x, _y, _z, out) =>
    out.set(v);
const { PI } = Math;
const end = (t: ReturnType<typeof boris>) => [...t.points.slice(-3)];

describe('Boris itici', () => {
  it('siklotron: B = ẑ, v = x̂ → yarıçap v/(kB), periyot 2π/(kB); enerji korunur', () => {
    const t = boris(null, uniform([0, 0, 2]), [0, 0, 0], [1, 0, 0], 1, PI, 4000);
    // Bir tam tur (T = 2π/(kB) = π): başa döner; yarıçap 1/2, merkez (0, −1/2) (artı yük saat yönü)
    end(t).forEach((c) => expect(c).toBeCloseTo(0, 4));
    let minY = 0;
    for (let i = 1; i < t.points.length; i += 3) minY = Math.min(minY, t.points[i]!);
    expect(minY).toBeCloseTo(-1, 3);
    // Saf manyetik alan: enerji kayması yalnızca yuvarlama düzeyinde; RK4 aynı adımda kayar
    expect(t.drift).toBeLessThan(1e-9);
    const rk4 = rk4Drift(null, uniform([0, 0, 2]), [0, 0, 0], [1, 0, 0], 1, 200 * PI, 4000);
    const borisLong = boris(
      null,
      uniform([0, 0, 2]),
      [0, 0, 0],
      [1, 0, 0],
      1,
      200 * PI,
      4000,
    ).drift;
    expect(rk4).toBeGreaterThan(100 * borisLong);
  });

  it('helis: paralel hız bileşeni z boyunca sabit ilerler', () => {
    const t = boris(null, uniform([0, 0, 1]), [0, 0, 0], [1, 0, 0.5], 1, 2 * PI, 4000);
    const [x, y, z] = end(t);
    expect(x).toBeCloseTo(0, 3);
    expect(y).toBeCloseTo(0, 3);
    expect(z).toBeCloseTo(PI, 6);
  });

  it('E × B kayması: v_d = E × B / B², ortalama hız (E/B) x̂', () => {
    const t = boris(uniform([0, 1, 0]), uniform([0, 0, 1]), [0, 0, 0], [0, 0, 0], 1, 2 * PI, 8000);
    const [x, y] = end(t);
    expect(x).toBeCloseTo(2 * PI, 3);
    expect(y).toBeCloseTo(0, 3);
    expect(t.drift).toBeLessThan(1e-4);
  });

  it('düzgün olmayan E (harmonik tuzak): denge hatası adım küçüldükçe azalır', () => {
    const E: FieldEval = (x, y, _z, out) => out.set([-x, -y, 0]);
    const run = (n: number) =>
      boris(E, uniform([0, 0, 0.5]), [1, 0, 0], [0, 0.5, 0], 1, 20, n).drift;
    const coarse = run(500);
    const fine = run(4000);
    // İkinci mertebe: adım 8 kat küçülünce hata ~64 kat küçülür
    expect(fine).toBeLessThan(coarse / 20);
    expect(fine).toBeLessThan(1e-3);
  });

  it('tanımsız alan değerinde durur', () => {
    const t = boris(
      null,
      (x, _y, _z, out) => out.set([0, 0, x > 0.5 ? NaN : 1]),
      [0, 0, 0],
      [1, 0, 0],
      1,
      10,
      1000,
    );
    expect(t.steps).toBeLessThan(1000);
  });
});

describe('akış yörüngesi', () => {
  it('dönme alanında çember: periyot 2π sonra başa döner', () => {
    const p = flowPath((x, y, _z, out) => out.set([-y, x, 0]), [1, 0, 0], 2 * PI, 2000);
    const last = [...p.slice(-3)];
    expect(last[0]).toBeCloseTo(1, 8);
    expect(last[1]).toBeCloseTo(0, 8);
  });

  it('Lorenz: sınırlı kalır (çekici)', () => {
    const lorenz: FieldEval = (x, y, z, out) =>
      out.set([10 * (y - x), x * (28 - z) - y, x * y - (8 / 3) * z]);
    const p = flowPath(lorenz, [1, 1, 1], 30, 6000);
    let max = 0;
    for (const v of p) max = Math.max(max, Math.abs(v));
    expect(max).toBeLessThan(60);
    expect(p.length).toBe(3 * 6001);
  });
});
