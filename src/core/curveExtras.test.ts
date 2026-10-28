import { describe, expect, it } from 'vitest';
import {
  curvatureComb,
  curveSamples,
  darboux,
  evolute,
  osculatingSphere,
  tantrix,
} from './curveExtras.ts';
import { curveProbe, type CurveJet } from './curveProbe.ts';

/** Kapalı formda r, r′, r″ veren jet. */
const jetOf =
  (r: (t: number) => number[][]): CurveJet =>
  (t, out) => {
    const [p, v, a] = r(t);
    for (let i = 0; i < 3; i++) {
      out[3 * i] = p![i]!;
      out[3 * i + 1] = v![i]!;
      out[3 * i + 2] = a![i]!;
    }
  };

const [A, Bh] = [2, 1];
/** Helis (a cos t, a sin t, b t): κ = a/(a² + b²), τ = b/(a² + b²). */
const helix = jetOf((t) => [
  [A * Math.cos(t), A * Math.sin(t), Bh * t],
  [-A * Math.sin(t), A * Math.cos(t), Bh],
  [-A * Math.cos(t), -A * Math.sin(t), 0],
]);
const circle = jetOf((t) => [
  [3 * Math.cos(t), 3 * Math.sin(t), 0],
  [-3 * Math.sin(t), 3 * Math.cos(t), 0],
  [-3 * Math.cos(t), -3 * Math.sin(t), 0],
]);

describe('eğri ekstraları', () => {
  it('çemberin evolütü tek nokta (merkez); düzlemsel olduğu için salınım küresi yok', () => {
    const pieces = evolute(curveSamples(circle, [0, Math.PI], 16), 100);
    expect(pieces).toHaveLength(1);
    for (const c of pieces[0]!) for (const v of c) expect(Math.abs(v)).toBeLessThan(1e-9);
    expect(osculatingSphere(circle, curveProbe(circle, 0.4, 0)!, 0)).toBeNull();
  });

  it('helisin evolütü yarıçapı b²/a olan helis', () => {
    const [piece] = evolute(curveSamples(helix, [0, 2 * Math.PI], 24), 100);
    for (const c of piece!) expect(Math.hypot(c[0], c[1])).toBeCloseTo((Bh * Bh) / A, 6);
  });

  it('helisin tantriksi z = b/√(a² + b²) yüksekliğinde çember', () => {
    const [piece] = tantrix(curveSamples(helix, [0, 2 * Math.PI], 24));
    for (const T of piece!.T) expect(T[2]).toBeCloseTo(Bh / Math.hypot(A, Bh), 9);
    expect(piece!.t[0]).toBe(0);
  });

  it('helis: Darboux ω = τT + κB, |ω| = 1/√(a² + b²) ve sabit (eksene paralel)', () => {
    const w = darboux(curveProbe(helix, 0.7, 0)!)!;
    expect(Math.hypot(...w)).toBeCloseTo(1 / Math.hypot(A, Bh), 6);
    expect(Math.abs(w[0])).toBeLessThan(1e-6);
    expect(Math.abs(w[1])).toBeLessThan(1e-6);
  });

  it('helis: κ sabit ⇒ ρ′ = 0, salınım küresi salınım çemberiyle aynı merkez ve yarıçap', () => {
    const p = curveProbe(helix, 1.1, 0)!;
    const s = osculatingSphere(helix, p, 0)!;
    expect(s.radius).toBeCloseTo(p.osculating!.radius, 5);
    s.center.forEach((v, i) => expect(v).toBeCloseTo(p.osculating!.center[i]!, 5));
  });

  it('eğrilik tarağı: en eğri yerde diş en uzun, doğru parçasında boy 0', () => {
    // r(t) = (t, t², 0): κ en büyük t = 0'da
    const parabola = jetOf((t) => [
      [t, t * t, 0],
      [1, 2 * t, 0],
      [0, 2, 0],
    ]);
    const teeth = curvatureComb(curveSamples(parabola, [-1, 1], 20), 1);
    const len = teeth.map((d) => Math.hypot(d.tip[0] - d.base[0], d.tip[1] - d.base[1]));
    expect(len[10]).toBeCloseTo(1, 9);
    expect(len[0]!).toBeLessThan(len[10]!);
    // Dişler eğrilik merkezinin tersine (aşağı) bakar
    expect(teeth[10]!.tip[1]).toBeLessThan(0);
  });

  it('bükük kübik (t, t², t³): salınım küresi eğriye 3. mertebeden değer (sapma ~δ⁴)', () => {
    const cubic = jetOf((t) => [
      [t, t * t, t * t * t],
      [1, 2 * t, 3 * t * t],
      [0, 2, 6 * t],
    ]);
    const t0 = 0.5;
    const s = osculatingSphere(cubic, curveProbe(cubic, t0, 0)!, 0)!;
    const gap = (d: number) => {
      const t = t0 + d;
      return Math.abs(
        Math.hypot(t - s.center[0], t * t - s.center[1], t ** 3 - s.center[2]) - s.radius,
      );
    };
    // δ yarıya inince sapma ~16 kat küçülür (4. mertebe); salınım çemberinde bu ~8 kat olurdu
    expect(gap(0.02) / gap(0.01)).toBeGreaterThan(12);
    expect(gap(0.01)).toBeLessThan(1e-6);
  });
});
