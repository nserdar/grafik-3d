import { describe, expect, it } from 'vitest';
import { surfaceLic } from './surfaceLic.ts';

const bounds = { x: [-2, 2], y: [-2, 2], z: [-2, 2] } as const;
const sphere = (u: number, v: number): [number, number, number] => [
  Math.sin(v) * Math.cos(u),
  Math.sin(v) * Math.sin(u),
  Math.cos(v),
];

/** Parlaklık (renk toplamı) üzerinden komşu farkı, iç bölgede. */
function roughness(c: Float32Array, n: number, di: number, dj: number) {
  const L = (k: number) => c[3 * k]! + c[3 * k + 1]! + c[3 * k + 2]!;
  let s = 0;
  for (let j = n / 4; j < (3 * n) / 4; j++)
    for (let i = 4; i < n - 4; i++) s += Math.abs(L(i + di + (j + dj) * n) - L(i + j * n));
  return s;
}

describe('yüzey LIC', () => {
  it('kürede dönme alanı: doku u (paralel) yönünde düzgün; aralık |F| = sin v', () => {
    const n = 64;
    const m = surfaceLic(
      sphere,
      [0, 2 * Math.PI],
      [0.2, Math.PI - 0.2],
      (x, y, _z, out) => {
        out[0] = -y;
        out[1] = x;
        out[2] = 0;
      },
      bounds,
      n,
    );
    expect(m.indices.length).toBe(6 * (n - 1) * (n - 1));
    expect(roughness(m.colors!, n, 1, 0)).toBeLessThan(0.3 * roughness(m.colors!, n, 0, 1));
    expect(m.range![1]).toBeLessThanOrEqual(1.001);
    expect(m.range![1]).toBeGreaterThan(0.9);
    // Normaller birim
    expect(Math.hypot(m.normals[0]!, m.normals[1]!, m.normals[2]!)).toBeCloseTo(1, 5);
  });

  it('yüzeye dik alanın teğet izdüşümü sıfır', () => {
    const m = surfaceLic(
      sphere,
      [0, 2 * Math.PI],
      [0.3, Math.PI - 0.3],
      (x, y, z, out) => {
        out[0] = x;
        out[1] = y;
        out[2] = z;
      },
      bounds,
      32,
    );
    expect(m.range![1]).toBeLessThan(1e-2);
  });

  it('meridyen alanı (−z ekseni etrafında değil, kutuptan kutba): doku v yönünde düzgün', () => {
    const n = 64;
    const m = surfaceLic(
      sphere,
      [0, 2 * Math.PI],
      [0.2, Math.PI - 0.2],
      // ∂X/∂v yönü: (cos v cos u, cos v sin u, −sin v) ∝ (x z, y z, −(x² + y²)) / ρ
      (x, y, z, out) => {
        out[0] = x * z;
        out[1] = y * z;
        out[2] = -(x * x + y * y);
      },
      bounds,
      n,
    );
    expect(roughness(m.colors!, n, 0, 1)).toBeLessThan(0.3 * roughness(m.colors!, n, 1, 0));
  });

  it('kutu dışı/tanımsız noktalarda üçgen yok', () => {
    const m = surfaceLic(
      (u, v) => [u, v, u > 0.5 ? NaN : 0],
      [0, 1],
      [0, 1],
      (_x, _y, _z, out) => {
        out[0] = 1;
        out[1] = 0;
        out[2] = 0;
      },
      bounds,
      21,
    );
    expect(m.indices.length).toBeLessThan(6 * 20 * 20 * 0.55);
    expect(m.indices.length).toBeGreaterThan(0);
  });
});
