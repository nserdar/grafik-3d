import { describe, expect, it } from 'vitest';
import { GifBuilder } from './gifBuilder.ts';

/** Düz renkli w × h kare. */
const solid = (w: number, h: number, r: number, g: number, b: number) => {
  const a = new Uint8Array(w * h * 4);
  for (let i = 0; i < a.length; i += 4) a.set([r, g, b, 255], i);
  return a;
};

/** Grafik denetim uzantılarındaki kare süreleri (1/100 sn). */
const delays = (bytes: Uint8Array) => {
  const out: number[] = [];
  for (let i = 0; i + 5 < bytes.length; i++) {
    if (bytes[i] === 0x21 && bytes[i + 1] === 0xf9 && bytes[i + 2] === 4) {
      out.push(bytes[i + 4]! | (bytes[i + 5]! << 8));
    }
  }
  return out;
};

describe('GIF kodlayıcı', () => {
  it('başlık, boyut, döngü ve kare süreleri', () => {
    const gif = new GifBuilder(16, 9);
    gif.add(solid(16, 9, 255, 0, 0), 0);
    gif.add(solid(16, 9, 0, 255, 0), 1 / 15);
    gif.add(solid(16, 9, 0, 0, 255), 0.3);
    expect(gif.frameCount).toBe(3);
    const bytes = gif.finish(1 / 15);
    expect(new TextDecoder().decode(bytes.subarray(0, 6))).toBe('GIF89a');
    expect(bytes[6]! | (bytes[7]! << 8)).toBe(16);
    expect(bytes[8]! | (bytes[9]! << 8)).toBe(9);
    // NETSCAPE2.0 uzantısı: sonsuz döngü
    expect(new TextDecoder().decode(bytes)).toContain('NETSCAPE2.0');
    // 66,7 ms → 7; düzensiz aralık 233 ms → 23; son kare 7
    expect(delays(bytes)).toEqual([7, 23, 7]);
    expect(bytes[bytes.length - 1]).toBe(0x3b); // sonlandırıcı
  });

  it("çok kısa süreler 2 cs altına inmez (tarayıcılar 0–1 cs'yi yavaşlatır)", () => {
    const gif = new GifBuilder(4, 4);
    gif.add(solid(4, 4, 0, 0, 0), 0);
    gif.add(solid(4, 4, 255, 255, 255), 0.001);
    expect(delays(gif.finish(0.001))).toEqual([2, 2]);
  });
});
