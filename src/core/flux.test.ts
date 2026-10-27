import { describe, expect, it } from 'vitest';
import { cubeQuadrature, flux, sphereQuadrature, type FieldEval } from './flux.ts';

const F =
  (fn: (x: number, y: number, z: number) => [number, number, number]): FieldEval =>
  (x, y, z, out) =>
    out.set(fn(x, y, z));

describe('kareleme', () => {
  it('ağırlıkların toplamı yüzey alanı', () => {
    const sum = (w: number[]) => w.reduce((a, b) => a + b, 0);
    expect(sum(cubeQuadrature([0, 0, 0], 0.5).weights)).toBeCloseTo(6, 12);
    expect(sum(sphereQuadrature([1, 2, 3], 2).weights)).toBeCloseTo(16 * Math.PI, 12);
  });
});

describe('akı', () => {
  it.each(['cube', 'sphere'] as const)('%s: F = r → Φ/V = 3, bileşenler 1, 1, 1', (shape) => {
    const r = flux(
      F((x, y, z) => [x, y, z]),
      shape,
      [0.3, -1, 2],
      0.7,
    )!;
    expect(r.flux / r.volume).toBeCloseTo(3, 10);
    r.components.forEach((c) => expect(c / r.volume).toBeCloseTo(1, 10));
  });

  it('dönme alanı: Φ = 0', () => {
    for (const shape of ['cube', 'sphere'] as const) {
      expect(
        flux(
          F((x, y) => [-y, x, 0]),
          shape,
          [1, 1, 1],
          1,
        )!.flux,
      ).toBeCloseTo(0, 10);
    }
  });

  it('F = (x², 0, 0): Φ/V = 2cₓ küpte tam (div doğrusal)', () => {
    const r = flux(
      F((x) => [x * x, 0, 0]),
      'cube',
      [1.5, 0, 0],
      0.4,
    )!;
    expect(r.flux / r.volume).toBeCloseTo(3, 10);
    expect(r.components[1]).toBe(0);
  });

  it('küçüldükçe Φ/V → div F (doğrusal olmayan alan)', () => {
    const f = F((x, y, z) => [Math.sin(x), y ** 3, Math.exp(z)]);
    const c: [number, number, number] = [0.5, 1, -0.5];
    const div = Math.cos(0.5) + 3 * 1 + Math.exp(-0.5);
    const err = (h: number) => {
      const r = flux(f, 'sphere', c, h)!;
      return Math.abs(r.flux / r.volume - div);
    };
    expect(err(0.5)).toBeGreaterThan(err(0.1));
    expect(err(0.05)).toBeLessThan(1e-2);
  });

  it('tanımsız değer ya da sıfır boyut: null', () => {
    expect(
      flux(
        F(() => [NaN, 0, 0]),
        'cube',
        [0, 0, 0],
        1,
      ),
    ).toBeNull();
    expect(
      flux(
        F(() => [1, 0, 0]),
        'cube',
        [0, 0, 0],
        0,
      ),
    ).toBeNull();
  });
});
