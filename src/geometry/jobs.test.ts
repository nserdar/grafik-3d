import { describe, expect, it } from 'vitest';
import { DEFAULT_BOUNDS } from '../core/bounds.ts';
import { classify } from '../core/classify.ts';
import { draftJob, jobFromEntry, markerJob, runJob } from './jobs.ts';

describe('jobFromEntry / runJob', () => {
  it('iş structured clone ile kopyalanabilir ve aynı ağı üretir', () => {
    const job = jobFromEntry(classify('z = a sin(x) + y'), DEFAULT_BOUNDS, { a: 2 })!;
    const cloned = structuredClone(job);
    const m1 = runJob(job);
    const m2 = runJob(cloned);
    expect(m2.positions).toEqual(m1.positions);
    // Köşe (x, y) = (-5, -5) → z = 2 sin(-5) - 5
    let k = -1;
    for (let v = 0; v < m1.positions.length; v += 3)
      if (m1.positions[v] === -5 && m1.positions[v + 1] === -5) k = v;
    expect(k).toBeGreaterThanOrEqual(0);
    expect(m1.positions[k + 2]).toBeCloseTo(2 * Math.sin(-5) - 5, 5);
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

  it('ölçekli eksenlerde tüp kesiti ekranda yuvarlak kalır', () => {
    // x ekseni boyunca düz çizgi; z ekseni 10 kat büyütülerek gösteriliyor.
    const bounds = { x: [-5, 5], y: [-5, 5], z: [-0.5, 0.5] } as const;
    const scale = [1, 1, 10] as const;
    const job = jobFromEntry(classify('(t, 0, 0)'), bounds, {}, { t: [-4, 4], scale })!;
    const m = runJob(structuredClone(job));
    const r = 10 * 0.006; // dünya kutusu küp: kenar 10
    for (let k = 0; k < m.positions.length / 3; k++) {
      const y = m.positions[3 * k + 1]! * scale[1];
      const z = m.positions[3 * k + 2]! * scale[2];
      // Kapak merkezleri eksen üzerinde (0); diğerleri ekranda r uzaklıkta.
      const d = Math.hypot(y, z);
      if (d > 1e-6) expect(d).toBeCloseTo(r, 5);
      // Dünyadaki normal (veri normali / ölçek) halkada radyal: x bileşeni yok
      const n = [
        m.normals[3 * k]! / scale[0],
        m.normals[3 * k + 1]! / scale[1],
        m.normals[3 * k + 2]! / scale[2],
      ];
      const len = Math.hypot(...n);
      const isCap = Math.abs(n[0]!) / len > 0.5; // kapak normalleri eksen yönünde (±x)
      if (d > 1e-6 && !isCap) {
        expect((n[1]! * y + n[2]! * z) / (len * d)).toBeCloseTo(1, 4);
      }
    }
  });

  it('örtük yüzey normalleri otomatik türevden: kürede tam radyal', () => {
    const job = jobFromEntry(classify('x^2 + y^2 + z^2 = 9'), DEFAULT_BOUNDS, {})!;
    expect(job.kind === 'implicit' && job.df.wrt).toEqual(['x', 'y', 'z']);
    const m = runJob(structuredClone(job));
    for (let k = 0; k < m.positions.length / 3; k++) {
      const p = [m.positions[3 * k]!, m.positions[3 * k + 1]!, m.positions[3 * k + 2]!];
      const n = [m.normals[3 * k]!, m.normals[3 * k + 1]!, m.normals[3 * k + 2]!];
      const dot = (p[0]! * n[0]! + p[1]! * n[1]! + p[2]! * n[2]!) / Math.hypot(...p);
      expect(dot).toBeCloseTo(1, 6); // Float32 normaller
    }
  });

  it('parametrik yüzey işi: küre, a parametresiyle ve özel aralıklarla', () => {
    const entry = classify('(a cos(u) sin(v), a sin(u) sin(v), a cos(v))');
    expect(entry.kind).toBe('surface');
    const job = jobFromEntry(
      entry,
      DEFAULT_BOUNDS,
      { a: 3 },
      { u: [0, Math.PI], v: [0, Math.PI] },
    )!;
    expect(job.kind).toBe('surface');
    const m = runJob(structuredClone(job));
    expect(m.indices.length).toBeGreaterThan(0);
    for (let k = 0; k < m.positions.length / 3; k++) {
      const [x, y, z] = [m.positions[3 * k]!, m.positions[3 * k + 1]!, m.positions[3 * k + 2]!];
      expect(Math.hypot(x, y, z)).toBeCloseTo(3, 5);
      expect(y).toBeGreaterThanOrEqual(-1e-6); // u ∈ [0, π]: yalnızca y ≥ 0 yarısı
    }
  });

  it('taslak iş yüzeyde çözünürlüğü düşürür', () => {
    const job = jobFromEntry(classify('(u, v, u v)'), DEFAULT_BOUNDS, {})!;
    expect(draftJob(job)).toMatchObject({ kind: 'surface', resolution: 40 });
  });

  it('işaretçi: ölçekli eksenlerde nokta ekranda küre kalır', () => {
    const bounds = { x: [-5, 5], y: [-5, 5], z: [-0.5, 0.5] } as const;
    const scale = [1, 1, 10] as const;
    const m = runJob(structuredClone(markerJob('point', [1, 2, 0.3], [1, 2, 0.3], bounds, scale)));
    const r = 10 * 0.012; // dünya kutusu kenarı 10
    for (let k = 0; k < m.positions.length / 3; k++) {
      const dx = m.positions[3 * k]! - 1;
      const dy = m.positions[3 * k + 1]! - 2;
      const dz = (m.positions[3 * k + 2]! - 0.3) * scale[2]; // dünyaya geri ölçekle
      expect(Math.hypot(dx, dy, dz)).toBeCloseTo(r, 5);
    }
  });

  it('çizilmeyen türler için null', () => {
    expect(jobFromEntry(classify('c = 1'), DEFAULT_BOUNDS, {})).toBeNull();
  });
});
