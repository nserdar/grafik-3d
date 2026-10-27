import { describe, expect, it } from 'vitest';
import {
  boundaryCirculation,
  centroid,
  coneVolumeIntegral,
  integrate,
  isClosed,
  lineIntegral,
  surfaceFlux,
  type SurfaceFn,
} from './integrals.ts';
import type { Vec3 } from './probe.ts';

const { sin, cos, PI } = Math;

/** R yarıçaplı küre, (θ, φ): kutup açısı ve boylam; r_θ × r_φ dışa bakar. */
const sphereTP =
  (R: number): SurfaceFn =>
  (th, ph) => ({
    p: [R * sin(th) * cos(ph), R * sin(th) * sin(ph), R * cos(th)],
    su: [R * cos(th) * cos(ph), R * cos(th) * sin(ph), -R * sin(th)],
    sv: [-R * sin(th) * sin(ph), R * sin(th) * cos(ph), 0],
  });

const disk: SurfaceFn = (r, th) => ({
  p: [r * cos(th), r * sin(th), 0],
  su: [cos(th), sin(th), 0],
  sv: [-r * sin(th), r * cos(th), 0],
});
const hemisphere: SurfaceFn = (th, ph) => sphereTP(1)(th, ph);

const rot = (p: Vec3): Vec3 => [-p[1], p[0], 0];
const curlRot = (): Vec3 => [0, 0, 2];

describe('integrate', () => {
  it('pürüzsüz ve tepeli fonksiyonlar', () => {
    expect(integrate(sin, 0, PI).value).toBeCloseTo(2, 12);
    expect(integrate((x) => 1 / (1e-4 + x * x), -1, 1).value).toBeCloseTo(
      (2 / 1e-2) * Math.atan(100),
      6,
    );
    expect(integrate(() => NaN, 0, 1).value).toBeNaN();
  });
});

describe('çizgi integrali ve akı', () => {
  it('dönme alanı birim çemberde 2π; gradyan alanında kapalı eğride 0', () => {
    const circle = (t: number) => ({
      r: [cos(t), sin(t), 0] as Vec3,
      dr: [-sin(t), cos(t), 0] as Vec3,
    });
    expect(lineIntegral(rot, circle, [0, 2 * PI]).value).toBeCloseTo(2 * PI, 10);
    const grad = (p: Vec3): Vec3 => [2 * p[0] * p[1], p[0] * p[0], 0];
    expect(lineIntegral(grad, circle, [0, 2 * PI]).value).toBeCloseTo(0, 10);
  });

  it('(0, 0, 1) birim diskten π', () => {
    expect(surfaceFlux(() => [0, 0, 1], disk, [0, 1], [0, 2 * PI]).value).toBeCloseTo(PI, 10);
  });
});

describe('Stokes', () => {
  it('disk ve yarım küre: aynı sınır, aynı sonuç (2π)', () => {
    for (const [S, u, v] of [
      [disk, [0, 1], [0, 2 * PI]],
      [hemisphere, [0, PI / 2], [0, 2 * PI]],
    ] as const) {
      const lhs = boundaryCirculation(rot, S, u, v);
      const rhs = surfaceFlux(curlRot, S, u, v);
      expect(lhs.value).toBeCloseTo(2 * PI, 8);
      expect(rhs.value).toBeCloseTo(2 * PI, 8);
    }
  });
});

describe('diverjans teoremi', () => {
  const S = sphereTP(2);
  const u = [0, PI] as const;
  const v = [0, 2 * PI] as const;

  it('küre kapalı; düz disk kapalı değil', () => {
    expect(isClosed(S, u, v, 1e-6)).toBe(true);
    expect(isClosed(disk, [0, 1], [0, 2 * PI], 1e-6)).toBe(false);
  });

  it('F = r: akı = ∭ 3 dV = 4πR³', () => {
    const c = centroid(S, u, v);
    expect(surfaceFlux((p) => p, S, u, v).value).toBeCloseTo(32 * PI, 6);
    expect(coneVolumeIntegral(() => 3, S, u, v, c).value).toBeCloseTo(32 * PI, 6);
  });

  it('merkez dışında koni de doğru (işaretli Jacobian)', () => {
    const g = (p: Vec3) => p[0] * p[0];
    // ∭ x² dV, R = 2 küre: (4π/15) R⁵
    expect(coneVolumeIntegral(g, S, u, v, [0.5, -0.3, 0.2]).value).toBeCloseTo(
      ((4 * PI) / 15) * 32,
      5,
    );
  });

  it('karşı örnek: r/|r|³ tekil; akı 4π ama hacimde div = 0', () => {
    const F = (p: Vec3): Vec3 => {
      const r3 = Math.hypot(...p) ** 3;
      return [p[0] / r3, p[1] / r3, p[2] / r3];
    };
    expect(surfaceFlux(F, S, u, v).value).toBeCloseTo(4 * PI, 6);
    expect(coneVolumeIntegral(() => 0, S, u, v, [0, 0, 0]).value).toBe(0);
  });
});
