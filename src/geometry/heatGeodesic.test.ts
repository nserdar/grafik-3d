import { describe, expect, it } from 'vitest';
import { heatDistance } from './heatGeodesic.ts';

/** UV küre (kutuplar ve dikiş ayrık köşeli; kaynaklama birleştirir). */
function sphere(R: number, nu: number, nv: number) {
  const pos: number[] = [];
  const idx: number[] = [];
  for (let i = 0; i <= nv; i++)
    for (let j = 0; j <= nu; j++) {
      const th = (Math.PI * i) / nv;
      const ph = (2 * Math.PI * j) / nu;
      pos.push(R * Math.sin(th) * Math.cos(ph), R * Math.sin(th) * Math.sin(ph), R * Math.cos(th));
    }
  const id = (i: number, j: number) => i * (nu + 1) + j;
  for (let i = 0; i < nv; i++)
    for (let j = 0; j < nu; j++) {
      idx.push(id(i, j), id(i + 1, j), id(i + 1, j + 1));
      idx.push(id(i, j), id(i + 1, j + 1), id(i, j + 1));
    }
  return { positions: Float32Array.from(pos), indices: Uint32Array.from(idx) };
}

/** Düz kare ızgara [0,1]², üçgenli. */
function plane(n: number) {
  const pos: number[] = [];
  const idx: number[] = [];
  for (let i = 0; i <= n; i++) for (let j = 0; j <= n; j++) pos.push(j / n, i / n, 0);
  const id = (i: number, j: number) => i * (n + 1) + j;
  for (let i = 0; i < n; i++)
    for (let j = 0; j < n; j++) {
      idx.push(id(i, j), id(i, j + 1), id(i + 1, j + 1));
      idx.push(id(i, j), id(i + 1, j + 1), id(i + 1, j));
    }
  return { positions: Float32Array.from(pos), indices: Uint32Array.from(idx) };
}

describe('ısı yöntemiyle jeodezik uzaklık', () => {
  it('kürede kutuptan uzaklık ≈ R θ (büyük çember)', () => {
    const R = 2;
    const { positions, indices } = sphere(R, 64, 48);
    const res = heatDistance(positions, indices, [0, 0, R])!;
    expect(res.source).toEqual([0, 0, R]);
    let worst = 0;
    for (let k = 0; k < positions.length / 3; k++) {
      const z = positions[3 * k + 2]!;
      const exact = R * Math.acos(Math.max(-1, Math.min(1, z / R)));
      worst = Math.max(worst, Math.abs(res.distance[k]! - exact));
    }
    // O(h) yakınsar: 64 × 48'de en büyük hata ~0,04 (πR = 6,28'in %0,7'si)
    expect(worst / (Math.PI * R)).toBeLessThan(0.01);
    expect(res.max).toBeCloseTo(Math.PI * R, 0);
  });

  it('çözünürlükle yakınsar (kürede kutup dışı kaynak)', () => {
    const err = (nu: number, nv: number) => {
      const { positions, indices } = sphere(1, nu, nv);
      const res = heatDistance(positions, indices, [0.2, 0, 1])!;
      const s = res.source;
      let worst = 0;
      for (let k = 0; k < positions.length / 3; k++) {
        const c =
          positions[3 * k]! * s[0] + positions[3 * k + 1]! * s[1] + positions[3 * k + 2]! * s[2];
        worst = Math.max(
          worst,
          Math.abs(res.distance[k]! - Math.acos(Math.max(-1, Math.min(1, c)))),
        );
      }
      return worst;
    };
    expect(err(64, 48)).toBeLessThan(0.6 * err(32, 24));
  });

  it('düzlemde Öklid uzaklığı (ortadan; sınır düzeltmesiyle)', () => {
    const { positions, indices } = plane(40);
    const res = heatDistance(positions, indices, [0.5, 0.5, 0])!;
    let worst = 0;
    for (let k = 0; k < positions.length / 3; k++) {
      const exact = Math.hypot(positions[3 * k]! - 0.5, positions[3 * k + 1]! - 0.5);
      worst = Math.max(worst, Math.abs(res.distance[k]! - exact));
    }
    expect(worst).toBeLessThan(0.025);
  });

  it('ayrık bileşen NaN', () => {
    const a = plane(6);
    const b = plane(6);
    const shifted = b.positions.map((v, i) => (i % 3 === 0 ? v + 5 : v));
    const positions = Float32Array.from([...a.positions, ...shifted]);
    const off = a.positions.length / 3;
    const indices = Uint32Array.from([...a.indices, ...Array.from(b.indices, (i) => i + off)]);
    const res = heatDistance(positions, indices, [0, 0, 0])!;
    expect(Number.isFinite(res.distance[0]!)).toBe(true);
    expect(Number.isNaN(res.distance[off]!)).toBe(true);
  });
});
