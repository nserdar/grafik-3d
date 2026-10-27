import { describe, expect, it } from 'vitest';
import { DEFAULT_BOUNDS, UNIT_SCALE } from '../core/bounds.ts';
import { classify } from '../core/classify.ts';
import { DEFAULT_STREAM, seedPoints, type FieldFn } from './field.ts';
import { DEFAULT_FIELD_OPTIONS, jobFromEntry, runJob } from './jobs.ts';
import { streamlineMesh, traceStreamline } from './streamlines.ts';

const field =
  (fn: (x: number, y: number, z: number) => [number, number, number]): FieldFn =>
  (x, y, z, out) =>
    out.set(fn(x, y, z));

describe('akım çizgisi', () => {
  it('dönme alanı: çember üzerinde kalır ve kapanır', () => {
    const l = traceStreamline(
      field((x, y) => [-y, x, 0]),
      [2, 0, 1],
      DEFAULT_BOUNDS,
      UNIT_SCALE,
    )!;
    for (const p of l.points) {
      expect(Math.hypot(p[0], p[1])).toBeCloseTo(2, 4); // RK4: yarıçap korunur
      expect(p[2]).toBe(1);
    }
    // Kapalı yörüngede geri yön çizilmez; çevre 2π·2 ≈ 12.57, adım 0.08 → ~157 nokta
    expect(l.seedIndex).toBe(0);
    expect(l.points.length).toBeGreaterThan(140);
    expect(l.points.length).toBeLessThan(180);
  });

  it('düzgün alan: kutudan çıkınca durur, iki yönde', () => {
    const l = traceStreamline(
      field(() => [1, 0, 0]),
      [0, 0, 0],
      DEFAULT_BOUNDS,
      UNIT_SCALE,
    )!;
    const xs = l.points.map((p) => p[0]);
    expect(Math.min(...xs)).toBeGreaterThan(-5.0001);
    expect(Math.max(...xs)).toBeLessThan(5.0001);
    expect(Math.min(...xs)).toBeLessThan(-4.9);
    expect(Math.max(...xs)).toBeGreaterThan(4.9);
    // Sıralı: geri yönden ileriye
    for (let i = 1; i < xs.length; i++) expect(xs[i]!).toBeGreaterThan(xs[i - 1]!);
  });

  it('kaynak: durağan noktaya (|F| = 0) geri yönde yaklaşıp durur', () => {
    const l = traceStreamline(
      field((x, y, z) => [x, y, z]),
      [1, 1, 0],
      DEFAULT_BOUNDS,
      UNIT_SCALE,
    )!;
    const first = l.points[0]!;
    expect(Math.hypot(...first)).toBeLessThan(0.1);
  });

  it('tanımsız tohum: null', () => {
    expect(
      traceStreamline(
        field(() => [NaN, 0, 0]),
        [0, 0, 0],
        DEFAULT_BOUNDS,
        UNIT_SCALE,
      ),
    ).toBeNull();
    expect(
      traceStreamline(
        field(() => [0, 0, 0]),
        [0, 0, 0],
        DEFAULT_BOUNDS,
        UNIT_SCALE,
      ),
    ).toBeNull();
  });

  it('eksen ölçeği: dünya koordinatında integre edilir, sonuç aynı eğri', () => {
    const scale = [1, 1, 0.2] as const;
    const l = traceStreamline(
      field((x, y) => [-y, x, 0]),
      [2, 0, 1],
      DEFAULT_BOUNDS,
      scale,
    )!;
    for (const p of l.points) {
      expect(Math.hypot(p[0], p[1])).toBeCloseTo(2, 4);
      expect(p[2]).toBeCloseTo(0.2, 10); // dünya z = 1 · 0.2
    }
  });
});

describe('akım çizgisi ağı', () => {
  it('tüp + ok başı; hıza göre renk ve aralık', () => {
    const m = streamlineMesh(
      field((x, y) => [-y, x, 0]),
      DEFAULT_BOUNDS,
      UNIT_SCALE,
      {
        seeds: [
          [1, 0, 0],
          [3, 0, 0],
        ],
        colorBySpeed: true,
      },
    );
    expect(m.indices.length).toBeGreaterThan(0);
    expect(m.colors!.length).toBe(m.positions.length);
    expect(m.speedRange![0]).toBeCloseTo(1, 3);
    expect(m.speedRange![1]).toBeCloseTo(3, 3);
  });

  it('renk kapalıyken renk dizisi yok; tohum yoksa boş', () => {
    const f = field(() => [1, 0, 0]);
    expect(
      streamlineMesh(f, DEFAULT_BOUNDS, UNIT_SCALE, { seeds: [[0, 0, 0]], colorBySpeed: false })
        .colors,
    ).toBeUndefined();
    const empty = streamlineMesh(f, DEFAULT_BOUNDS, UNIT_SCALE, { seeds: [], colorBySpeed: true });
    expect(empty.indices.length).toBe(0);
    expect(empty.speedRange).toBeNull();
  });
});

describe('tohumlar', () => {
  const s = { ...DEFAULT_STREAM, enabled: true };

  it('düzlem ızgarası: n × n hücre ortası, düzlem ekseni sabit', () => {
    const pts = seedPoints({ ...s, seeding: 'plane', axis: 'x', count: 2 }, 1.5, DEFAULT_BOUNDS);
    expect(pts).toEqual([
      [1.5, -2.5, -2.5],
      [1.5, 2.5, -2.5],
      [1.5, -2.5, 2.5],
      [1.5, 2.5, 2.5],
    ]);
  });

  it('tırmık: uçlar dahil eşit aralıklı', () => {
    const pts = seedPoints(
      {
        ...s,
        seeding: 'rake',
        count: 3,
        rake: [
          [0, 0],
          [2, 4],
        ],
      },
      -1,
      DEFAULT_BOUNDS,
    );
    expect(pts).toEqual([
      [0, 0, -1],
      [1, 2, -1],
      [2, 4, -1],
    ]);
  });

  it('tıklama: düzlem koordinatından nokta (y = c için (x, z))', () => {
    const pts = seedPoints(
      { ...s, seeding: 'click', axis: 'y', points: [[1, 2]] },
      3,
      DEFAULT_BOUNDS,
    );
    expect(pts).toEqual([[1, 3, 2]]);
  });
});

describe('iş', () => {
  it('akım çizgileri ek ağ olarak; oklar kapalıyken örnek yok', () => {
    const job = jobFromEntry(
      classify('F = (-y, x, 0)'),
      DEFAULT_BOUNDS,
      {},
      {
        field: { ...DEFAULT_FIELD_OPTIONS, arrows: false, stream: { seeds: [[2, 0, 0]] } },
      },
    )!;
    const m = runJob(job);
    expect(m.instances!.count).toBe(0);
    const lines = m.extras!.find((e) => e.role === 'stream')!;
    expect(lines.indices.length).toBeGreaterThan(0);
    expect(lines.range![0]).toBeCloseTo(2, 3);
  });
});
