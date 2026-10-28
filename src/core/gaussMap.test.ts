import { describe, expect, it } from 'vitest';
import { DEFAULT_BOUNDS } from '../core/bounds.ts';
import { explicitSurface } from '../geometry/explicit.ts';
import { implicitSurface } from '../geometry/implicit.ts';
import { gaussPatch } from './gaussMap.ts';

describe('Gauss haritası yaması', () => {
  it('küre r = 3: görüntü alanı / alan ≈ 1/r² = 1/9', () => {
    const m = implicitSurface((x, y, z) => x * x + y * y + z * z - 9, DEFAULT_BOUNDS, 64);
    const g = gaussPatch(m.positions, m.normals, m.indices, [0, 0, 3], 0.9);
    expect(g.triangles.length).toBeGreaterThan(10);
    expect(g.ratio).toBeCloseTo(1 / 9, 2);
  });

  it('eyer z = (x² − y²)/2 tepesinde: oran ≈ K = −1 (görüntü ters yönlü)', () => {
    const m = explicitSurface((x, y) => (x * x - y * y) / 2, 'z', DEFAULT_BOUNDS, 160);
    const g = gaussPatch(m.positions, m.normals, m.indices, [0, 0, 0], 0.25);
    expect(g.ratio).toBeLessThan(0);
    expect(g.ratio).toBeCloseTo(-1, 1);
  });

  it('düzlem: görüntü tek nokta, oran 0; yama dışarıdaysa NaN', () => {
    const m = explicitSurface((x, y) => 0.3 * x - y, 'z', DEFAULT_BOUNDS, 32);
    const g = gaussPatch(m.positions, m.normals, m.indices, [0, 0, 0], 1);
    expect(Math.abs(g.ratio)).toBeLessThan(1e-9);
    expect(gaussPatch(m.positions, m.normals, m.indices, [99, 99, 99], 1).ratio).toBeNaN();
  });
});
