import { describe, expect, it } from 'vitest';
import { pngSize, unpremultiply } from './png.ts';

describe('PNG', () => {
  it('boyut: görünen alanın katı, uzun kenar sınırına sığar, oran korunur', () => {
    expect(pngSize({ width: 800, height: 600 }, 2, 8192)).toEqual({ width: 1600, height: 1200 });
    const big = pngSize({ width: 3000, height: 1500 }, 4, 8192);
    expect(big).toEqual({ width: 8192, height: 4096 });
  });

  it('alfa çarpımı geri alınır; tam saydam ve tam opak dokunulmaz', () => {
    const px = Uint8ClampedArray.from([64, 32, 0, 128, 10, 10, 10, 0, 200, 100, 50, 255]);
    unpremultiply(px);
    expect(Array.from(px)).toEqual([128, 64, 0, 128, 10, 10, 10, 0, 200, 100, 50, 255]);
  });
});
