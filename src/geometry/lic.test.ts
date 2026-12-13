import { describe, expect, it } from 'vitest';
import { licIntensity, sliceLic } from './lic.ts';

/** Ortalama |I(p + d) − I(p)| (komşu farkı) yön d boyunca. */
function roughness(I: Float64Array, n: number, di: number, dj: number) {
  let s = 0;
  let c = 0;
  for (let j = 2; j < n - 2; j++)
    for (let i = 2; i < n - 2; i++) {
      s += Math.abs(I[i + di + (j + dj) * n]! - I[i + j * n]!);
      c++;
    }
  return s / c;
}

describe('LIC', () => {
  it('düzgün alanda doku akış yönünde düzgün, dik yönde pürüzlü', () => {
    const n = 64;
    const vu = new Float64Array(n * n).fill(1);
    const vv = new Float64Array(n * n).fill(0);
    const I = licIntensity(vu, vv, n);
    expect(roughness(I, n, 1, 0)).toBeLessThan(0.25 * roughness(I, n, 0, 1));
  });

  it('dönel alan: teğet yönde düzgün, radyal yönde pürüzlü', () => {
    const n = 96;
    const vu = new Float64Array(n * n);
    const vv = new Float64Array(n * n);
    for (let j = 0; j < n; j++)
      for (let i = 0; i < n; i++) {
        vu[i + j * n] = -(j - n / 2);
        vv[i + j * n] = i - n / 2;
      }
    const I = licIntensity(vu, vv, n);
    // y = n/2 satırının sağında akış ±v yönünde (dikey): dikey komşu farkı küçük
    let along = 0;
    let across = 0;
    for (let j = n / 2 - 4; j < n / 2 + 4; j++)
      for (let i = n / 2 + 20; i < n - 4; i++) {
        along += Math.abs(I[i + (j + 1) * n]! - I[i + j * n]!);
        across += Math.abs(I[i + 1 + j * n]! - I[i + j * n]!);
      }
    expect(along).toBeLessThan(0.4 * across);
  });

  it('dilim ağı: n² köşe, |F| aralığı, tanımsız bölge gri', () => {
    const bounds = { x: [-1, 1], y: [-1, 1], z: [-1, 1] } as const;
    const mesh = sliceLic(
      (x, y, _z, out) => {
        if (x > 0.5) return; // NaN kalır
        out[0] = -y;
        out[1] = x;
        out[2] = 0;
      },
      'z',
      0,
      bounds,
      48,
    );
    expect(mesh.positions.length).toBe(3 * 48 * 48);
    expect(mesh.indices.length).toBe(6 * 47 * 47);
    expect(mesh.range![0]).toBeGreaterThanOrEqual(0);
    expect(mesh.range![1]).toBeLessThanOrEqual(Math.SQRT2 * 1.01);
    const last = 3 * (47 + 24 * 48); // x = 1, tanımsız
    expect(mesh.colors![last]).toBe(mesh.colors![last + 1]);
  });

  it('log ölçek: 1/r² alanında renklerin yayılımı doğrusala göre artar', () => {
    const bounds = { x: [-1, 1], y: [-1, 1], z: [-1, 1] } as const;
    const f = (x: number, y: number, _z: number, out: Float64Array) => {
      const r2 = x * x + y * y + 0.001;
      out[0] = x / r2 ** 1.5;
      out[1] = y / r2 ** 1.5;
      out[2] = 0;
    };
    // Kırmızı kanalın (viridis'te koyu → sarıda yüksek) yayılımı, parlaklıktan bağımsız ölçüt: median
    const spread = (log: boolean) => {
      const m = sliceLic(f, 'z', 0, bounds, 40, log);
      const g = Array.from(
        { length: 40 * 40 },
        (_, k) =>
          m.colors![3 * k + 1]! /
          (m.colors![3 * k]! + m.colors![3 * k + 1]! + m.colors![3 * k + 2]! + 1e-9),
      );
      const mean = g.reduce((a, b) => a + b, 0) / g.length;
      return Math.sqrt(g.reduce((a, b) => a + (b - mean) ** 2, 0) / g.length);
    };
    expect(spread(true)).toBeGreaterThan(1.5 * spread(false));
  });
});
