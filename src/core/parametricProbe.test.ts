import { describe, expect, it } from 'vitest';
import { parametricProbe, projectToParametric, type SurfaceJet } from './probe.ts';

/** Küre r = 2: (2 sin v cos u, 2 sin v sin u, 2 cos v) ve türevleri. */
const sphere: SurfaceJet = (u, v, out) => {
  const [cu, su, cv, sv] = [Math.cos(u), Math.sin(u), Math.cos(v), Math.sin(v)];
  const R = 2;
  out.set([R * sv * cu, -R * sv * su, R * cv * cu, -R * sv * cu, -R * cv * su, -R * sv * cu], 0);
  out.set([R * sv * su, R * sv * cu, R * cv * su, -R * sv * su, R * cv * cu, -R * sv * su], 6);
  out.set([R * cv, 0, -R * sv, 0, 0, -R * cv], 12);
};

/** Tor R = 3, r = 1. */
const torus: SurfaceJet = (u, v, out) => {
  const [cu, su, cv, sv] = [Math.cos(u), Math.sin(u), Math.cos(v), Math.sin(v)];
  const w = 3 + cv;
  out.set([w * cu, -w * su, -sv * cu, -w * cu, sv * su, -cv * cu], 0);
  out.set([w * su, w * cu, -sv * su, -w * su, -sv * cu, -cv * su], 6);
  out.set([sv, 0, cv, 0, 0, -sv], 12);
};

describe('parametrik yüzey probu', () => {
  it('küre: nokta, birim normal dışa, K = 1/4, umbilik; teğetler normale dik', () => {
    const p = parametricProbe(sphere, 0.7, 1.1)!;
    const r = Math.hypot(...p.point);
    expect(r).toBeCloseTo(2, 12);
    p.normal.forEach((c, i) => expect(Math.abs(c)).toBeCloseTo(Math.abs(p.point[i]! / 2), 12));
    expect(p.shape!.K).toBeCloseTo(0.25, 10);
    expect(p.shape!.umbilic).toBe(true);
    const dot = (a: number[], b: number[]) => a.reduce((s, x, i) => s + x * b[i]!, 0);
    expect(dot(p.ru, p.normal)).toBeCloseTo(0, 12);
    expect(dot(p.rv, p.normal)).toBeCloseTo(0, 12);
  });

  it('tor: dışta K = 1/(r(R + r)) > 0, içte K < 0; asal yönler dik', () => {
    const out = parametricProbe(torus, 0.4, 0)!;
    expect(out.shape!.K).toBeCloseTo(1 / 4, 10);
    const inner = parametricProbe(torus, 0.4, Math.PI)!;
    expect(inner.shape!.K).toBeCloseTo(-1 / 2, 10);
    const s = out.shape!;
    expect(s.dir1.reduce((a, x, i) => a + x * s.dir2[i]!, 0)).toBeCloseTo(0, 10);
  });

  it('kutupta (r_u = 0) prob yok', () => {
    expect(parametricProbe(sphere, 0.3, 0)).toBeNull();
  });

  it('izdüşüm: yüzeydeki noktanın (u, v)si geri bulunur; dıştaki nokta en yakına iner', () => {
    const p = parametricProbe(sphere, 1.3, 0.9)!;
    const uv = projectToParametric(sphere, p.point, [0, 2 * Math.PI], [0, Math.PI])!;
    expect(uv[0]).toBeCloseTo(1.3, 9);
    expect(uv[1]).toBeCloseTo(0.9, 9);
    const far = p.point.map((c) => c * 1.5) as [number, number, number];
    const back = projectToParametric(sphere, far, [0, 2 * Math.PI], [0, Math.PI])!;
    expect(back[0]).toBeCloseTo(1.3, 8);
    expect(back[1]).toBeCloseTo(0.9, 8);
  });

  it('tor: iç ve dış dilim ayrılır', () => {
    for (const v of [0.3, 2.8, 4.4]) {
      const q = parametricProbe(torus, 2.1, v)!.point;
      const uv = projectToParametric(torus, q, [0, 2 * Math.PI], [0, 2 * Math.PI])!;
      const back = parametricProbe(torus, uv[0], uv[1])!.point;
      back.forEach((c, i) => expect(c).toBeCloseTo(q[i]!, 9));
    }
  });
});
