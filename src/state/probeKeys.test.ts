import { describe, expect, it } from 'vitest';
import { DEFAULT_BOUNDS } from '../core/bounds.ts';
import { DEFAULT_PROBE, type Vec3 } from '../core/probe.ts';
import { resolveObjects } from './analyze.ts';
import { newObject, type PlotObject } from './objects.ts';
import { probeOf } from './probe.ts';
import { keyboardProbe, stepProbe, tangentBasis } from './probeKeys.ts';

const on = (latex: string, probe: Partial<PlotObject['probe']> = {}): PlotObject => {
  const o = newObject(latex);
  return { ...o, probe: { ...DEFAULT_PROBE, enabled: true, ...probe } };
};
const step = (obj: PlotObject, dx: number, dy: number, turn = 0) => {
  const next = stepProbe(obj, resolveObjects([obj]), DEFAULT_BOUNDS, { dx, dy, turn })!;
  const moved = { ...obj, probe: next };
  return { next, probe: probeOf(moved, resolveObjects([moved]), DEFAULT_BOUNDS)! };
};
// Varsayılan kutu ±5: kaba adım 10/50 = 0,2
const STEP = 0.2;

describe('klavyeyle prob', () => {
  it('z = f(x, y): x, y adımı, z yüzeyde; Shift beşte bir; [ ] yön açısı', () => {
    const obj = on('z=x^2', { at: [1, 0, 0] });
    const { probe } = step(obj, 1, 0);
    expect(probe.point[0]).toBeCloseTo(1 + STEP, 12);
    expect(probe.point[2]).toBeCloseTo((1 + STEP) ** 2, 12);
    expect(step(obj, 0, 0.2).probe.point[1]).toBeCloseTo(0.2 * STEP, 12);
    expect(step(obj, 0, 0, 0.5).next.angle).toBeCloseTo(obj.probe.angle + 0.5, 12);
  });

  it('kutu kenarında durur', () => {
    const obj = on('z=x', { at: [4.9, 0, 0] });
    expect(step(obj, 1, 0).probe.point[0]).toBeCloseTo(5, 12);
  });

  it('örtük küre: teğet düzlemde adım, yüzeyde kalır (ekvatorda da)', () => {
    for (const at of [
      [0, 0, 2],
      [2, 0, 0],
    ] as Vec3[]) {
      const obj = on('x^2+y^2+z^2=4', { at });
      const { probe } = step(obj, 1, 0);
      expect(Math.hypot(...probe.point)).toBeCloseTo(2, 8);
      const moved = Math.hypot(...probe.point.map((c, i) => c - at[i]!));
      expect(moved).toBeGreaterThan(0.15);
      expect(moved).toBeLessThan(0.25);
    }
  });

  it('teğet taban birimdik ve normale dik', () => {
    for (const n of [
      [0, 0, 1],
      [1, 0, 0],
      [0.6, 0, 0.8],
    ] as Vec3[]) {
      const [a, b] = tangentBasis(n);
      const dot = (x: Vec3, y: Vec3) => x[0] * y[0] + x[1] * y[1] + x[2] * y[2];
      expect(dot(a, n)).toBeCloseTo(0, 12);
      expect(dot(b, n)).toBeCloseTo(0, 12);
      expect(dot(a, b)).toBeCloseTo(0, 12);
      expect(Math.hypot(...b)).toBeCloseTo(1, 12);
    }
  });

  it('parametrik yüzey: (u, v) aralığın %1i kadar ilerler', () => {
    const obj = on('\\left(2\\sin v\\cos u,2\\sin v\\sin u,2\\cos v\\right)', {
      at: [1.2, 0.4, 1.5],
    });
    const before = probeOf(obj, resolveObjects([obj]), DEFAULT_BOUNDS)!;
    const { probe } = step(obj, 1, -1);
    if (before.kind !== 'parametric' || probe.kind !== 'parametric') throw new Error('tür');
    expect(probe.uv[0] - before.uv[0]).toBeCloseTo((2 * Math.PI) / 100, 6);
    expect(probe.uv[1] - before.uv[1]).toBeCloseTo(-Math.PI / 100, 6);
  });

  it('eğri: t aralığın %1i kadar; uçta durur', () => {
    const obj = on('\\left(\\cos t,\\sin t,t\\right)', { t: 1 });
    const { probe } = step(obj, 1, 0);
    expect(probe.kind === 'curve' && probe.t).toBeCloseTo(1 + (2 * Math.PI) / 100, 12);
    const end = on('\\left(\\cos t,\\sin t,t\\right)', { t: 2 * Math.PI });
    expect(step(end, 1, 0).next.t).toBeCloseTo(2 * Math.PI, 12);
  });

  it('hedef: açık ve görünür ilk prob', () => {
    const a = { ...on('z=x'), visible: false };
    const b = newObject('z=y');
    const c = on('z=x+y');
    const objects = [a, b, c];
    expect(keyboardProbe(objects, resolveObjects(objects), DEFAULT_BOUNDS)?.obj.id).toBe(c.id);
    expect(keyboardProbe([b], resolveObjects([b]), DEFAULT_BOUNDS)).toBeNull();
  });
});
