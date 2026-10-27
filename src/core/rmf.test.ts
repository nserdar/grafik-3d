import { describe, expect, it } from 'vitest';
import { curveProbe, type CurveJet } from './curveProbe.ts';
import { bindDual, toDualSource } from './dual.ts';
import { parseExpression } from './normalize.ts';
import { bishopFrames } from './rmf.ts';
import { preprocess } from './text.ts';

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
const dot = (a: readonly number[], b: readonly number[]) => a.reduce((s, v, i) => s + v * b[i]!, 0);

describe('Bishop çerçevesi', () => {
  const helix = jetOf('2 cos(t)', '2 sin(t)', '0.5 t');

  it('ortonormal, sağ elli; T eğrinin teğeti', () => {
    const [fr] = bishopFrames(helix, 0, 3, [2]);
    expect(Math.hypot(...fr!.M1)).toBeCloseTo(1, 12);
    expect(dot(fr!.M1, fr!.T)).toBeCloseTo(0, 12);
    expect(dot(fr!.M2, fr!.T)).toBeCloseTo(0, 12);
    const p = curveProbe(helix, 2, 0)!;
    fr!.T.forEach((v, i) => expect(v).toBeCloseTo(p.T![i]!, 12));
  });

  it('helis: Frenet normali Bishop çerçevesine göre τ·s kadar döner', () => {
    const ts = [0.5, 1.5, 3];
    const frames = bishopFrames(helix, 0, 3, ts);
    for (const fr of frames) {
      const p = curveProbe(helix, fr.t, 0)!;
      const theta = Math.atan2(dot(p.N!, fr.M2), dot(p.N!, fr.M1));
      // Başlangıçta M₁ = N; açı burulmanın yay uzunluğuna göre integrali kadar.
      expect(Math.abs(theta)).toBeCloseTo(p.torsion * p.arcLength, 4);
    }
  });

  it('düzlem eğrisi (çember): τ = 0, Bishop = Frenet', () => {
    const circle = jetOf('cos(t)', 'sin(t)', '0');
    const [fr] = bishopFrames(circle, 0, 5, [5]);
    const p = curveProbe(circle, 5, 0)!;
    expect(dot(fr!.M1, p.N!)).toBeCloseTo(1, 6);
  });

  it('büküm noktası (t, t³): Frenet normali takla atar, Bishop sürekli', () => {
    const cubic = jetOf('t', 't^3', '0');
    const [a, b] = bishopFrames(cubic, -1, 1, [-0.3, 0.3]);
    expect(dot(a!.M1, b!.M1)).toBeGreaterThan(0.9);
    const na = curveProbe(cubic, -0.3, -1)!.N!;
    const nb = curveProbe(cubic, 0.3, -1)!.N!;
    expect(dot(na, nb)).toBeLessThan(-0.5);
    // t = 0'da κ = 0: Frenet yok, Bishop var
    expect(curveProbe(cubic, 0, -1)!.N).toBeNull();
    expect(bishopFrames(cubic, -1, 1, [0])).toHaveLength(1);
  });

  it('başlangıçta κ = 0 (doğru parçası): herhangi bir dik vektörle başlar', () => {
    const [fr] = bishopFrames(jetOf('t', '2t', '0'), 0, 1, [1]);
    expect(dot(fr!.M1, fr!.T)).toBeCloseTo(0, 12);
  });
});
