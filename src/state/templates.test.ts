import { describe, expect, it } from 'vitest';
import { DEFAULT_BOUNDS } from '../core/bounds.ts';
import { evaluateText } from '../core/boundsText.ts';
import { runIntegral } from '../geometry/integralJob.ts';
import { resolveObjects } from './analyze.ts';
import { curlOf } from './curl.ts';
import { EXAMPLES } from './examples.ts';
import { fluxOf } from './flux.ts';
import { integralJob } from './IntegralSync.ts';
import { newObject } from './objects.ts';

const { PI } = Math;

function load(id: string) {
  const ex = EXAMPLES.find((e) => e.id === id)!;
  const objects = ex.scene.objects.map((o) => ({ ...newObject(), ...o }));
  const b = ex.scene.bounds;
  const bounds = {
    x: b.x.map(evaluateText) as [number, number],
    y: b.y.map(evaluateText) as [number, number],
    z: b.z.map(evaluateText) as [number, number],
  };
  return { objects, resolution: resolveObjects(objects), bounds };
}

const integral = (id: string, latexIncludes: string) => {
  const { objects, resolution, bounds } = load(id);
  const obj = objects.find((o) => o.latex.includes(latexIncludes))!;
  return runIntegral(integralJob(obj, objects, resolution, bounds ?? DEFAULT_BOUNDS)!);
};

describe('şablonların fiziği', () => {
  it('tuzak: çizgi girdabı — ∮ = 2π ama ∬ curl = 0 (Stokes uyuşmaz)', () => {
    const r = integral('trap-vortex', 'stokes');
    expect(r.lhs!.value).toBeCloseTo(2 * PI, 6);
    expect(Math.abs(r.rhs!.value)).toBeLessThan(1e-6);
  });

  it('Rankine: dışarıda curl ≈ 0 ama halkada dolaşım 2πR²', () => {
    expect(integral('rankine', 'lineint').value!.value).toBeCloseTo(2 * PI, 4);
    const { objects, resolution, bounds } = load('rankine');
    const field = objects.find((o) => o.latex.startsWith('F='))!;
    expect(curlOf(field, resolution, bounds)!.omega).toBeCloseTo(0, 6);
  });

  it('tuzak: kayma akışı — düz çizgiler, curl = (0, 0, −1), çark döner', () => {
    const { objects, resolution, bounds } = load('trap-shear');
    const c = curlOf(objects[0]!, resolution, bounds)!;
    expect(c.curl).toEqual([0, 0, -1]);
    expect(c.omega).toBeCloseTo(-0.5, 12);
  });

  it('tuzak: eyer akışı — dışa akıyor gibi ama Φ = 0', () => {
    const { objects, resolution, bounds } = load('trap-saddle');
    const f = fluxOf(objects[0]!, resolution, bounds)!;
    expect(Math.abs(f.flux)).toBeLessThan(1e-10);
    expect(f.divergence).toBe(0);
  });

  it('rijit dönme: çark her yerde ω kadar döner', () => {
    const { objects, resolution, bounds } = load('rigid');
    const field = objects.find((o) => o.latex.startsWith('F='))!;
    expect(curlOf(field, resolution, bounds)!.omega).toBeCloseTo(1, 12);
  });

  it('kaynak ve kuyu: kaynağı saran küreden akı 4π', () => {
    const { objects, resolution, bounds } = load('source-sink');
    expect(fluxOf(objects[0]!, resolution, bounds)!.flux).toBeCloseTo(4 * PI, 4);
  });
});
