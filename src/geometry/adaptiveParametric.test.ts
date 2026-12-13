import { describe, expect, it } from 'vitest';
import { adaptiveParametric } from './adaptiveParametric.ts';
import { eulerCharacteristic } from './curvatureMap.ts';
import { parametricSurface } from './parametric.ts';
import type { Point3 } from './curve.ts';

const box = { x: [-5, 5], y: [-5, 5], z: [-5, 5] } as const;
const TAU = 2 * Math.PI;
const sphere = (u: number, v: number): Point3 => [
  2 * Math.sin(v) * Math.cos(u),
  2 * Math.sin(v) * Math.sin(u),
  2 * Math.cos(v),
];
const torus = (u: number, v: number): Point3 => [
  (3 + Math.cos(v)) * Math.cos(u),
  (3 + Math.cos(v)) * Math.sin(u),
  Math.sin(v),
];

describe('quadtree parametrik yüzey', () => {
  it('küre: kapalı (χ = 2), normaller (kutup dahil) yüzeye dik ve tutarlı yönde', () => {
    const m = adaptiveParametric(sphere, [0, TAU], [0, Math.PI], box);
    expect(m.adaptive.wrapU).toBe(true);
    expect(eulerCharacteristic(m.positions, m.indices)).toBe(2);
    for (let v = 0; v < m.positions.length; v += 3) {
      const p = [m.positions[v]!, m.positions[v + 1]!, m.positions[v + 2]!];
      const n = [m.normals[v]!, m.normals[v + 1]!, m.normals[v + 2]!];
      // r_u × r_v bu parametrelemede içe bakar (yoğun ağdaki gibi): n · p/|p| ≈ −1
      expect((n[0]! * p[0]! + n[1]! * p[1]! + n[2]! * p[2]!) / 2).toBeLessThan(-0.99);
    }
    // Yoğun 128² ağdan az üçgen, yüzey sapması küçük
    expect(m.indices.length / 3).toBeLessThan(2 * 127 * 127);
    let err = 0;
    const p = m.positions;
    for (let t = 0; t < m.indices.length; t += 3) {
      const c = [0, 1, 2].map(
        (k) => [0, 1, 2].reduce((s, q) => s + p[3 * m.indices[t + q]! + k]!, 0) / 3,
      );
      err = Math.max(err, 2 - Math.hypot(c[0]!, c[1]!, c[2]!));
    }
    expect(err).toBeLessThan(0.01);
  });

  it('tor: iki yönde dikiş, kapalı (χ = 0)', () => {
    const m = adaptiveParametric(torus, [0, TAU], [0, TAU], box);
    expect(m.adaptive.wrapU && m.adaptive.wrapV).toBe(true);
    expect(eulerCharacteristic(m.positions, m.indices)).toBe(0);
  });

  it('dikişte farklı incelme: yalnızca u = 0 çevresi kıvrımlı yüzey yine çatlaksız', () => {
    // Silindir, u ≈ 0'da dar bir tümsek (dikiş bir yanda incelir, öbür yanda değil)
    const bump = (u: number, v: number): Point3 => {
      const r = 2 + 0.5 * Math.exp(-((Math.sin((u - 0.06) / 2) / 0.015) ** 2));
      return [r * Math.cos(u), r * Math.sin(u), v];
    };
    const m = adaptiveParametric(bump, [0, TAU], [-2, 2], box);
    expect(m.adaptive.wrapU).toBe(true);
    // Açık silindir: χ = 0 ancak sınırlı yüzeyde eulerCharacteristic null döner;
    // kapakları denetlemek yerine dikişteki kenarları say: her iç kenar iki üçgende
    const key = (k: number) =>
      [0, 1, 2].map((c) => Math.round(m.positions[3 * k + c]! * 1e5)).join(',');
    const edges = new Map<string, number>();
    for (let t = 0; t < m.indices.length; t += 3)
      for (let s = 0; s < 3; s++) {
        const a = key(m.indices[t + s]!);
        const b = key(m.indices[t + ((s + 1) % 3)]!);
        const e = a < b ? `${a}|${b}` : `${b}|${a}`;
        edges.set(e, (edges.get(e) ?? 0) + 1);
      }
    for (const [e, n] of edges) {
      if (n === 2) continue;
      // Tek üçgenli kenarlar yalnızca alt ve üst sınırda (z = ±2)
      const zs = e.split('|').map((s) => Number(s.split(',')[2]) / 1e5);
      expect(zs.every((z) => Math.abs(Math.abs(z) - 2) < 1e-4)).toBe(true);
    }
  });

  it('tanım sınırı: kısmen tanımlı yüzeyde kenar ikiye bölmeyle bulunur', () => {
    // r = sqrt(1 − v²)… v ∈ [−1,5; 1,5]: |v| > 1'de tanımsız
    const f = (u: number, v: number): Point3 => {
      const r = Math.sqrt(1 - v * v);
      return [r * Math.cos(u), r * Math.sin(u), v];
    };
    const m = adaptiveParametric(f, [0, TAU], [-1.5, 1.5], box);
    let zmax = 0;
    for (let k = 2; k < m.positions.length; k += 3)
      zmax = Math.max(zmax, Math.abs(m.positions[k]!));
    expect(zmax).toBeGreaterThan(0.999);
    expect(m.params!.length / 2).toBe(m.positions.length / 3);
  });

  it('düzlem inceltilmez; yoğun ağla aynı şekil', () => {
    const plane = (u: number, v: number): Point3 => [u, v, 0.3 * u];
    const m = adaptiveParametric(plane, [-2, 2], [-2, 2], box);
    expect(m.adaptive.leaves).toBe(32 * 32);
    const d = parametricSurface(plane, [-2, 2], [-2, 2], box, 33, 33);
    expect(m.positions.length).toBe(d.positions.length + 3 * 32 * 32);
  });
});
