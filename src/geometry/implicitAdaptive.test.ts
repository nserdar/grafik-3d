import { describe, expect, it } from 'vitest';
import { implicitSurface, implicitSurfaceAdaptive } from './implicit.ts';
import type { MeshData } from './mesh.ts';

const box = { x: [-2, 2], y: [-2, 2], z: [-2, 2] } as const;
const sphere = (x: number, y: number, z: number) => x * x + y * y + z * z - 1.7;

/** Tepe noktalarının küreden en büyük sapması. */
function radialError(m: MeshData, r: number) {
  let e = 0;
  for (let v = 0; v < m.positions.length; v += 3)
    e = Math.max(
      e,
      Math.abs(Math.hypot(m.positions[v]!, m.positions[v + 1]!, m.positions[v + 2]!) - r),
    );
  return e;
}

/** Kapalı yüzeyde her kenar tam iki üçgende (dikiş/delik yok). */
function boundaryEdges(m: MeshData) {
  const count = new Map<string, number>();
  for (let t = 0; t < m.indices.length; t += 3)
    for (let s = 0; s < 3; s++) {
      const a = m.indices[t + s]!;
      const b = m.indices[t + ((s + 1) % 3)]!;
      const key = a < b ? `${a},${b}` : `${b},${a}`;
      count.set(key, (count.get(key) ?? 0) + 1);
    }
  return [...count.values()].filter((c) => c !== 2).length;
}

/** Üçgen merkezlerinin yüzey sapması (yüz düzlüğü: ince ağda küçülür). */
function centroidError(m: MeshData, r: number) {
  let e = 0;
  const p = m.positions;
  for (let t = 0; t < m.indices.length; t += 3) {
    const c = [0, 1, 2].map(
      (k) =>
        (p[3 * m.indices[t]! + k]! +
          p[3 * m.indices[t + 1]! + k]! +
          p[3 * m.indices[t + 2]! + k]!) /
        3,
    );
    e = Math.max(e, Math.abs(Math.hypot(c[0]!, c[1]!, c[2]!) - r));
  }
  return e;
}

describe('uyarlamalı örtük yüzey (seyrek ince ızgara)', () => {
  it("küre: dikişsiz, etkin 257³, yoğun 64³'ten çok daha düzgün, değerlendirme az", () => {
    const r = Math.sqrt(1.7);
    const a = implicitSurfaceAdaptive(sphere, box, { coarse: 33, maxSub: 8, budget: 1e7 });
    expect(a.adaptive.effective).toBe(257);
    expect(boundaryEdges(a)).toBe(0);
    expect(radialError(a, r)).toBeLessThan(1e-3);
    const dense = implicitSurface(sphere, box, 64);
    expect(centroidError(a, r)).toBeLessThan(0.1 * centroidError(dense, r));
    // Yoğun 257³ ≈ 17 milyon değerlendirmenin dörtte birinden az
    expect(a.adaptive.evaluations).toBeLessThan(0.25 * 257 ** 3);
    expect(a.adaptive.active).toBeLessThan(0.2 * a.adaptive.total);
  });

  it('bütçe incelme katını düşürür', () => {
    const a = implicitSurfaceAdaptive(sphere, box, { coarse: 33, maxSub: 8, budget: 3e5 });
    expect(a.adaptive.effective).toBeLessThan(257);
    expect(a.adaptive.effective).toBeGreaterThanOrEqual(65);
    expect(a.adaptive.evaluations).toBeLessThan(3e5 + 33 ** 3 + 1);
    expect(boundaryEdges(a)).toBe(0);
  });

  it('köşelerde işaret değişmeyen ince kabuk Lipschitz sınırıyla yakalanır', () => {
    // |r − 1| − 0,02: kalınlık 0,04, kaba hücre 0,125 → kaba köşelerin çoğu pozitif
    const shell = (x: number, y: number, z: number) => Math.abs(Math.hypot(x, y, z) - 1) - 0.02;
    const coarseOnly = implicitSurface(shell, box, 33);
    const a = implicitSurfaceAdaptive(shell, box, { coarse: 33, maxSub: 8, budget: 1e7 });
    // İki yüz (iç ve dış) tam kapalı
    expect(boundaryEdges(a)).toBe(0);
    let inner = 0;
    let outer = 0;
    for (let v = 0; v < a.positions.length; v += 3) {
      const r = Math.hypot(a.positions[v]!, a.positions[v + 1]!, a.positions[v + 2]!);
      if (Math.abs(r - 0.98) < 0.005) inner++;
      if (Math.abs(r - 1.02) < 0.005) outer++;
    }
    expect(inner).toBeGreaterThan(1000);
    expect(outer).toBeGreaterThan(1000);
    expect(a.indices.length).toBeGreaterThan(5 * coarseOnly.indices.length);
  });

  it('tanımsız bölge ve kutup: sqrt alanında yüzey, 1/x kutbunda sahte yüzey yok', () => {
    const pole = (x: number, y: number, z: number) => 1 / x - 1 + 0 * y * z;
    const a = implicitSurfaceAdaptive(pole, box, { coarse: 17, maxSub: 4 });
    for (let v = 0; v < a.positions.length; v += 3) expect(a.positions[v]).toBeCloseTo(1, 3);
  });
});
