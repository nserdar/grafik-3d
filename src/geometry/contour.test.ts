import { describe, expect, it } from 'vitest';
import { DEFAULT_BOUNDS } from '../core/bounds.ts';
import { zeroSet } from './contour.ts';
import { explicitSurface } from './explicit.ts';
import { implicitSurface } from './implicit.ts';

const values = (pos: Float32Array, f: (x: number, y: number, z: number) => number) => {
  const v = new Float64Array(pos.length / 3);
  for (let i = 0; i < v.length; i++) v[i] = f(pos[3 * i]!, pos[3 * i + 1]!, pos[3 * i + 2]!);
  return v;
};

describe('zeroSet', () => {
  it('paraboloidin z = 4 kesiti: yarıçapı 2 olan tek kapalı çember', () => {
    const mesh = explicitSurface((x, y) => x * x + y * y, 'z', DEFAULT_BOUNDS, 64);
    const lines = zeroSet(
      mesh,
      values(mesh.positions, (_x, _y, z) => z - 4),
    );
    expect(lines).toHaveLength(1);
    const l = lines[0]!;
    expect(l[0]).toEqual(l[l.length - 1]); // kapalı
    for (const p of l) {
      expect(Math.hypot(p[0], p[1])).toBeCloseTo(2, 1);
      expect(p[2]).toBeCloseTo(4, 6);
    }
  });

  it('kürenin düzlemle kesişimi: z = 1 düzlemi, yarıçap √8', () => {
    const mesh = implicitSurface((x, y, z) => x * x + y * y + z * z - 9, DEFAULT_BOUNDS, 48);
    const lines = zeroSet(
      mesh,
      values(mesh.positions, (_x, _y, z) => z - 1),
    );
    expect(lines).toHaveLength(1); // paylaşılmayan düğümler de zincirlenir
    const all = lines.flat();
    expect(all.length).toBeGreaterThan(20);
    for (const p of all) expect(Math.hypot(p[0], p[1])).toBeCloseTo(Math.sqrt(8), 1);
  });

  it('eyer z = xy kesiti z = 0: iki açık doğru (eksenler)', () => {
    const mesh = explicitSurface((x, y) => x * y + 0.01, 'z', DEFAULT_BOUNDS, 40);
    const lines = zeroSet(
      mesh,
      values(mesh.positions, (_x, _y, z) => z),
    );
    expect(lines.length).toBe(2);
    for (const l of lines) expect(l[0]).not.toEqual(l[l.length - 1]);
  });

  it('kesişim yoksa boş', () => {
    const mesh = explicitSurface(() => 1, 'z', DEFAULT_BOUNDS, 10);
    expect(
      zeroSet(
        mesh,
        values(mesh.positions, (_x, _y, z) => z - 3),
      ),
    ).toEqual([]);
  });
});
