import { describe, expect, it } from 'vitest';
import { DEFAULT_BOUNDS } from '../core/bounds.ts';
import { DEFAULT_PROBE } from '../core/probe.ts';
import { classify } from '../core/classify.ts';
import { resolveObjects } from './analyze.ts';
import { newObject, type PlotObject } from './objects.ts';
import { probeable, probeOf } from './probe.ts';

function rows(...latex: string[]): PlotObject[] {
  return latex.map((l) => newObject(l));
}
const on = (o: PlotObject, at: [number, number, number] | null = null, angle = 0): PlotObject => ({
  ...o,
  probe: { ...DEFAULT_PROBE, enabled: true, at, angle },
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
    ['(u, v, u v)', true], // parametrik yüzey (Aralık 2026'dan beri)
    ['g(t)=t', false],
  ])('%s → %s', (text, expected) => {
    expect(probeable(classify(text))).toBe(expected);
  });
});

describe('eğri probu', () => {
  const curve = (t: number | null) => {
    const o = newObject('\\left(2\\cos t,2\\sin t,\\frac{t}{2}\\right)');
    return { ...o, probe: { ...DEFAULT_PROBE, enabled: true, t } };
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

  it('κ(t), τ(t) grafiği: helis boyunca sabit κ = 2/4,25, τ = 0,5/4,25', () => {
    const o = curve(1);
    const on = { ...o, probe: { ...o.probe, extras: ['plot' as const] } };
    const p = probeOf(on, resolveObjects([on]), DEFAULT_BOUNDS)!;
    if (p.kind !== 'curve') throw new Error('eğri değil');
    const plot = p.extras.plot!;
    expect(plot.t[0]).toBeCloseTo(0);
    expect(plot.t[plot.t.length - 1]).toBeCloseTo(2 * Math.PI);
    plot.kappa.forEach((k) => expect(k).toBeCloseTo(2 / 4.25, 8));
    plot.tau.forEach((k) => expect(k).toBeCloseTo(0.5 / 4.25, 5));
  });

  it('κ(t) grafiği: düzlemsel eğride τ = 0, dönüm noktasında κ = 0', () => {
    const o = newObject('\\left(t,t^3,0\\right)');
    const on = { ...o, probe: { ...DEFAULT_PROBE, enabled: true, extras: ['plot' as const] } };
    const p = probeOf(on, resolveObjects([on]), DEFAULT_BOUNDS)!;
    if (p.kind !== 'curve') throw new Error('eğri değil');
    const { t, kappa, tau } = p.extras.plot!;
    // κ = 6|t| / (1 + 9t⁴)^{3/2}
    t.forEach((x, i) => {
      expect(kappa[i]).toBeCloseTo((6 * Math.abs(x)) / (1 + 9 * x ** 4) ** 1.5, 6);
      if (Number.isFinite(tau[i])) expect(tau[i]).toBeCloseTo(0, 6);
    });
  });

  it('probeable: eğri', () => {
    expect(probeable(classify('(t, t^2, 0)'))).toBe(true);
  });
});

describe('çerçeve kipi', () => {
  const helix = (frame: 'frenet' | 'bishop', along: boolean) => {
    const o = newObject('\\left(2\\cos t,2\\sin t,\\frac{t}{2}\\right)');
    return { ...o, probe: { ...DEFAULT_PROBE, enabled: true, t: 2, frame, along } };
  };
  const view = (o: PlotObject) => {
    const p = probeOf(o, resolveObjects([o]), DEFAULT_BOUNDS);
    if (p?.kind !== 'curve') throw new Error('eğri probu bekleniyordu');
    return p;
  };

  it('Frenet: Bishop değerleri yok; eğri boyunca 24 çerçeve', () => {
    expect(view(helix('frenet', false))).toMatchObject({ bishop: null, along: null });
    expect(view(helix('frenet', true)).along).toHaveLength(24);
  });

  it('Bishop: κ² = k₁² + k₂², |θ| = τ·s', () => {
    const p = view(helix('bishop', true));
    const b = p.bishop!;
    expect(Math.hypot(b.k1, b.k2)).toBeCloseTo(p.curvature, 6);
    expect(Math.abs(b.theta)).toBeCloseTo(p.torsion * p.arcLength, 4);
    expect(p.along).toHaveLength(24);
  });
});

describe('parametrik yüzey probu', () => {
  it('küre satırı: tıklanan noktaya en yakın (u, v), K = 1/r², normal r_u × r_v yönünde', () => {
    const objects = rows('\\left(2\\sin v\\cos u,2\\sin v\\sin u,2\\cos v\\right)');
    objects[0] = on(objects[0]!, [1.2, 0.4, 1.5]);
    const p = probeOf(objects[0], resolveObjects(objects), DEFAULT_BOUNDS)!;
    expect(p.kind).toBe('parametric');
    if (p.kind !== 'parametric') return;
    expect(Math.hypot(...p.point)).toBeCloseTo(2, 9);
    // En yakın nokta: ışın yönünde küreye iz düşüm
    const r = Math.hypot(1.2, 0.4, 1.5);
    p.point.forEach((c, i) => expect(c).toBeCloseTo(([1.2, 0.4, 1.5][i]! * 2) / r, 7));
    expect(p.shape!.K).toBeCloseTo(0.25, 8);
    // Bu gösterimde (u azimut, v kutup açısı) r_u × r_v içeri bakar: n = −r/‖r‖
    p.normal.forEach((c, i) => expect(c).toBeCloseTo(-p.point[i]! / 2, 9));
  });

  it('x = f(y, z) gibi yüzeyler parametrik yazılınca prob alır', () => {
    const objects = rows('\\left(v^2-u^2,u,v\\right)');
    objects[0] = { ...on(objects[0]!, [0, 0.5, 0.5]), uRange: ['-2', '2'], vRange: ['-2', '2'] };
    const p = probeOf(objects[0], resolveObjects(objects), DEFAULT_BOUNDS)!;
    expect(p.kind).toBe('parametric');
    if (p.kind !== 'parametric') return;
    // Eyer x = v² − u²: (0,0,0)'da K = −4
    expect(p.point[0]).toBeCloseTo(p.point[2]! ** 2 - p.point[1]! ** 2, 9);
  });

  it('silindirik giriş (r = f(θ, z)) de parametrik prob alır', () => {
    const objects = rows('r=2+\\cos\\left(3\\theta\\right)');
    objects[0] = on(objects[0]!, [3, 0, 1]);
    const p = probeOf(objects[0], resolveObjects(objects), DEFAULT_BOUNDS);
    expect(p?.kind).toBe('parametric');
  });
});
