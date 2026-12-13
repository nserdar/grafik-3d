import { describe, expect, it } from 'vitest';
import { adaptiveExplicit } from './adaptiveExplicit.ts';
import { explicitSurface } from './explicit.ts';
import type { MeshData } from './mesh.ts';

const box = { x: [-5, 5], y: [-5, 5], z: [-5, 5] } as const;

/** Tek üçgende kalan kenarların orta noktaları (sınır ya da çatlak). */
function openEdges(m: MeshData): [number, number, number][] {
  const count = new Map<string, number>();
  for (let t = 0; t < m.indices.length; t += 3)
    for (let s = 0; s < 3; s++) {
      const a = m.indices[t + s]!;
      const b = m.indices[t + ((s + 1) % 3)]!;
      const key = a < b ? `${a},${b}` : `${b},${a}`;
      count.set(key, (count.get(key) ?? 0) + 1);
    }
  const p = m.positions;
  return [...count]
    .filter(([, c]) => c === 1)
    .map(([k]) => {
      const [a, b] = k.split(',').map(Number) as [number, number];
      return [0, 1, 2].map((c) => (p[3 * a + c]! + p[3 * b + c]!) / 2) as [number, number, number];
    });
}

const onBorder = ([x, y]: [number, number, number]) =>
  Math.abs(Math.abs(x) - 5) < 1e-6 || Math.abs(Math.abs(y) - 5) < 1e-6;

/** Üçgenlerin en büyük düşey açıklığı. */
function maxRise(m: MeshData) {
  let r = 0;
  for (let t = 0; t < m.indices.length; t += 3) {
    const z = [0, 1, 2].map((s) => m.positions[3 * m.indices[t + s]! + 2]!);
    r = Math.max(r, Math.max(...z) - Math.min(...z));
  }
  return r;
}

describe('quadtree açık yüzey', () => {
  it('düzlem inceltilmez; tepe çevresi inceltilir; çatlak yok', () => {
    const plane = adaptiveExplicit((x, y) => 0.5 * x + 0.2 * y, 'z', box);
    expect(plane.adaptive.leaves).toBe(32 * 32);
    const peak = adaptiveExplicit((x, y) => 3 * Math.exp(-(x * x + y * y) / 0.5), 'z', box);
    expect(peak.adaptive.leaves).toBeGreaterThan(32 * 32);
    // Eşdeğer 256² ızgaranın çok altında üçgen
    expect(peak.indices.length / 3).toBeLessThan(0.25 * 2 * 256 * 256);
    // Bütün açık kenarlar kutu sınırında (T-birleşiminde çatlak yok)
    expect(openEdges(peak).every(onBorder)).toBe(true);
    // Yüzeydeki sapma: üçgen merkezleri f'ye yakın
    let err = 0;
    const p = peak.positions;
    for (let t = 0; t < peak.indices.length; t += 3) {
      const c = [0, 1, 2].map(
        (k) => [0, 1, 2].reduce((s, q) => s + p[3 * peak.indices[t + q]! + k]!, 0) / 3,
      );
      err = Math.max(err, Math.abs(c[2]! - 3 * Math.exp(-(c[0]! ** 2 + c[1]! ** 2) / 0.5)));
    }
    expect(err).toBeLessThan(0.05);
  });

  it('süreksizlik kırılır: tan x kutbunu ve tabanın basamağını geçen üçgen yok, yoğun ağda var', () => {
    /** Kutbu geçen üçgen: hem z > 2 hem z < −2 köşesi. */
    const crossing = (m: MeshData) => {
      let n = 0;
      for (let t = 0; t < m.indices.length; t += 3) {
        const z = [0, 1, 2].map((q) => m.positions[3 * m.indices[t + q]! + 2]!);
        if (Math.max(...z) > 2 && Math.min(...z) < -2) n++;
      }
      return n;
    };
    const tan = adaptiveExplicit((x) => Math.tan(x), 'z', box);
    expect(tan.adaptive.broken).toBeGreaterThan(0);
    expect(crossing(tan)).toBe(0);
    expect(crossing(explicitSurface((x) => Math.tan(x), 'z', box, 128))).toBeGreaterThan(0);

    const floor = adaptiveExplicit((x) => Math.floor(x), 'z', box);
    expect(floor.adaptive.broken).toBeGreaterThan(0);
    expect(maxRise(floor)).toBeLessThan(0.5);
    expect(maxRise(explicitSurface((x) => Math.floor(x), 'z', box, 128))).toBeGreaterThan(0.9);
  });

  it('sürekli dik fonksiyon kırılmaz', () => {
    const a = adaptiveExplicit((x) => 3 * Math.atan(40 * x), 'z', box);
    expect(a.adaptive.broken).toBe(0);
    expect(openEdges(a).every(onBorder)).toBe(true);
  });

  it('tanım kümesi kenarı: yarım küre sınırı r = 4 çemberinde, iç çatlak yok', () => {
    const a = adaptiveExplicit((x, y) => Math.sqrt(16 - x * x - y * y), 'z', box);
    const open = openEdges(a);
    expect(open.length).toBeGreaterThan(50);
    for (const e of open) expect(Math.hypot(e[0], e[1])).toBeGreaterThan(3.9);
    // Normaller yukarı
    for (let k = 2; k < a.normals.length; k += 3)
      expect(a.normals[k]!).toBeGreaterThanOrEqual(-1e-6);
  });

  it('x = f(y, z) ekseninde de normal + x', () => {
    const a = adaptiveExplicit((y, z) => Math.sin(y) * Math.cos(z), 'x', box);
    let sum = 0;
    for (let k = 0; k < a.normals.length; k += 3) sum += a.normals[k]!;
    expect(sum).toBeGreaterThan(0);
  });
});
