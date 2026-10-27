import { describe, expect, it } from 'vitest';
import { DEFAULT_BOUNDS } from '../core/bounds.ts';
import { explicitSurface } from '../geometry/explicit.ts';
import { implicitSurface } from '../geometry/implicit.ts';
import { boundaryEdges, clipToBox, thicken, weld } from './meshOps.ts';

/** İndeksli ağ → indekssiz üçgenler. */
const unindex = (positions: Float32Array, indices: Uint32Array | Uint16Array) => {
  const out = new Float32Array(indices.length * 3);
  for (let i = 0; i < indices.length; i++)
    out.set(positions.subarray(3 * indices[i]!, 3 * indices[i]! + 3), 3 * i);
  return out;
};

/** Toplam alan. */
const area = (p: Float32Array) => {
  let s = 0;
  for (let t = 0; t < p.length; t += 9) {
    const e1 = [0, 1, 2].map((i) => p[t + 3 + i]! - p[t + i]!);
    const e2 = [0, 1, 2].map((i) => p[t + 6 + i]! - p[t + i]!);
    s +=
      Math.hypot(
        e1[1]! * e2[2]! - e1[2]! * e2[1]!,
        e1[2]! * e2[0]! - e1[0]! * e2[2]!,
        e1[0]! * e2[1]! - e1[1]! * e2[0]!,
      ) / 2;
  }
  return s;
};

/** Kapalı ağın hacmi (diverjans teoremi): Σ a · (b × c) / 6. Yön tutarlıysa pozitif. */
const volume = (p: Float32Array) => {
  let s = 0;
  for (let t = 0; t < p.length; t += 9) {
    const [ax, ay, az, bx, by, bz, cx, cy, cz] = Array.from(p.subarray(t, t + 9));
    s +=
      ax! * (by! * cz! - bz! * cy!) - ay! * (bx! * cz! - bz! * cx!) + az! * (bx! * cy! - by! * cx!);
  }
  return s / 6;
};

const square = Float32Array.from([0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 0, 0, 1, 1, 0, 0, 1, 0]);

describe('kutuya kırpma', () => {
  it('kutuyu aşan kare yalnızca içteki parçası kadar kalır; renkler ara değerlenir', () => {
    const big = Float32Array.from([-2, -2, 0, 2, -2, 0, 2, 2, 0, -2, -2, 0, 2, 2, 0, -2, 2, 0]);
    const colors = new Float32Array(18).fill(0.5);
    const box = { x: [-1, 1], y: [-1, 1], z: [-1, 1] } as const;
    const r = clipToBox({ positions: big, colors }, box);
    expect(area(r.positions)).toBeCloseTo(4, 6);
    for (const v of r.positions) expect(Math.abs(v)).toBeLessThanOrEqual(1 + 1e-6);
    expect(r.colors!.length).toBe(r.positions.length);
    expect(r.colors!.every((c) => Math.abs(c - 0.5) < 1e-6)).toBe(true);
  });

  it('tamamen dışarıdaki üçgen atılır, tanımsız köşeli üçgen atılır', () => {
    const out = Float32Array.from([6, 6, 6, 7, 6, 6, 6, 7, 6, 0, 0, 0, NaN, 0, 0, 0, 1, 0]);
    expect(clipToBox({ positions: out, colors: null }, DEFAULT_BOUNDS).positions.length).toBe(0);
  });
});

describe('kalınlaştırma', () => {
  it('kare → kapalı kutu: hacim alan × kalınlık, her kenar iki üçgende', () => {
    const solid = thicken(square, 0.2, 1e-6);
    expect(volume(solid)).toBeCloseTo(0.2, 6);
    const { indices } = weld(solid, 1e-6);
    expect(boundaryEdges(indices)).toEqual([]);
  });

  it('paraboloid parçası (açık, eğri): su geçirmez ve hacmi ≈ alan × h', () => {
    const mesh = explicitSurface((x, y) => (x * x + y * y) / 10, 'z', DEFAULT_BOUNDS, 24);
    const tris = unindex(mesh.positions, mesh.indices);
    const h = 0.05;
    const solid = thicken(tris, h, 1e-6);
    expect(boundaryEdges(weld(solid, 1e-6).indices)).toEqual([]);
    expect(Math.abs(volume(solid))).toBeCloseTo(area(tris) * h, 1);
  });

  it('kapalı yüzey (küre) olduğu gibi kalır', () => {
    const mesh = implicitSurface((x, y, z) => x * x + y * y + z * z - 4, DEFAULT_BOUNDS, 24);
    const tris = unindex(mesh.positions, mesh.indices);
    expect(thicken(tris, 0.1, 1e-5)).toBe(tris);
  });
});
