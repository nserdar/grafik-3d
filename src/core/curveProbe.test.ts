import { describe, expect, it } from 'vitest';
import { arcLength, curveProbe, type CurveJet } from './curveProbe.ts';
import { bindDual, toDualSource } from './dual.ts';
import { parseExpression } from './normalize.ts';
import { preprocess } from './text.ts';

/** "(x(t), y(t), z(t))" bileşenlerinden r, r′, r″. */
function jetOf(...comps: string[]): CurveJet {
  const fs = comps.map((c) =>
    bindDual(toDualSource(parseExpression(preprocess(c)), ['t'], ['t'], 2), {}),
  );
  const tmp = new Float64Array(3);
  return (t, out) => {
    fs.forEach((f, i) => {
      f(t, tmp);
      out.set(tmp, 3 * i);
    });
  };
}

const close = (a: readonly number[], b: readonly number[], digits = 8) =>
  a.forEach((v, i) => expect(v).toBeCloseTo(b[i]!, digits));

describe('helis (a cos t, a sin t, b t)', () => {
  const [a, b] = [2, 0.5];
  const f = jetOf('2 cos(t)', '2 sin(t)', '0.5 t');
  const c = a * a + b * b;

  it.each([0, 1, 2.5])('t = %d: κ, τ, hız, Frenet çerçevesi', (t) => {
    const p = curveProbe(f, t, 0)!;
    expect(p.curvature).toBeCloseTo(a / c, 10);
    expect(p.torsion).toBeCloseTo(b / c, 6);
    expect(p.speed).toBeCloseTo(Math.sqrt(c), 10);
    // N eksene doğru yatay bakar
    close(p.N!, [-Math.cos(t), -Math.sin(t), 0]);
    // T, N, B sağ elli birim çerçeve
    const [T, N, B] = [p.T!, p.N!, p.B!];
    const crossTN = [
      T[1] * N[2] - T[2] * N[1],
      T[2] * N[0] - T[0] * N[2],
      T[0] * N[1] - T[1] * N[0],
    ];
    close(crossTN, B);
    // Yay uzunluğu = hız · t
    expect(p.arcLength).toBeCloseTo(Math.sqrt(c) * t, 8);
    // Sabit hız: a_T = 0, a_N = κ |v|²
    expect(p.tangential).toBeCloseTo(0, 10);
    expect(p.normal).toBeCloseTo((a / c) * c, 10);
  });

  it('salınım çemberi: yarıçap 1/κ, merkez r + N/κ', () => {
    const p = curveProbe(f, 0, 0)!;
    expect(p.osculating!.radius).toBeCloseTo(c / a, 10);
    close(p.osculating!.center, [a - c / a, 0, 0]);
  });
});

describe('özel durumlar', () => {
  it('düzlem çemberi: τ = 0', () => {
    const p = curveProbe(jetOf('3 cos(t)', '3 sin(t)', '1'), 0.7, 0)!;
    expect(p.curvature).toBeCloseTo(1 / 3, 10);
    expect(p.torsion).toBeCloseTo(0, 8);
  });

  it('doğru: κ = 0; N, B, τ ve salınım çemberi tanımsız', () => {
    const p = curveProbe(jetOf('t', '2t', '3'), 1, 0)!;
    expect(p.curvature).toBe(0);
    expect(p.N).toBeNull();
    expect(p.B).toBeNull();
    expect(p.torsion).toBeNaN();
    expect(p.osculating).toBeNull();
    expect(p.T).not.toBeNull();
  });

  it('|r′| = 0 (sivri nokta t³, t²): T tanımsız', () => {
    const p = curveProbe(jetOf('t^3', 't^2', '0'), 0, -1)!;
    expect(p.speed).toBe(0);
    expect(p.T).toBeNull();
  });

  it('hızlanan hareket: a_T ve a_N, a² = a_T² + a_N²', () => {
    const p = curveProbe(jetOf('t^2', 't', '0'), 1, 0)!;
    const a2 = p.acceleration.reduce((s, v) => s + v * v, 0);
    expect(p.tangential ** 2 + p.normal ** 2).toBeCloseTo(a2, 10);
    expect(p.tangential).toBeCloseTo(4 / Math.sqrt(5), 10);
  });

  it('tanım dışı: null', () => {
    expect(curveProbe(jetOf('sqrt(t)', 't', '0'), -1, 0)).toBeNull();
  });
});

it('yay uzunluğu: parabol y = x² için kapalı form', () => {
  const f = jetOf('t', 't^2', '0');
  const exact = (x: number) => (x * Math.sqrt(1 + 4 * x * x)) / 2 + Math.asinh(2 * x) / 4;
  expect(arcLength(f, 0, 2)).toBeCloseTo(exact(2), 10);
  expect(arcLength(f, 2, 0)).toBeCloseTo(-exact(2), 10);
});
