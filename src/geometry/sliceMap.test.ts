import { describe, expect, it } from 'vitest';
import { DEFAULT_BOUNDS } from '../core/bounds.ts';
import { classify } from '../core/classify.ts';
import { DEFAULT_FIELD_OPTIONS, jobFromEntry, runJob } from './jobs.ts';
import { contourLevels, diverging, sliceMap } from './sliceMap.ts';

describe('sliceMap', () => {
  it('düzlemde (n+1)² düğüm; ekseni sabit; ışıksız', () => {
    const m = sliceMap((x, y) => x + y, 'z', 2, DEFAULT_BOUNDS, 'sequential', 4);
    expect(m.positions.length / 3).toBe(25);
    for (let i = 2; i < m.positions.length; i += 3) expect(m.positions[i]).toBe(2);
    expect(m.unlit).toBe(true);
    expect(m.range).toEqual([-10, 10]);
  });

  it('ıraksak ölçek sıfıra göre simetrik; sıfır beyaz', () => {
    const m = sliceMap((x) => x + 1, 'z', 0, DEFAULT_BOUNDS, 'diverging', 10);
    expect(m.range).toEqual([-6, 6]);
    expect(diverging(0)[0]).toBeCloseTo(diverging(0)[2]!, 10);
    expect(diverging(1)[0]).toBeGreaterThan(diverging(1)[2]!); // kırmızı
    expect(diverging(-1)[2]).toBeGreaterThan(diverging(-1)[0]!); // mavi
  });

  it('tanımsız değerler gri; hepsi tanımsızsa aralık yok', () => {
    expect(sliceMap(() => NaN, 'x', 0, DEFAULT_BOUNDS, 'sequential', 2).range).toBeUndefined();
  });
});

describe('alan işi: harita ve curl okları', () => {
  const run = (text: string, options: Partial<typeof DEFAULT_FIELD_OPTIONS>) =>
    runJob(
      jobFromEntry(
        classify(text),
        DEFAULT_BOUNDS,
        {},
        { field: { ...DEFAULT_FIELD_OPTIONS, ...options } },
      )!,
    );

  it('div haritası: F = (x², y, 0) → div = 2x + 1', () => {
    const m = run('F = (x^2, y, 0)', {
      map: { quantity: 'div', axis: 'z', at: 0, contours: false },
    });
    const map = m.extras!.find((e) => e.role === 'map')!;
    // div ∈ [−9, 11]; ölçek %2 kırpılır ve sıfıra göre simetrik olur
    const [lo, hi] = map.range!;
    expect(lo).toBe(-hi);
    expect(hi).toBeGreaterThan(10);
    expect(hi).toBeLessThanOrEqual(11);
  });

  it('|curl| haritası: rijit dönmede sabit 2', () => {
    const m = run('F = (-y, x, 0)', {
      map: { quantity: 'curl', axis: 'x', at: 1, contours: false },
    });
    expect(m.extras!.find((e) => e.role === 'map')!.range).toEqual([2, 2]);
  });

  it('kontur: div = 2x + 1 düzeyleri x = (c − 1)/2 doğruları; adım haritaya yazılır', () => {
    const m = run('F = (x^2, y, 0)', {
      map: { quantity: 'div', axis: 'z', at: 0, contours: true },
    });
    const [plane, lines] = m.extras!.filter((e) => e.role === 'map');
    expect(plane!.contourStep).toBe(2);
    expect(lines!.color).toBeDefined();
    // Tüp düğümleri bir düzey doğrusunun yakınında: 2x + 1 ≈ çift sayı
    const pos = lines!.positions;
    for (let i = 0; i < pos.length; i += 3 * 37) {
      const c = 2 * pos[i]! + 1;
      expect(Math.abs(c - 2 * Math.round(c / 2))).toBeLessThan(0.1);
      expect(Math.abs(pos[i + 2]!)).toBeLessThan(0.05);
    }
  });

  it('kontur kapalıyken ya da sabit haritada çizgi yok', () => {
    const off = run('F = (x^2, y, 0)', {
      map: { quantity: 'div', axis: 'z', at: 0, contours: false },
    });
    expect(off.extras!.filter((e) => e.role === 'map')).toHaveLength(1);
    const flat = run('F = (-y, x, 0)', {
      map: { quantity: 'curl', axis: 'z', at: 0, contours: true },
    });
    expect(flat.extras!.filter((e) => e.role === 'map')).toHaveLength(1);
  });

  it('curl okları: ayrı renk, hepsi +z yönünde', () => {
    const m = run('F = (-y, x, 0)', { curlArrows: true, density: 3 });
    const curl = m.extras!.find((e) => e.role === 'curl')!;
    expect(curl.color).toBeDefined();
    expect(curl.instances!.count).toBe(27);
    for (let i = 0; i < 27; i++) {
      const e = curl.instances!.matrices.subarray(16 * i, 16 * i + 16);
      expect(e[10]!).toBeGreaterThan(0); // w = +z
      expect(Math.abs(e[8]!) + Math.abs(e[9]!)).toBeCloseTo(0, 6);
    }
  });

  it('gerekmediğinde türev kaynakları işe eklenmez', () => {
    const job = jobFromEntry(classify('F = (-y, x, 0)'), DEFAULT_BOUNDS, {})!;
    expect('jacobian' in job).toBe(false);
  });
});

it('tekil değerler renk ölçeğini ezmez (yüzdelik kırpma)', () => {
  const m = sliceMap(
    (x, y) => (x === 0 && y === 0 ? 1e20 : x),
    'z',
    0,
    DEFAULT_BOUNDS,
    'sequential',
    10,
  );
  expect(m.range![1]).toBeLessThanOrEqual(5);
});

describe('contourLevels', () => {
  it('yuvarlak adımın aralık içindeki katları; ıraksakta sıfır dahil, uçlar hariç', () => {
    expect(contourLevels([-10, 10])).toEqual({ step: 2, levels: [-8, -6, -4, -2, 0, 2, 4, 6, 8] });
    expect(contourLevels([0.13, 0.91]).levels).toEqual(
      [0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9].map((v) => expect.closeTo(v, 12)),
    );
    expect(contourLevels([2, 2])).toEqual({ step: 0, levels: [] });
  });
});
