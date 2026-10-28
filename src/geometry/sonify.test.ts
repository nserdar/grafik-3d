import { describe, expect, it } from 'vitest';
import { DEFAULT_BOUNDS } from '../core/bounds.ts';
import { explicitSurface } from './explicit.ts';
import { implicitSurface } from './implicit.ts';
import { panOf, pitchOf, profileSummary, sliceProfile, zeroCrossings } from './sonify.ts';

describe('dilim profili', () => {
  it('z = x² / 4, y = 1 dilimi: profil x²/4 (x boyunca)', () => {
    const mesh = explicitSurface((x) => (x * x) / 4, 'z', DEFAULT_BOUNDS, 64);
    const p = sliceProfile(mesh, 'y', 1, [-4, 4], 81);
    p.sweep.forEach((x, k) => expect(p.z[k]).toBeCloseTo((x * x) / 4, 1));
  });

  it('x = c dilimi y boyunca süpürür: z = y', () => {
    const mesh = explicitSurface((_x, y) => y, 'z', DEFAULT_BOUNDS, 32);
    const p = sliceProfile(mesh, 'x', 2, [-3, 3], 7);
    expect(Array.from(p.z).map((v) => Math.round(v * 100) / 100)).toEqual([-3, -2, -1, 0, 1, 2, 3]);
  });

  it('küre: dilimin dışında NaN, içinde üst yarı', () => {
    const mesh = implicitSurface((x, y, z) => x * x + y * y + z * z - 9, DEFAULT_BOUNDS, 48);
    const p = sliceProfile(mesh, 'y', 0, [-5, 5], 101);
    p.sweep.forEach((x, k) => {
      if (Math.abs(x) > 3.2) expect(p.z[k]).toBeNaN();
      if (Math.abs(x) < 2.5) expect(p.z[k]).toBeCloseTo(Math.sqrt(9 - x * x), 0);
    });
    const s = profileSummary(p);
    expect(s.max!.z).toBeCloseTo(3, 0);
    expect(s.defined).toBeGreaterThan(0.5);
    expect(s.defined).toBeLessThan(0.7);
  });
});

describe('ses eşlemesi', () => {
  it('perde: alt 220 Hz, üst 880 Hz, ortası bir oktav yukarı (logaritmik)', () => {
    expect(pitchOf(-5, [-5, 5])).toBeCloseTo(220, 9);
    expect(pitchOf(5, [-5, 5])).toBeCloseTo(880, 9);
    expect(pitchOf(0, [-5, 5])).toBeCloseTo(440, 9);
    expect(pitchOf(99, [-5, 5])).toBeCloseTo(880, 9);
  });

  it('stereo: sol uç −1, sağ uç 1', () => {
    expect(panOf(-5, [-5, 5])).toBe(-1);
    expect(panOf(5, [-5, 5])).toBe(1);
    expect(panOf(0, [-5, 5])).toBe(0);
  });

  it('sıfır geçişleri: tanımsız komşu sayılmaz', () => {
    expect(zeroCrossings(Float64Array.from([1, 0.5, -0.5, -1, NaN, 1, 2, -1]))).toEqual([2, 7]);
  });
});
