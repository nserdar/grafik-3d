import { describe, expect, it } from 'vitest';
import { DEFAULT_BOUNDS } from '../core/bounds.ts';
import { arParts, axisParts } from './ar.ts';
import { extent } from './meshOps.ts';
import type { ExportPart } from './formats.ts';

const part = (positions: number[]): ExportPart => ({
  name: 'p',
  tris: { positions: Float32Array.from(positions), colors: null },
  color: [1, 0, 0],
  opacity: 1,
});

describe('AR modeli', () => {
  it('en uzun kenar sizeM, en alt nokta zeminde, xy ortalı', () => {
    const p = part([1, 1, 2, 5, 1, 2, 1, 3, 4]); // 4 × 2 × 2
    const [out] = arParts([p], DEFAULT_BOUNDS, { sizeM: 0.3, axes: false });
    const e = extent(out!.tris.positions);
    expect(e.max[0]! - e.min[0]!).toBeCloseTo(0.3, 6);
    expect(e.min[2]).toBeCloseTo(0, 6);
    expect(e.min[0]! + e.max[0]!).toBeCloseTo(0, 6);
    expect(e.min[1]! + e.max[1]!).toBeCloseTo(0, 6);
  });

  it('eksenler: üç silindir, kutu boyunca, orijinden; ölçeğe katılır', () => {
    const axes = axisParts(DEFAULT_BOUNDS);
    expect(axes.map((a) => a.name)).toEqual(['x-axis', 'y-axis', 'z-axis']);
    const ex = extent(axes[0]!.tris.positions);
    expect(ex.min[0]).toBeCloseTo(-5, 6);
    expect(ex.max[0]).toBeCloseTo(5, 6);
    expect(Math.abs(ex.max[1]!)).toBeLessThan(0.1);
    const out = arParts([part([0, 0, 0, 1, 0, 0, 0, 1, 0])], DEFAULT_BOUNDS, {
      sizeM: 1,
      axes: true,
    });
    expect(out).toHaveLength(4);
    const all = out.map((p) => extent(p.tris.positions));
    expect(Math.min(...all.map((e) => e.min[2]!))).toBeCloseTo(0, 6);
    expect(Math.max(...all.map((e) => e.max[0]! - e.min[0]!))).toBeCloseTo(1, 2);
  });
});
