import { describe, expect, it } from 'vitest';
import { DEFAULT_BOUNDS } from '../core/bounds.ts';
import { implicitSurface } from './implicit.ts';
import type { MeshData } from './mesh.ts';

const vertex = (m: MeshData, k: number) =>
  [m.positions[3 * k]!, m.positions[3 * k + 1]!, m.positions[3 * k + 2]!] as const;

/** Diverjans teoremi: kapalı ve dışa sarımlı yüzey için işaretli hacim. */
function signedVolume(m: MeshData) {
  let v = 0;
  for (let t = 0; t < m.indices.length; t += 3) {
    const [a, b, c] = [0, 1, 2].map((o) => vertex(m, m.indices[t + o]!));
    v +=
      (a![0] * (b![1] * c![2] - b![2] * c![1]) -
        a![1] * (b![0] * c![2] - b![2] * c![0]) +
        a![2] * (b![0] * c![1] - b![1] * c![0])) /
      6;
  }
  return v;
}

function area(m: MeshData) {
  let s = 0;
  for (let t = 0; t < m.indices.length; t += 3) {
    const [a, b, c] = [0, 1, 2].map((o) => vertex(m, m.indices[t + o]!));
    const u = [b![0] - a![0], b![1] - a![1], b![2] - a![2]];
    const w = [c![0] - a![0], c![1] - a![1], c![2] - a![2]];
    s +=
      Math.hypot(
        u[1]! * w[2]! - u[2]! * w[1]!,
        u[2]! * w[0]! - u[0]! * w[2]!,
        u[0]! * w[1]! - u[1]! * w[0]!,
      ) / 2;
  }
  return s;
}

/** Kapalı yüzeyde her kenar tam iki üçgene aittir ve iki yönde birer kez geçilir. */
function isClosedAndConsistent(m: MeshData) {
  const directed = new Map<string, number>();
  for (let t = 0; t < m.indices.length; t += 3) {
    for (let e = 0; e < 3; e++) {
      const key = `${m.indices[t + e]}>${m.indices[t + ((e + 1) % 3)]}`;
      directed.set(key, (directed.get(key) ?? 0) + 1);
    }
  }
  for (const [key, count] of directed) {
    const [a, b] = key.split('>');
    if (count !== 1 || directed.get(`${b}>${a}`) !== 1) return false;
  }
  return true;
}

describe('implicitSurface', () => {
  const r = 3;
  const sphere = implicitSurface((x, y, z) => x * x + y * y + z * z - r * r, DEFAULT_BOUNDS, 48);

  it('küre: tepe noktaları yüzeyin üzerinde', () => {
    for (let k = 0; k < sphere.positions.length / 3; k++) {
      expect(Math.hypot(...vertex(sphere, k))).toBeCloseTo(r, 6);
    }
  });

  it('küre: hacim ve alan formüllere %1 içinde uyar', () => {
    expect(signedVolume(sphere) / ((4 / 3) * Math.PI * r ** 3)).toBeCloseTo(1, 2);
    expect(area(sphere) / (4 * Math.PI * r * r)).toBeCloseTo(1, 2);
  });

  it('küre: kapalı, sarım tutarlı ve dışa dönük', () => {
    expect(isClosedAndConsistent(sphere)).toBe(true);
    expect(signedVolume(sphere)).toBeGreaterThan(0);
  });

  it('küre: normaller ∇f yönünde (radyal, dışa)', () => {
    for (let k = 0; k < sphere.positions.length / 3; k++) {
      const p = vertex(sphere, k);
      const len = Math.hypot(...p);
      const dot =
        (sphere.normals[3 * k]! * p[0] +
          sphere.normals[3 * k + 1]! * p[1] +
          sphere.normals[3 * k + 2]! * p[2]) /
        len;
      expect(dot).toBeCloseTo(1, 4);
    }
  });

  it('tor: hacim 2π²Rr²', () => {
    const R = 3;
    const rr = 1;
    const torus = implicitSurface(
      (x, y, z) => (Math.hypot(x, y) - R) ** 2 + z * z - rr * rr,
      DEFAULT_BOUNDS,
      64,
    );
    expect(isClosedAndConsistent(torus)).toBe(true);
    expect(signedVolume(torus) / (2 * Math.PI ** 2 * R * rr * rr)).toBeCloseTo(1, 2);
  });

  it('kutup yüzey sayılmaz: 1/x = 1 yalnızca x = 1 düzlemi', () => {
    const m = implicitSurface((x) => 1 / x - 1, DEFAULT_BOUNDS, 40);
    expect(m.indices.length).toBeGreaterThan(0);
    for (let k = 0; k < m.positions.length / 3; k++) expect(vertex(m, k)[0]).toBeCloseTo(1, 4);
  });

  it('kökü olmayan fonksiyon boş ağ verir', () => {
    const m = implicitSurface((x, y, z) => x * x + y * y + z * z + 1, DEFAULT_BOUNDS, 16);
    expect(m.indices.length).toBe(0);
  });

  it('tanımsız bölge atlanır: sqrt(x) = 1 → x = 1 düzlemi', () => {
    const m = implicitSurface((x) => Math.sqrt(x) - 1, DEFAULT_BOUNDS, 32);
    expect(m.indices.length).toBeGreaterThan(0);
    for (let k = 0; k < m.positions.length / 3; k++) expect(vertex(m, k)[0]).toBeCloseTo(1, 4);
  });

  it('64³ küre hızlı üretilir', () => {
    const t0 = performance.now();
    implicitSurface((x, y, z) => x * x + y * y + z * z - 16, DEFAULT_BOUNDS, 64);
    expect(performance.now() - t0).toBeLessThan(300);
  });
});
