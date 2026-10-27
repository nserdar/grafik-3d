import { describe, expect, it } from 'vitest';
import { DEFAULT_BOUNDS } from '../core/bounds.ts';
import { runJob } from '../geometry/jobs.ts';
import { jobFor, resolveObjects, surfaceRanges } from './analyze.ts';
import { newObject, type PlotObject } from './objects.ts';

const mesh = (obj: PlotObject) =>
  runJob(jobFor(obj, DEFAULT_BOUNDS, resolveObjects([obj]), 'draft')!);
const points = (pos: Float32Array) =>
  Array.from({ length: pos.length / 3 }, (_, i) => [pos[3 * i]!, pos[3 * i + 1]!, pos[3 * i + 2]!]);

describe('silindirik/küresel giriş: çizim', () => {
  it('r = 2: z kutunun z aralığını doldurur', () => {
    const obj = newObject('r=2+0\\theta');
    const p = points(mesh(obj).positions);
    for (const [x, y] of p) expect(Math.hypot(x!, y!)).toBeCloseTo(2, 4);
    const zs = p.map((q) => q[2]!);
    expect(Math.min(...zs)).toBeCloseTo(-5, 4);
    expect(Math.max(...zs)).toBeCloseTo(5, 4);
  });

  it('z = r²/4: r kutunun köşesine kadar', () => {
    const obj = newObject('z=\\frac{r^2}{4}+0\\theta');
    const resolution = resolveObjects([obj]);
    const uv = surfaceRanges(obj, resolution.entries[obj.id]!, {}, DEFAULT_BOUNDS);
    expect(uv?.v).toEqual([0, Math.hypot(5, 5)]);
    for (const [x, y, z] of points(mesh(obj).positions))
      expect(z).toBeCloseTo((x! ** 2 + y! ** 2) / 4, 3);
  });

  it('ρ = 3: küre, φ v satırından (0 ≤ φ ≤ π)', () => {
    const obj = newObject('\\rho=3+0\\varphi');
    const p = points(mesh(obj).positions);
    for (const q of p) expect(Math.hypot(...q)).toBeCloseTo(3, 4);
    expect(Math.max(...p.map((q) => q[2]!))).toBeCloseTo(3, 4);
    expect(Math.min(...p.map((q) => q[2]!))).toBeCloseTo(-3, 4);
  });
});
