import { describe, expect, it } from 'vitest';
import { DEFAULT_BOUNDS } from '../core/bounds.ts';
import { classify } from '../core/classify.ts';
import { jobFromEntry, runJob } from './jobs.ts';

describe('jobFromEntry / runJob', () => {
  it('iş structured clone ile kopyalanabilir ve aynı ağı üretir', () => {
    const job = jobFromEntry(classify('z = a sin(x) + y'), DEFAULT_BOUNDS, { a: 2 })!;
    const cloned = structuredClone(job);
    const m1 = runJob(job);
    const m2 = runJob(cloned);
    expect(m2.positions).toEqual(m1.positions);
    // Düğüm 0: (x, y) = (-5, -5) → z = 2 sin(-5) - 5
    expect(m1.positions[2]).toBeCloseTo(2 * Math.sin(-5) - 5, 5);
  });

  it('örtük yüzey işi: x² + y² + z² = c, c parametresiyle', () => {
    const job = jobFromEntry(classify('x^2 + y^2 + z^2 = c'), DEFAULT_BOUNDS, { c: 9 })!;
    expect(job.kind).toBe('implicit');
    const m = runJob(structuredClone(job));
    expect(m.indices.length).toBeGreaterThan(0);
    const p = [m.positions[0]!, m.positions[1]!, m.positions[2]!];
    expect(Math.hypot(...p)).toBeCloseTo(3, 5);
  });

  it('eğri işi: tüp, eğrinin çevresinde', () => {
    const job = jobFromEntry(classify('(a cos(t), a sin(t), t/5)'), DEFAULT_BOUNDS, { a: 3 })!;
    expect(job.kind).toBe('curve');
    const m = runJob(structuredClone(job));
    expect(m.indices.length).toBeGreaterThan(0);
    // Tüp yarıçapı 10 · 0.006 = 0.06: tüm noktalar xy'de 3 ± 0.06 aralığında
    for (let k = 0; k < m.positions.length / 3; k++) {
      const r = Math.hypot(m.positions[3 * k]!, m.positions[3 * k + 1]!);
      expect(Math.abs(r - 3)).toBeLessThanOrEqual(0.0601);
    }
  });

  it('henüz çizilmeyen türler için null', () => {
    expect(jobFromEntry(classify('c = 1'), DEFAULT_BOUNDS, {})).toBeNull();
    expect(jobFromEntry(classify('F = (-y, x, 0)'), DEFAULT_BOUNDS, {})).toBeNull();
  });
});
