import { describe, expect, it } from 'vitest';
import { DEFAULT_BOUNDS } from '../core/bounds.ts';
import type { Point3 } from './curve.ts';
import type { MeshData } from './mesh.ts';
import { parametricSurface } from './parametric.ts';

const vertex = (m: MeshData, k: number): Point3 => [
  m.positions[3 * k]!,
  m.positions[3 * k + 1]!,
  m.positions[3 * k + 2]!,
];
const normal = (m: MeshData, k: number): Point3 => [
  m.normals[3 * k]!,
  m.normals[3 * k + 1]!,
  m.normals[3 * k + 2]!,
];
const dot = (a: Point3, b: Point3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const len = (a: Point3) => Math.hypot(...a);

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

const TAU = 2 * Math.PI;

describe('parametricSurface', () => {
  const r = 2;
  const sphere = parametricSurface(
    (u, v) => [r * Math.cos(u) * Math.sin(v), r * Math.sin(u) * Math.sin(v), r * Math.cos(v)],
    [0, TAU],
    [0, Math.PI],
    DEFAULT_BOUNDS,
    96,
    64,
  );

  it('küre: noktalar yüzeyde, alan 4πr² (%1)', () => {
    for (let k = 0; k < sphere.positions.length / 3; k++) {
      expect(len(vertex(sphere, k))).toBeCloseTo(r, 6);
    }
    expect(area(sphere) / (4 * Math.PI * r * r)).toBeCloseTo(1, 2);
  });

  it('küre: tüm normaller radyal ve birim — kutuplar ile dikiş dahil', () => {
    for (let k = 0; k < sphere.positions.length / 3; k++) {
      const p = vertex(sphere, k);
      const n = normal(sphere, k);
      expect(len(n)).toBeCloseTo(1, 6);
      // Yön (içe/dışa) önemsiz: yüzey iki yüzlü çiziliyor.
      expect(Math.abs(dot(n, p)) / r).toBeCloseTo(1, 3);
    }
  });

  it('tor: u ve v yönünde kapanma algılanır, dikişte normal sürekli', () => {
    const nu = 48;
    const nv = 32;
    const m = parametricSurface(
      (u, v) => [(3 + Math.cos(v)) * Math.cos(u), (3 + Math.cos(v)) * Math.sin(u), Math.sin(v)],
      [0, TAU],
      [0, TAU],
      DEFAULT_BOUNDS,
      nu,
      nv,
    );
    for (let j = 0; j < nv; j++) {
      // Sütun 0 ile sütun nu−1 aynı noktalar: normalleri de aynı olmalı.
      expect(dot(normal(m, j * nu), normal(m, nu - 1 + j * nu))).toBeCloseTo(1, 6);
    }
    for (let i = 0; i < nu; i++) {
      expect(dot(normal(m, i), normal(m, i + (nv - 1) * nu))).toBeCloseTo(1, 6);
    }
    // Alan: 4π²Rr = 4π²·3·1
    expect(area(m) / (4 * Math.PI ** 2 * 3)).toBeCloseTo(1, 2);
  });

  it('kapanmayan yüzeyde dikiş varsayılmaz (yarım silindir)', () => {
    const nu = 16;
    const m = parametricSurface(
      (u, v) => [Math.cos(u), Math.sin(u), v],
      [0, Math.PI],
      [-1, 1],
      DEFAULT_BOUNDS,
      nu,
      8,
    );
    // Uçlardaki normaller (+x ve −x civarı) neredeyse ters; dikiş sanılıp ortalansaydı
    // birbirine yakın çıkarlardı. Tek yönlü fark yarım adım eğiklik verir (~cos 12°).
    expect(dot(normal(m, 0), normal(m, nu - 1))).toBeLessThan(-0.95);
  });

  it('tanımsız bölge (u,v) uzayında sınıra kadar doldurulur: birim disk üzerindeki yarım küre', () => {
    const m = parametricSurface(
      (u, v) => [u, v, Math.sqrt(1 - u * u - v * v)],
      [-1, 1],
      [-1, 1],
      DEFAULT_BOUNDS,
      48,
      48,
    );
    // Yarım küre alanı 2π
    expect(area(m) / (2 * Math.PI)).toBeCloseTo(1, 1);
  });

  it('kutunun çok dışındaki noktalar atlanır', () => {
    const m = parametricSurface(
      (u, v) => [u, v, 1 / (u * u + v * v)],
      [-1, 1],
      [-1, 1],
      DEFAULT_BOUNDS,
      21,
      21,
    );
    for (let k = 0; k < m.positions.length / 3; k++) {
      expect(m.positions[3 * k + 2]!).toBeLessThanOrEqual(15);
    }
    expect(m.indices.length).toBeGreaterThan(0);
  });
});

describe('(u, v) öznitelikleri', () => {
  it('düğüm başına [0, 1] aralığında (u, v); sınır noktaları kenar üzerinde', () => {
    // Birim disk: u yarıçap, v açı; u > 0.8 tanımsız
    const m = parametricSurface(
      (u, v) => (u > 0.8 ? [NaN, NaN, NaN] : [u * Math.cos(v), u * Math.sin(v), 0]),
      [0, 1],
      [0, 2 * Math.PI],
      DEFAULT_BOUNDS,
      11,
      9,
    );
    const uv = m.params!;
    expect(uv.length / 2).toBe(m.positions.length / 3);
    expect([uv[0], uv[1]]).toEqual([0, 0]);
    expect(uv[2 * 10]).toBeCloseTo(1);
    // Sınır noktalarının u'su yarıçapına eşit (u aralığı [0, 1])
    for (let k = 11 * 9; k < uv.length / 2; k++) {
      const r = Math.hypot(m.positions[3 * k]!, m.positions[3 * k + 1]!);
      expect(uv[2 * k]!).toBeCloseTo(r, 2);
    }
  });
});
