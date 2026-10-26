import { describe, expect, it } from 'vitest';
import { DEFAULT_BOUNDS } from '../core/bounds.ts';
import { sampleCurve, type Point3 } from './curve.ts';
import type { MeshData } from './mesh.ts';
import { tubeMesh } from './tube.ts';

const helix = (t: number): Point3 => [Math.cos(t), Math.sin(t), t / 5];

describe('sampleCurve', () => {
  it('sarmal: tek parça, noktalar eğrinin üzerinde, uçlar doğru', () => {
    const pieces = sampleCurve(helix, 0, 4 * Math.PI, DEFAULT_BOUNDS);
    expect(pieces).toHaveLength(1);
    const pts = pieces[0]!;
    for (const p of pts) expect(Math.hypot(p[0], p[1])).toBeCloseTo(1, 10);
    expect(pts[0]).toEqual(helix(0));
    expect(pts[pts.length - 1]![2]).toBeCloseTo((4 * Math.PI) / 5, 10);
  });

  it('uyarlamalı: kıvrımlı kısım düz kısımdan çok nokta alır', () => {
    // t < 0'da düz çizgi, t > 0'da sıkı sarmal (başlangıç örnekleri arasında ~1.5 rad dönüş)
    const f = (t: number): Point3 =>
      t < 0 ? [t, 0, 0] : [Math.sin(200 * t) / 5, Math.cos(200 * t) / 5 - 0.2, t];
    const pts = sampleCurve(f, -1, 1, DEFAULT_BOUNDS).flat();
    const straight = pts.filter((p) => p[2] === 0 && p[1] === 0).length;
    const curly = pts.length - straight;
    expect(curly).toBeGreaterThan(3 * straight);
  });

  it('tanımsız bölge eğriyi koparır, parçalar sınıra kadar uzanır', () => {
    // sqrt(1 - t²) yalnızca |t| ≤ 1'de tanımlı; ln(t - 1.5) yalnızca t > 1.5'te
    const f = (t: number): Point3 =>
      Math.abs(t) <= 1
        ? [t, Math.sqrt(1 - t * t), 0]
        : t > 1.5
          ? [t, Math.log(t - 1.5), 0]
          : [NaN, NaN, NaN];
    const pieces = sampleCurve(f, -2, 3, DEFAULT_BOUNDS);
    expect(pieces).toHaveLength(2);
    const [arc, log] = pieces;
    expect(arc![0]![0]).toBeCloseTo(-1, 4);
    expect(arc![arc!.length - 1]![0]).toBeCloseTo(1, 4);
    // ln parçası kutunun bir kutu boyu altına (y = -15) kadar iner
    expect(log![0]![1]).toBeGreaterThanOrEqual(-15);
    expect(log![0]![0]).toBeLessThan(1.5001);
  });

  it('kutup eğriyi koparır: (t, 1/t, 0)', () => {
    const pieces = sampleCurve((t) => [t, 1 / t, 0], -3, 3, DEFAULT_BOUNDS);
    expect(pieces).toHaveLength(2);
    for (const p of pieces.flat()) expect(Math.abs(p[1])).toBeLessThanOrEqual(15);
  });
});

/** Diverjans teoremi: kapalı ve dışa sarımlı yüzey için işaretli hacim. */
function signedVolume(m: MeshData) {
  let v = 0;
  const P = (k: number) => [m.positions[3 * k]!, m.positions[3 * k + 1]!, m.positions[3 * k + 2]!];
  for (let t = 0; t < m.indices.length; t += 3) {
    const [a, b, c] = [P(m.indices[t]!), P(m.indices[t + 1]!), P(m.indices[t + 2]!)];
    v +=
      (a[0]! * (b[1]! * c[2]! - b[2]! * c[1]!) -
        a[1]! * (b[0]! * c[2]! - b[2]! * c[0]!) +
        a[2]! * (b[0]! * c[1]! - b[1]! * c[0]!)) /
      6;
  }
  return v;
}

describe('tubeMesh', () => {
  it('düz tüp: kapalı, dışa sarımlı, hacmi ≈ πr²L', () => {
    const r = 0.1;
    const sides = 32;
    const m = tubeMesh(
      [
        [
          [0, 0, 0],
          [0, 0, 1],
          [0, 0, 3],
        ],
      ],
      r,
      sides,
    );
    // Düzgün çokgen kesit alanı: (n/2) r² sin(2π/n)
    const section = (sides / 2) * r * r * Math.sin((2 * Math.PI) / sides);
    expect(signedVolume(m)).toBeCloseTo(section * 3, 6);
  });

  it('sarmal tüp: yüzey noktaları eksenden r uzaklıkta, normaller birim ve dışa', () => {
    const r = 0.05;
    const pieces = sampleCurve(helix, 0, 4 * Math.PI, DEFAULT_BOUNDS);
    const m = tubeMesh(pieces, r, 8);
    const centers = pieces[0]!;
    const sides = 8;
    // Halka i'nin tepe noktaları centers[i]'den r uzakta (kapaklar hariç)
    for (let i = 0; i < centers.length; i += 17) {
      for (let k = 0; k < sides; k++) {
        const v = i * sides + k;
        const p = [m.positions[3 * v]!, m.positions[3 * v + 1]!, m.positions[3 * v + 2]!];
        const c = centers[i]!;
        const n = [m.normals[3 * v]!, m.normals[3 * v + 1]!, m.normals[3 * v + 2]!];
        expect(Math.hypot(p[0]! - c[0], p[1]! - c[1], p[2]! - c[2])).toBeCloseTo(r, 5);
        expect(Math.hypot(...n)).toBeCloseTo(1, 5);
        expect(
          (p[0]! - c[0]) * n[0]! + (p[1]! - c[1]) * n[1]! + (p[2]! - c[2]) * n[2]!,
        ).toBeCloseTo(r, 5);
      }
    }
    expect(signedVolume(m)).toBeGreaterThan(0);
  });

  it('çerçeve burulmaz: düz çizgide kesit dönmez', () => {
    const m = tubeMesh(
      [
        [
          [0, 0, 0],
          [1, 0, 0],
          [2, 0, 0],
          [3, 0, 0],
        ],
      ],
      1,
      4,
    );
    // Her halkanın ilk tepe noktasının yz konumu aynı kalır
    const first = (ring: number) => [m.positions[3 * ring * 4 + 1], m.positions[3 * ring * 4 + 2]];
    for (let ring = 1; ring < 4; ring++) {
      expect(first(ring)[0]).toBeCloseTo(first(0)[0]!, 6);
      expect(first(ring)[1]).toBeCloseTo(first(0)[1]!, 6);
    }
  });

  it('tek noktalık ya da sabit parça atlanır', () => {
    const m = tubeMesh(
      [
        [
          [1, 1, 1],
          [1, 1, 1],
        ],
      ],
      0.1,
    );
    expect(m.indices.length).toBe(0);
  });
});
