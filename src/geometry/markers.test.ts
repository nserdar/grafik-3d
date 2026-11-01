import { describe, expect, it } from 'vitest';
import type { Point3 } from './curve.ts';
import { arrowMesh, mergeMeshes, pointMesh, segmentMesh } from './markers.ts';
import type { MeshData } from './mesh.ts';

const vertex = (m: MeshData, k: number): Point3 => [
  m.positions[3 * k]!,
  m.positions[3 * k + 1]!,
  m.positions[3 * k + 2]!,
];

/** Kapalı ve dışa sarımlı ağın hacmi (diverjans teoremi). */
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

const SIZE = { shaft: 0.05, headLength: 0.4, headRadius: 0.15 };

describe('pointMesh', () => {
  it('merkez çevresinde r yarıçaplı, kapalı ve dışa sarımlı küre', () => {
    const c: Point3 = [1, -2, 3];
    const r = 0.25;
    const m = pointMesh(c, r);
    for (let k = 0; k < m.positions.length / 3; k++) {
      const p = vertex(m, k);
      expect(Math.hypot(p[0] - c[0], p[1] - c[1], p[2] - c[2])).toBeCloseTo(r, 6);
    }
    // 16×10 çokyüzlü küre hacmi küre hacminden biraz küçük
    const ratio = signedVolume(m) / ((4 / 3) * Math.PI * r ** 3);
    expect(ratio).toBeGreaterThan(0.9);
    expect(ratio).toBeLessThan(1);
  });
});

describe('arrowMesh', () => {
  it('uç tam hedefte; gövde ve uç kapalı, dışa sarımlı', () => {
    const m = arrowMesh([0, 0, 0], [0, 0, 3], SIZE);
    const zs = Array.from({ length: m.positions.length / 3 }, (_, k) => vertex(m, k)[2]);
    expect(Math.max(...zs)).toBeCloseTo(3, 6);
    expect(Math.min(...zs)).toBeCloseTo(0, 6);
    // Gövde silindiri + koni hacmi
    const expected =
      Math.PI * SIZE.shaft ** 2 * (3 - SIZE.headLength) +
      (Math.PI * SIZE.headRadius ** 2 * SIZE.headLength) / 3;
    expect(signedVolume(m) / expected).toBeGreaterThan(0.9);
    expect(signedVolume(m) / expected).toBeLessThan(1.01);
  });

  it('eğik ok: tüm noktalar okun çevresinde, uç yarıçapından uzak değil', () => {
    const from: Point3 = [1, 2, 3];
    const to: Point3 = [4, -2, 3];
    const m = arrowMesh(from, to, SIZE);
    const d = [3, -4, 0].map((c) => c / 5);
    for (let k = 0; k < m.positions.length / 3; k++) {
      const p = vertex(m, k);
      const rel = [p[0] - from[0], p[1] - from[1], p[2] - from[2]];
      const along = rel[0]! * d[0]! + rel[1]! * d[1]! + rel[2]! * d[2]!;
      const off = Math.hypot(
        rel[0]! - along * d[0]!,
        rel[1]! - along * d[1]!,
        rel[2]! - along * d[2]!,
      );
      expect(along).toBeGreaterThanOrEqual(-1e-6); // Float32 konumlar
      expect(along).toBeLessThanOrEqual(5 + 1e-6);
      expect(off).toBeLessThanOrEqual(SIZE.headRadius + 1e-6);
    }
    expect(signedVolume(m)).toBeGreaterThan(0);
  });

  it('kısa ok: uç okun yarısına sığacak kadar küçülür', () => {
    const m = arrowMesh([0, 0, 0], [0.2, 0, 0], SIZE);
    const ys = Array.from({ length: m.positions.length / 3 }, (_, k) => Math.abs(vertex(m, k)[1]));
    // k = 0.2 / (2 · 0.4) = 0.25 → uç yarıçapı 0.0375
    expect(Math.max(...ys)).toBeCloseTo(0.15 * 0.25, 6); // Float32 konumlar
  });

  it('sıfır uzunlukta ok boş', () => {
    expect(arrowMesh([1, 1, 1], [1, 1, 1], SIZE).indices.length).toBe(0);
  });
});

describe('segmentMesh ve mergeMeshes', () => {
  it('doğru parçası πr²L hacimli kapalı tüp', () => {
    const r = 0.05;
    const m = segmentMesh([0, 0, 0], [2, 0, 0], r);
    const section = (12 / 2) * r * r * Math.sin((2 * Math.PI) / 12);
    expect(signedVolume(m)).toBeCloseTo(section * 2, 9);
    expect(segmentMesh([1, 1, 1], [1, 1, 1], r).indices.length).toBe(0);
  });

  it('birleştirme indeksleri kaydırır, hacimler toplanır', () => {
    const a = pointMesh([0, 0, 0], 1);
    const b = pointMesh([5, 0, 0], 1);
    const m = mergeMeshes([a, b]);
    expect(m.positions.length).toBe(a.positions.length + b.positions.length);
    expect(signedVolume(m)).toBeCloseTo(signedVolume(a) + signedVolume(b), 9);
  });
});

describe('sayısal sıfır uzunlukta ok', () => {
  it('1e-17 boyunda ok çizilmez (NaN üretmez); kısa ama gerçek ok sonludur', () => {
    const size = { shaft: 0.01, headLength: 0.05, headRadius: 0.02 };
    expect(arrowMesh([1, 2, 3], [1 + 1e-17, 2, 3], size).positions).toHaveLength(0);
    expect(arrowMesh([0, 0, 0], [1e-17, -1e-17, 0], size).positions).toHaveLength(0);
    const short = arrowMesh([0, 0, 0], [1e-6, 0, 0], size);
    expect(short.positions.length).toBeGreaterThan(0);
    expect(short.positions.every(Number.isFinite)).toBe(true);
  });
});
