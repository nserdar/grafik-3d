import { describe, expect, it } from 'vitest';
import { DEFAULT_BOUNDS, type Bounds } from '../core/bounds.ts';
import { explicitSurface } from './explicit.ts';
import type { MeshData } from './mesh.ts';

const UNIT: Bounds = { x: [-1, 1], y: [-1, 1], z: [-1, 1] };

const triangles = (m: MeshData) => m.indices.length / 3;

function normalAt(m: MeshData, k: number) {
  return [m.normals[3 * k], m.normals[3 * k + 1], m.normals[3 * k + 2]].map(
    (v) => Math.round(v! * 1e6) / 1e6,
  );
}

/** Üçgenlerin xy düzlemine izdüşümünün işaretli toplam alanı (+: saat yönünün tersi). */
function signedProjectedArea(m: MeshData) {
  let sum = 0;
  for (let t = 0; t < m.indices.length; t += 3) {
    const [a, b, c] = [m.indices[t]!, m.indices[t + 1]!, m.indices[t + 2]!];
    const ax = m.positions[3 * a]!;
    const ay = m.positions[3 * a + 1]!;
    const bx = m.positions[3 * b]! - ax;
    const by = m.positions[3 * b + 1]! - ay;
    const cx = m.positions[3 * c]! - ax;
    const cy = m.positions[3 * c + 1]! - ay;
    sum += (bx * cy - by * cx) / 2;
  }
  return sum;
}

const projectedArea = (m: MeshData) => Math.abs(signedProjectedArea(m));

describe('explicitSurface', () => {
  it('düzlem: n × n düğüm, 2(n-1)² üçgen, normal +z', () => {
    const m = explicitSurface(() => 0.5, 'z', UNIT, 3);
    expect(m.positions.length).toBe(9 * 3);
    expect(triangles(m)).toBe(8);
    for (let k = 0; k < 9; k++) expect(normalAt(m, k)).toEqual([0, 0, 1]);
    expect(m.positions[2]).toBe(0.5);
  });

  it.each([
    ['x', [1, 0, 0]],
    ['y', [0, 1, 0]],
  ] as const)('%s = sabit düzlemin normali + eksen yönünde', (axis, normal) => {
    const m = explicitSurface(() => 0, axis, UNIT, 4);
    expect(normalAt(m, 5)).toEqual(normal);
  });

  it('eğimli düzlemin normali (-a, -b, 1) yönünde', () => {
    const m = explicitSurface((x, y) => 2 * x + 3 * y, 'z', UNIT, 5);
    const len = Math.hypot(2, 3, 1);
    const n = normalAt(m, 12);
    expect(n[0]).toBeCloseTo(-2 / len, 5);
    expect(n[1]).toBeCloseTo(-3 / len, 5);
    expect(n[2]).toBeCloseTo(1 / len, 5);
  });

  it('düğümler doğru eksenlere yerleşir: y = f(z, x)', () => {
    const m = explicitSurface((z) => z, 'y', UNIT, 2);
    // düğüm 1: i=1 → a = z = 1, j=0 → b = x = -1, y = f = 1  →  (x, y, z) = (-1, 1, 1)
    expect([m.positions[3], m.positions[4], m.positions[5]]).toEqual([-1, 1, 1]);
  });

  it('tanımsız bölgede üçgen üretmez, sınırı ikiye bölmeyle bulur (yarım düzlem)', () => {
    // Düğümler x = -1, -0.5, 0, 0.5, 1; tanım sınırı x = 0 tam bir düğüm sütunu.
    const m = explicitSurface((x) => (x >= 0 ? 1 : NaN), 'z', UNIT, 5);
    expect(projectedArea(m)).toBeCloseTo(2, 6); // [0,1] × [-1,1]
  });

  it('tanım sınırı hücrenin ortasından geçse de alan doğru çıkar', () => {
    const m = explicitSurface((x) => (x >= 0.3 ? 1 : NaN), 'z', UNIT, 5);
    expect(projectedArea(m)).toBeCloseTo(0.7 * 2, 3);
  });

  it('yarım küre: kenar noktaları çemberin üzerinde, izdüşüm alanı πr²', () => {
    const r = 4;
    const m = explicitSurface((x, y) => Math.sqrt(r * r - x * x - y * y), 'z', DEFAULT_BOUNDS, 64);
    expect(projectedArea(m) / (Math.PI * r * r)).toBeCloseTo(1, 2);
    // Izgara dışında eklenen sınır noktaları
    for (let k = 64 * 64; k < m.positions.length / 3; k++) {
      const [x, y, z] = [m.positions[3 * k]!, m.positions[3 * k + 1]!, m.positions[3 * k + 2]!];
      expect(Math.hypot(x, y)).toBeCloseTo(r, 2);
      expect(z).toBeLessThan(0.3);
    }
  });

  it('aşırı değerleri bir kutu boyu payla kırpar, ∞ tanımsız sayılır', () => {
    const m = explicitSurface((x, y) => 1 / (x * x + y * y), 'z', UNIT, 3);
    // Orta düğüm (0, 0) → ∞ → tanımsız; köşe (−1, −1) → 0.5
    expect(m.positions[2]).toBe(0.5);
    const zs = Array.from({ length: m.positions.length / 3 }, (_, k) => m.positions[3 * k + 2]!);
    expect(Math.max(...zs)).toBeLessThanOrEqual(3);
    // Tek tanımsız nokta (0, 0): alan neredeyse tüm kare
    expect(projectedArea(m)).toBeCloseTo(4, 2);
  });

  it('normaller birim uzunlukta ve üçgenlerin yönüyle uyumlu', () => {
    const m = explicitSurface((x, y) => Math.sqrt(9 - x * x - y * y), 'z', DEFAULT_BOUNDS, 32);
    for (let t = 0; t < m.indices.length; t += 3) {
      const k = m.indices[t]!;
      const n = [m.normals[3 * k]!, m.normals[3 * k + 1]!, m.normals[3 * k + 2]!];
      expect(Math.hypot(...n)).toBeCloseTo(1, 4);
      expect(n[2]).toBeGreaterThan(-1e-3); // yarım kürenin dışına (yukarı) bakar
    }
    expect(signedProjectedArea(m)).toBeGreaterThan(0); // sarım yönü +z'ye bakıyor
  });

  it('128 × 128 ızgara hızlı üretilir', () => {
    const t0 = performance.now();
    const m = explicitSurface((x, y) => Math.sin(x) * Math.cos(y), 'z', DEFAULT_BOUNDS, 128);
    const ms = performance.now() - t0;
    expect(triangles(m)).toBe(2 * 127 * 127);
    expect(ms).toBeLessThan(200);
  });
});
