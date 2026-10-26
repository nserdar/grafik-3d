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

  it('henüz çizilmeyen türler için null', () => {
    expect(jobFromEntry(classify('(cos(t), sin(t), t)'), DEFAULT_BOUNDS, {})).toBeNull();
    expect(jobFromEntry(classify('c = 1'), DEFAULT_BOUNDS, {})).toBeNull();
  });
});
