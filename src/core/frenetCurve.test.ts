import { describe, expect, it } from 'vitest';
import { frenetCurve } from './frenetCurve.ts';

const { PI, hypot } = Math;

describe("κ(s), τ(s)'den eğri (Frenet–Serret)", () => {
  it('sabit κ, τ = 0: yarıçapı 1/κ olan çember, tam turda kapanır', () => {
    const k = 0.5;
    const c = frenetCurve(
      () => k,
      () => 0,
      0,
      (2 * PI) / k,
    )!;
    expect(c.gap).toBeLessThan(1e-9);
    // Merkez (0, 1/κ, 0): her nokta oradan 1/κ uzakta, düzlemde
    for (const p of c.points.filter((_, i) => i % 97 === 0)) {
      expect(hypot(p[0], p[1] - 1 / k)).toBeCloseTo(1 / k, 9);
      expect(p[2]).toBeCloseTo(0, 12);
    }
  });

  it('sabit κ, τ: helis; yarıçap κ/(κ² + τ²), adım 2πτ/(κ² + τ²)', () => {
    const k = 1;
    const t = 0.5;
    const w = hypot(k, t);
    const L = (2 * PI) / w; // bir tur
    const c = frenetCurve(
      () => k,
      () => t,
      0,
      L,
    )!;
    const end = c.points[c.points.length - 1]!;
    // Bir turda eksen yönünde (τ/ω) L kadar ilerler; eksen = Darboux vektörü yönü (τ, 0, κ)/ω
    const pitch = (2 * PI * t) / (w * w);
    expect(hypot(...end)).toBeCloseTo(pitch, 8);
    expect((end[0] * t + end[2] * k) / w).toBeCloseTo(pitch, 8);
    expect(c.drift).toBeLessThan(1e-9);
  });

  it('κ = 0: doğru parçası', () => {
    const c = frenetCurve(
      () => 0,
      () => 3,
      0,
      4,
    )!;
    const end = c.points[c.points.length - 1]!;
    expect(end[0]).toBeCloseTo(4, 12);
    expect(hypot(end[1], end[2])).toBeLessThan(1e-12);
  });

  it('κ(s) = s: klotoid (Euler spirali) düzlemde, Fresnel integralleri', () => {
    const c = frenetCurve(
      (s) => s,
      () => 0,
      0,
      1,
    )!;
    const end = c.points[c.points.length - 1]!;
    // x = ∫cos(s²/2), y = ∫sin(s²/2) (0..1)
    expect(end[0]).toBeCloseTo(0.9752877, 6);
    expect(end[1]).toBeCloseTo(0.163714, 6);
    expect(end[2]).toBeCloseTo(0, 12);
  });

  it('tanımsız κ: oraya kadar olan parça', () => {
    const c = frenetCurve(
      (s) => (s < 1 ? 1 : NaN),
      () => 0,
      0,
      2,
      100,
    )!;
    expect(c.points.length).toBe(50);
  });
});
