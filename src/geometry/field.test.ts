import { describe, expect, it } from 'vitest';
import { DEFAULT_BOUNDS, UNIT_SCALE } from '../core/bounds.ts';
import { classify } from '../core/classify.ts';
import { lengthScale, samplePoints, vectorField, viridis, type FieldOptions } from './field.ts';
import { DEFAULT_FIELD_OPTIONS, jobFromEntry, runJob } from './jobs.ts';

const opts = (o: Partial<FieldOptions> = {}): FieldOptions => ({ ...DEFAULT_FIELD_OPTIONS, ...o });

/** i'inci okun dünya koordinatında başı, sonu ve boyu. */
function arrow(m: Float32Array, i: number) {
  const e = m.subarray(16 * i, 16 * i + 16);
  const dir = [e[8]!, e[9]!, e[10]!];
  const start = [e[12]!, e[13]!, e[14]!];
  return { start, end: start.map((s, k) => s + dir[k]!), length: Math.hypot(...dir), e };
}

describe('örnek noktaları', () => {
  it('hücre merkezleri, n³ nokta', () => {
    const p = samplePoints(DEFAULT_BOUNDS, opts({ density: 4 }));
    expect(p.length / 3).toBe(64);
    expect([...p.subarray(0, 3)]).toEqual([-3.75, -3.75, -3.75]);
  });

  it('dilim: n² nokta, dilim ekseni sabit', () => {
    const p = samplePoints(DEFAULT_BOUNDS, opts({ density: 5, slice: { axis: 'z', at: 1.5 } }));
    expect(p.length / 3).toBe(25);
    for (let i = 2; i < p.length; i += 3) expect(p[i]).toBe(1.5);
  });

  it('yoğunluk sınırlanır', () => {
    expect(samplePoints(DEFAULT_BOUNDS, opts({ density: 1000 })).length / 3).toBe(20 ** 3);
  });
});

