import { describe, expect, it } from 'vitest';
import { displayName } from './displayName.ts';

describe('displayName', () => {
  it.each([
    ['A', 'A'],
    ['T_1', 'T₁'],
    ['q_{12}', 'q₁₂'],
    ['alpha', 'α'],
    ['theta_2', 'θ₂'],
    ['P_a', 'P_a'],
    ['F_beta', 'F_β'],
    ['Omega', 'Ω'],
  ])('%s → %s', (name, shown) => expect(displayName(name)).toBe(shown));
});
