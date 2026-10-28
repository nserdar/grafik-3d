import { describe, expect, it } from 'vitest';
import { runSelfCheck, SELF_CHECKS } from './selfCheck.ts';

describe('yerleşik sayısal öz-denetimler', () => {
  it.each(SELF_CHECKS.map((c) => [c.id, c] as const))('%s geçer', (_, c) => {
    const r = runSelfCheck(c);
    expect(r.pass, `${c.quantity} = ${r.value}, χ = ${r.chi}`).toBe(true);
    if (c.chi !== undefined) expect(r.chi).toBe(c.chi);
  });

  it('bozuk beklenti yakalanır (denetim boş geçmiyor)', () => {
    const sphere = SELF_CHECKS.find((c) => c.id === 'sphere')!;
    expect(runSelfCheck({ ...sphere, expected: 2 * Math.PI }).pass).toBe(false);
    expect(runSelfCheck({ ...sphere, chi: 0 }).pass).toBe(false);
  });
});