describe('vectorField', () => {
  const rotation = (x: number, y: number, _z: number, out: Float64Array) => {
    out[0] = -y;
    out[1] = x;
    out[2] = 0;
  };

  it('ok örnek noktasında ortalanır ve alan yönünü gösterir', () => {
    const r = vectorField(rotation, DEFAULT_BOUNDS, UNIT_SCALE, opts({ density: 4 }));
    // z ekseni üstündeki noktalar yok (|F| = 0 değil: hücre merkezleri eksende değil)
    expect(r.instances.count).toBe(64);
    const p = samplePoints(DEFAULT_BOUNDS, opts({ density: 4 }));
    for (let i = 0; i < 64; i++) {
      const { start, end, e } = arrow(r.instances.matrices, i);
      const mid = start.map((s, k) => (s + end[k]!) / 2);
      mid.forEach((c, k) => expect(c).toBeCloseTo(p[3 * i + k]!, 5));
      // Yön (−y, x, 0) ile aynı
      const [x, y] = [p[3 * i]!, p[3 * i + 1]!];
      const d = Math.hypot(x, y);
      expect(e[8]! * (-y / d) + e[9]! * (x / d)).toBeCloseTo(Math.hypot(e[8]!, e[9]!, e[10]!), 5);
    }
  });

  it('matris sütunları dik ve eşit boyda (tek biçimli ölçek)', () => {
    const r = vectorField(rotation, DEFAULT_BOUNDS, UNIT_SCALE, opts({ density: 3 }));
    const { e, length } = arrow(r.instances.matrices, 5);
    const col = (c: number) => [e[4 * c]!, e[4 * c + 1]!, e[4 * c + 2]!];
    const dot = (a: number[], b: number[]) => a.reduce((s, v, k) => s + v * b[k]!, 0);
    expect(dot(col(0), col(1))).toBeCloseTo(0, 6);
    expect(dot(col(0), col(2))).toBeCloseTo(0, 6);
    expect(Math.hypot(...col(0))).toBeCloseTo(length, 6);
    // Sağ elli: u × v = w
    const [u, v, w] = [col(0), col(1), col(2)];
    expect((u[0]! * v[1]! - u[1]! * v[0]!) / length).toBeCloseTo(w[2]!, 5);
  });

  it('doğrusal ölçekte en uzun ok hücreyi doldurmaz; boy |F| ile orantılı', () => {
    const r = vectorField(rotation, DEFAULT_BOUNDS, UNIT_SCALE, opts({ density: 4 }));
    const lengths = Array.from({ length: 64 }, (_, i) => arrow(r.instances.matrices, i).length);
    expect(Math.max(...lengths)).toBeCloseTo(0.85 * 2.5, 5);
    const [lo, hi] = r.instances.magnitude!;
    expect(Math.min(...lengths) / Math.max(...lengths)).toBeCloseTo(lo / hi, 5);
  });

  it('normalize: tüm oklar eşit', () => {
    const r = vectorField(
      rotation,
      DEFAULT_BOUNDS,
      UNIT_SCALE,
      opts({ density: 3, scale: 'normalize' }),
    );
    const lengths = Array.from(
      { length: r.instances.count },
      (_, i) => arrow(r.instances.matrices, i).length,
    );
    expect(new Set(lengths.map((l) => l.toFixed(5))).size).toBe(1);
  });

  it('sıfır ve tanımsız değerler atlanır', () => {
    const r = vectorField(
      (x, _y, _z, out) => {
        out[0] = x > 0 ? 1 : x < -2 ? NaN : 0;
        out[1] = 0;
        out[2] = 0;
      },
      DEFAULT_BOUNDS,
      UNIT_SCALE,
      opts({ density: 4 }),
    );
    expect(r.instances.count).toBe(32); // x > 0 olan yarı
  });

  it('dilim kutu dışındaysa ok yok', () => {
    const r = vectorField(
      rotation,
      DEFAULT_BOUNDS,
      UNIT_SCALE,
      opts({ slice: { axis: 'z', at: 9 } }),
    );
    expect(r.instances.count).toBe(0);
  });

  it('eksen ölçeği: matrisler dünya koordinatında', () => {
    const scale = [1, 1, 0.1] as const;
    const r = vectorField(
      (_x, _y, _z, out) => {
        out[0] = 0;
        out[1] = 0;
        out[2] = 1;
      },
      DEFAULT_BOUNDS,
      scale,
      opts({ density: 2 }),
    );
    const { start, end } = arrow(r.instances.matrices, 0);
    const mid = start.map((s, k) => (s + end[k]!) / 2);
    expect(mid).toEqual([-2.5, -2.5, -0.25].map((v) => expect.closeTo(v, 5)));
    expect(r.instances.worldScale).toEqual(scale);
  });

  it('renk: büyüklüğe göre viridis; kapalıyken renk yok', () => {
    const on = vectorField(rotation, DEFAULT_BOUNDS, UNIT_SCALE, opts({ density: 3 }));
    expect(on.instances.colors!.length).toBe(3 * on.instances.count);
    const off = vectorField(
      rotation,
      DEFAULT_BOUNDS,
      UNIT_SCALE,
      opts({ colorByMagnitude: false }),
    );
    expect(off.instances.colors).toBeNull();
    expect(viridis(0)[2]).toBeGreaterThan(viridis(0)[1]); // koyu mor
    expect(viridis(1)[0]).toBeGreaterThan(0.9); // sarı
  });
});

describe('ölçek fonksiyonları', () => {
  it('log: tekdüze artan, uçlarda 0 ve en uzun', () => {
    const f = lengthScale('log', 10, 1);
    expect(f(0)).toBe(0);
    expect(f(10)).toBeCloseTo(1, 10);
    expect(f(0.1)).toBeGreaterThan(0.1); // küçük değerler büyütülür
  });
});

describe('iş', () => {
  it('F = (-y, x, 0) satırından iş ve örnekli ağ', () => {
    const job = jobFromEntry(classify('F = (-y, x, 0)'), DEFAULT_BOUNDS, {})!;
    expect(job.kind).toBe('field');
    const m = runJob(job);
    expect(m.instances!.count).toBe(8 ** 3);
    expect(m.indices.length).toBeGreaterThan(0);
  });
});
