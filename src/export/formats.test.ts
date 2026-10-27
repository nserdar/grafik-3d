import { describe, expect, it } from 'vitest';
import { toYUp, writeObj, writeStl, type ExportPart } from './formats.ts';

const square = Float32Array.from([0, 0, 0, 2, 0, 0, 2, 2, 0, 0, 0, 0, 2, 2, 0, 0, 2, 0]);
const part = (positions: Float32Array, name = 'satır 1'): ExportPart => ({
  name,
  tris: { positions, colors: null },
  color: [1, 0, 0],
  opacity: 1,
});

/** İkili STL'den üçgen sayısı ve köşeler. */
const readStl = (buf: ArrayBuffer) => {
  const v = new DataView(buf);
  const n = v.getUint32(80, true);
  const pts: number[] = [];
  for (let t = 0; t < n; t++) {
    for (let i = 0; i < 9; i++) pts.push(v.getFloat32(84 + 50 * t + 12 + 4 * i, true));
  }
  return { n, pts };
};

describe('STL', () => {
  it('boyut: en uzun kenar sizeMm, en alt köşe orijinde; kalınlıksız 2 üçgen', () => {
    const buf = writeStl([part(square.map((v) => v - 1))], { sizeMm: 50, thicknessMm: 0 });
    const { n, pts } = readStl(buf);
    expect(buf.byteLength).toBe(84 + 50 * n);
    expect(n).toBe(2);
    expect(Math.min(...pts)).toBeCloseTo(0, 6);
    expect(Math.max(...pts)).toBeCloseTo(50, 4);
  });

  it('kalınlık: açık kare kapalı kutu olur (2 + 2 yüz + 4 kenar × 2 duvar)', () => {
    const { n, pts } = readStl(writeStl([part(square)], { sizeMm: 100, thicknessMm: 2 }));
    expect(n).toBe(2 + 2 + 8);
    const zs = pts.filter((_, i) => i % 3 === 2);
    expect(Math.max(...zs) - Math.min(...zs)).toBeCloseTo(2, 4);
  });
});

describe('OBJ', () => {
  it('y yukarı, köşeler birleştirilir, renk sRGB', () => {
    const text = writeObj([part(square)]);
    const v = text.split('\n').filter((l) => l.startsWith('v '));
    const f = text.split('\n').filter((l) => l.startsWith('f '));
    expect(text).toContain('o satır_1');
    expect(v).toHaveLength(4);
    expect(f).toEqual(['f 1 2 3', 'f 1 3 4']);
    // (2, 2, 0) → (2, 0, −2); kırmızı doğrusal 1 → sRGB 1
    expect(v).toContain('v 2 0 -2 1 0 0');
  });

  it('ikinci parçanın indeksleri birinciden devam eder', () => {
    const text = writeObj([part(square, 'a'), part(square, 'b')]);
    expect(
      text
        .split('\n')
        .filter((l) => l.startsWith('f '))
        .slice(2),
    ).toEqual(['f 5 6 7', 'f 5 7 8']);
  });

  it('toYUp: (x, y, z) → (x, z, −y)', () => {
    expect(Array.from(toYUp(Float32Array.from([1, 2, 3])))).toEqual([1, 3, -2]);
  });
});
