import { describe, expect, it } from 'vitest';
import { DEFAULT_BOUNDS } from '../core/bounds.ts';
import { classify } from '../core/classify.ts';
import { resolveObjects } from './analyze.ts';
import { newObject, type PlotObject } from './objects.ts';
import { probeable, probeOf } from './probe.ts';

function rows(...latex: string[]): PlotObject[] {
  return latex.map((l) => newObject(l));
}
const on = (o: PlotObject, at: [number, number, number] | null = null, angle = 0): PlotObject => ({
  ...o,
  probe: { enabled: true, at, angle, t: null },
});

describe('probeOf', () => {
  it('kapalıyken null', () => {
    const objects = rows('z=x^2');
    expect(probeOf(objects[0]!, resolveObjects(objects), DEFAULT_BOUNDS)).toBeNull();
  });

  it('açık yüzey: parametre değeriyle; konum yoksa kutu ortası', () => {
    const objects = rows('z=ax^2', 'a=3');
    objects[0] = on(objects[0]!, [1, 0, 99]);
    const p = probeOf(objects[0], resolveObjects(objects), DEFAULT_BOUNDS)!;
    expect(p).toMatchObject({ kind: 'explicit', point: [1, 0, 3], gradient: [6, 0] });
    const centered = on(objects[0]);
    expect(
      probeOf(centered, resolveObjects([centered, objects[1]!]), DEFAULT_BOUNDS)!.point,
    ).toEqual([0, 0, 0]);
  });

  it('f(x, y) tanımı yüzey olarak problanır', () => {
    const objects = rows('f\\left(x,y\\right)=xy');
    objects[0] = on(objects[0]!, [2, 3, 0]);
    expect(probeOf(objects[0], resolveObjects(objects), DEFAULT_BOUNDS)).toMatchObject({
      point: [2, 3, 6],
      gradient: [3, 2],
    });
  });

  it('örtük yüzey: nokta yüzeye taşınır', () => {
    const objects = rows('x^2+y^2+z^2=4');
    objects[0] = on(objects[0]!, [0, 0, 2.1]);
    const p = probeOf(objects[0], resolveObjects(objects), DEFAULT_BOUNDS)!;
    expect(p.kind).toBe('implicit');
    expect(p.point[2]).toBeCloseTo(2, 10);
  });

  it('hatalı satır ya da tanımsız parametre: null', () => {
    const objects = [on(rows('z=bx')[0]!)];
    expect(probeOf(objects[0]!, resolveObjects(objects), DEFAULT_BOUNDS)).toBeNull();
  });
});

describe('probeable', () => {
  it.each([
    ['z=x^2', true],
    ['x^2+y^2+z^2=1', true],
    ['f(x,y)=x', true],
    ['x=y^2', false], // yalnızca z = f(x, y)
    ['(u, v, u v)', false],
    ['g(t)=t', false],
  ])('%s → %s', (text, expected) => {
    expect(probeable(classify(text))).toBe(expected);
  });
});

describe('eğri probu', () => {
  const curve = (t: number | null) => {
    const o = newObject('\\left(2\\cos t,2\\sin t,\\frac{t}{2}\\right)');
    return { ...o, probe: { enabled: true, at: null, angle: 0, t } };
  };

  it('t yoksa aralığın ortası; yay uzunluğu aralığın başından', () => {
    const o = curve(null);
    const p = probeOf(o, resolveObjects([o]), DEFAULT_BOUNDS)!;
    expect(p.kind).toBe('curve');
    if (p.kind !== 'curve') return;
    expect(p.t).toBeCloseTo(Math.PI);
    expect(p.arcLength).toBeCloseTo(Math.PI * Math.sqrt(4.25), 8);
    expect(p.curvature).toBeCloseTo(2 / 4.25, 10);
  });

  it('t aralığa sıkıştırılır', () => {
    const o = curve(100);
    const p = probeOf(o, resolveObjects([o]), DEFAULT_BOUNDS)!;
    expect(p.kind === 'curve' && p.t).toBeCloseTo(2 * Math.PI);
  });

  it('probeable: eğri', () => {
    expect(probeable(classify('(t, t^2, 0)'))).toBe(true);
  });
});
