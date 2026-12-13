import { describe, expect, it } from 'vitest';
import type { DhValues, JointType } from './dh.ts';
import { GRAVITY, gravityLoad } from './gravity.ts';

const table = (q: number[], convention: 'std' | 'mdh'): DhValues[] => [
  { theta: q[0]!, d: 0.4, a: 0, alpha: Math.PI / 2, convention },
  { theta: q[1]!, d: 0, a: 0.8, alpha: 0, convention },
  { theta: q[2]!, d: 0.1, a: 0.6, alpha: -Math.PI / 2, convention },
  { theta: 0.3, d: q[3]!, a: 0.05, alpha: 0.2, convention },
];
const joints: JointType[] = ['R', 'R', 'R', 'P'];
const q = [0.7, -0.4, 1.1, 0.35];

describe('yerçekimi torku G(q) = ∂V/∂q', () => {
  it.each(['std', 'mdh'] as const)('potansiyel enerjinin sonlu farkıyla aynı (%s)', (c) => {
    const load = gravityLoad(table(q, c), joints, 0.5);
    const h = 1e-6;
    load.torques.forEach((t, j) => {
      const qp = [...q];
      const qm = [...q];
      qp[j]! += h;
      qm[j]! -= h;
      const fd =
        (gravityLoad(table(qp, c), joints, 0.5).energy -
          gravityLoad(table(qm, c), joints, 0.5).energy) /
        (2 * h);
      expect(t.tau).toBeCloseTo(fd, 5);
    });
  });

  it('düzlemsel 2R kol yatayda: τ₁ = g(m₁ l₁/2 + m₂(l₁ + l₂/2)), τ₂ = g m₂ l₂/2', () => {
    // Düşey düzlemde: x–z; α = π/2 ile ilk eklem ekseni y'ye çevrilir
    const rows: DhValues[] = [
      { theta: 0, d: 0, a: 0, alpha: Math.PI / 2, convention: 'std' },
      { theta: 0, d: 0, a: 1, alpha: 0, convention: 'std' },
      { theta: 0, d: 0, a: 0.5, alpha: 0, convention: 'std' },
    ];
    const load = gravityLoad(rows, ['F', 'R', 'R']);
    const [t1, t2] = load.torques.map((t) => Math.abs(t.tau));
    expect(t1).toBeCloseTo(GRAVITY * (1 * 0.5 + 0.5 * (1 + 0.25)), 10);
    expect(t2).toBeCloseTo(GRAVITY * 0.5 * 0.25, 10);
  });

  it('kol düşeyken döner eklemlerde tork 0', () => {
    const rows: DhValues[] = [
      { theta: 0, d: 0, a: 0, alpha: Math.PI / 2, convention: 'std' },
      { theta: Math.PI / 2, d: 0, a: 1, alpha: 0, convention: 'std' },
      { theta: 0, d: 0, a: 0.5, alpha: 0, convention: 'std' },
    ];
    for (const t of gravityLoad(rows, ['F', 'R', 'R'], 2).torques) expect(t.tau).toBeCloseTo(0, 12);
  });

  it('düşey prizmatik eklem tüm ağırlığı taşır', () => {
    const rows: DhValues[] = [
      { theta: 0, d: 0.7, a: 0, alpha: 0, convention: 'std' },
      { theta: 0, d: 0, a: 1, alpha: 0, convention: 'std' },
    ];
    const load = gravityLoad(rows, ['P', 'F'], 3);
    // Prizmatik satırın kütlesi ρ|a| = 0; sonrası 1 m bağ + 3 kg yük
    expect(load.torques[0]!.tau).toBeCloseTo(GRAVITY * (1 + 3), 10);
  });
});
