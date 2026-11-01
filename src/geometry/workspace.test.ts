import { describe, expect, it } from 'vitest';
import type { DhValues } from '../core/dh.ts';
import { sampleWorkspace, type WorkspaceVar } from './workspace.ts';

const std = (a: number, d = 0, alpha = 0): DhValues => ({
  theta: 0,
  d,
  a,
  alpha,
  convention: 'std',
});
const PI = Math.PI;
const full = (row: number): WorkspaceVar => ({ rows: [row], kind: 'R', limits: [-PI, PI] });
const R2 = { rows: [std(1), std(0.6)], joints: ['R', 'R'] as const };

describe('Monte Carlo çalışma alanı', () => {
  it('2R tam tur: halka |a₁ − a₂| ≤ r ≤ a₁ + a₂, z = 0; sınırlara yaklaşır', () => {
    const { positions, stats } = sampleWorkspace({ ...R2, vars: [full(0), full(1)], count: 5000 });
    let lo = Infinity;
    let hi = 0;
    for (let i = 0; i < 5000; i++) {
      const r = Math.hypot(positions[3 * i]!, positions[3 * i + 1]!);
      lo = Math.min(lo, r);
      hi = Math.max(hi, r);
      expect(positions[3 * i + 2]).toBe(0);
    }
    expect(lo).toBeGreaterThanOrEqual(0.4 - 1e-6);
    expect(hi).toBeLessThanOrEqual(1.6 + 1e-6);
    expect(lo).toBeLessThan(0.45);
    expect(hi).toBeGreaterThan(1.55);
    expect(stats.reach).toBeCloseTo(hi, 5);
  });

  it('w = a₁a₂|sin q₂|: en büyük ~0,6, ortalama 2/π·0,6', () => {
    const { stats } = sampleWorkspace({ ...R2, vars: [full(0), full(1)], count: 20000 });
    expect(stats.wMax).toBeCloseTo(0.6, 2);
    expect(stats.wMean).toBeCloseTo((2 / PI) * 0.6, 2);
  });

  it('aynı tablo aynı bulut; renkler 0–1, sayı doğru', () => {
    const job = { ...R2, vars: [full(0), full(1)], count: 300 };
    const a = sampleWorkspace(job);
    expect(sampleWorkspace(job).positions).toEqual(a.positions);
    expect(a.colors).toHaveLength(900);
    expect(a.colors.every((c) => c >= 0 && c <= 1)).toBe(true);
  });

  it('limitler bulutu keser: q₁ ∈ [0, π/2], q₂ sabit 0 → çeyrek yay', () => {
    const { positions } = sampleWorkspace({
      ...R2,
      vars: [{ rows: [0], kind: 'R', limits: [0, PI / 2] }],
      count: 500,
    });
    for (let i = 0; i < 500; i++) {
      expect(positions[3 * i]).toBeGreaterThanOrEqual(-1e-6);
      expect(positions[3 * i + 1]).toBeGreaterThanOrEqual(-1e-6);
      expect(Math.hypot(positions[3 * i]!, positions[3 * i + 1]!)).toBeCloseTo(1.6, 5);
    }
  });

  it('prizmatik eklem d aralığını tarar; aynı değişken iki satırda birlikte değişir', () => {
    const p = sampleWorkspace({
      rows: [std(0)],
      joints: ['P'],
      vars: [{ rows: [0], kind: 'P', limits: [0.2, 0.5] }],
      count: 200,
    });
    for (let i = 0; i < 200; i++) {
      expect(p.positions[3 * i + 2]).toBeGreaterThanOrEqual(0.2 - 1e-6);
      expect(p.positions[3 * i + 2]).toBeLessThanOrEqual(0.5 + 1e-6);
    }
    const tied = sampleWorkspace({
      ...R2,
      vars: [{ rows: [0, 1], kind: 'R', limits: [-1, 1] }],
      count: 100,
    });
    // q₁ = q₂ = q ⇒ uç açısı: y/x oranı bağımsız iki değişkenle olmazdı; yarıçap q'dan belirli
    for (let i = 0; i < 100; i++) {
      const x = tied.positions[3 * i]!;
      const y = tied.positions[3 * i + 1]!;
      const q = Math.acos((x * x + y * y - 1 - 0.36) / (2 * 0.6));
      expect(Math.hypot(x, y)).toBeCloseTo(
        Math.hypot(Math.cos(q) + 0.6 * Math.cos(2 * q), Math.sin(q) + 0.6 * Math.sin(2 * q)),
        4,
      );
    }
  });

  it('50 000 örnek 6 eklemde makul sürede', () => {
    const rows = [
      std(0, 0.3, PI / 2),
      std(0.4),
      std(0.02, 0.15, -PI / 2),
      std(0, 0.43, PI / 2),
      std(0, 0, -PI / 2),
      std(0),
    ];
    const r = sampleWorkspace({
      rows,
      joints: rows.map(() => 'R'),
      vars: rows.map((_, i) => full(i)),
      count: 50000,
    });
    expect(r.stats.count).toBe(50000);
  });
});
