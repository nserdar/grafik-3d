import { describe, expect, it } from 'vitest';
import { evaluateText } from '../core/boundsText.ts';
import { fitBounds } from './fitBounds.ts';

const num = (b: ReturnType<typeof fitBounds>) =>
  (['x', 'y', 'z'] as const).map((a) => b[a].map(evaluateText)) as [number[], number[], number[]];

describe('kutuyu buluta uydurma', () => {
  it('bulutu ve orijini içine alır, pay bırakır', () => {
    const [x, y, z] = num(fitBounds([-0.65, -0.65, 0], [0.65, 0.65, 0.3]));
    expect(x[0]!).toBeLessThan(-0.65);
    expect(x[1]!).toBeGreaterThan(0.65);
    expect(y[0]!).toBeLessThan(-0.65);
    expect(z[0]!).toBeLessThanOrEqual(0);
    expect(z[1]!).toBeGreaterThan(0.3);
  });

  it('düz eksene (düzlemsel kol) kalınlık verir', () => {
    const [x, , z] = num(fitBounds([-1.8, -1.8, 0], [1.8, 1.8, 0]));
    expect(z[1]! - z[0]!).toBeGreaterThanOrEqual((x[1]! - x[0]!) / 6);
  });

  it('orijin dışındaki bulutta da tabanı içerir', () => {
    const [x] = num(fitBounds([2, 2, 2], [3, 3, 3]));
    expect(x[0]!).toBeLessThanOrEqual(0);
  });
});
