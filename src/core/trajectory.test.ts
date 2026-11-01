import { describe, expect, it } from 'vitest';
import {
  peakScaling,
  PROFILES,
  sampleTrajectory,
  timeScaling,
  type TrajectorySettings,
} from './trajectory.ts';

describe('zaman ölçekleme', () => {
  it.each(PROFILES.map((p) => [p] as const))(
    '%s: s(0) = 0, s(1) = 1, tekdüze, türevler tutarlı',
    (p) => {
      expect(timeScaling(p, 0, 1 / 3).s).toBeCloseTo(0, 12);
      expect(timeScaling(p, 1, 1 / 3).s).toBeCloseTo(1, 12);
      const h = 1e-5;
      let last = -1;
      for (let u = 0.013; u < 0.99; u += 0.047) {
        const c = timeScaling(p, u, 1 / 3);
        expect(c.s).toBeGreaterThan(last);
        last = c.s;
        const plus = timeScaling(p, u + h, 1 / 3);
        const minus = timeScaling(p, u - h, 1 / 3);
        expect((plus.s - minus.s) / (2 * h)).toBeCloseTo(c.ds, 4);
        expect((plus.ds - minus.ds) / (2 * h)).toBeCloseTo(c.dds, 3);
      }
    },
  );

  it('uç koşulları: kübikte hız 0, ivme ±6; kuintikte ikisi de 0', () => {
    expect(timeScaling('cubic', 0, 0)).toMatchObject({ ds: 0, dds: 6 });
    expect(timeScaling('cubic', 1, 0)).toMatchObject({ ds: 0, dds: -6 });
    expect(timeScaling('quintic', 0, 0)).toMatchObject({ ds: 0, dds: 0 });
    expect(timeScaling('quintic', 1, 0).ds).toBeCloseTo(0, 12);
    expect(timeScaling('quintic', 1, 0).dds).toBeCloseTo(0, 12);
  });

  it('trapez: ortada sabit hız 1/(1 − b); b = 1/2 üçgen profil', () => {
    expect(timeScaling('lspb', 0.5, 0.25)).toMatchObject({ ds: 1 / 0.75, dds: 0 });
    expect(timeScaling('lspb', 0.5, 0.25).s).toBeCloseTo(0.5, 12);
    expect(peakScaling('lspb', 0.5).ds).toBe(2);
    expect(peakScaling('lspb', 0.5).dds).toBe(4);
    // Sıçrama süreksizlik değil, konum ve hız sürekli
    const b = 0.3;
    expect(timeScaling('lspb', b - 1e-9, b).s).toBeCloseTo(timeScaling('lspb', b + 1e-9, b).s, 7);
    expect(timeScaling('lspb', b - 1e-9, b).ds).toBeCloseTo(timeScaling('lspb', b + 1e-9, b).ds, 6);
  });

  it.each(PROFILES.map((p) => [p] as const))(
    '%s: kapalı biçim tepe değerleri örneklerle aynı',
    (p) => {
      let ds = 0;
      let dds = 0;
      for (let i = 0; i <= 20000; i++) {
        const c = timeScaling(p, i / 20000, 0.3);
        ds = Math.max(ds, Math.abs(c.ds));
        dds = Math.max(dds, Math.abs(c.dds));
      }
      const peak = peakScaling(p, 0.3);
      expect(ds).toBeCloseTo(peak.ds, 3);
      expect(dds).toBeCloseTo(peak.dds, 3);
    },
  );
});

describe('eklem yörüngesi', () => {
  const tr: TrajectorySettings = {
    profile: 'quintic',
    duration: 2,
    blend: 1 / 3,
    a: [0, 1],
    b: [1, -1],
  };

  it('uçlar, zaman ölçeği: q̇ ∝ Δ/T, q̈ ∝ Δ/T²; yol doğru parçası', () => {
    expect(sampleTrajectory(tr, 0).q).toEqual([0, 1]);
    expect(sampleTrajectory(tr, 2).q).toEqual([1, -1]);
    const mid = sampleTrajectory(tr, 1);
    expect(mid.dq[0]).toBeCloseTo(1.875 / 2, 12);
    expect(mid.dq[1]).toBeCloseTo((-2 * 1.875) / 2, 12);
    const q = sampleTrajectory(tr, 0.7).q;
    expect((q[1]! - 1) / -2).toBeCloseTo(q[0]!, 12);
  });

  it('aralık dışında duruş tutulur, hız ve ivme 0', () => {
    expect(sampleTrajectory(tr, 5)).toEqual({ q: [1, -1], dq: [0, 0], ddq: [0, 0] });
  });
});
