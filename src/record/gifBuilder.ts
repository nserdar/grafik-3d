import { applyPalette, GIFEncoder, quantize, type Encoder } from 'gifenc';

/**
 * Kareleri sonsuz döngülü GIF'e yazar. Her kareye kendi 256 renklik paleti (yerel renk
 * tablosu) çıkarılır: renk ölçekli yüzeylerde tek ortak palet kareler değiştikçe bantlaşır.
 *
 * Karenin süresi bir sonraki karenin zamanından bulunur (canlı kayıtta kareler düzensiz
 * aralıklarla gelir); bu yüzden her kare, ardından gelen kare eklenince yazılır.
 */
export class GifBuilder {
  private readonly encoder: Encoder = GIFEncoder();
  private pending: { rgba: Uint8Array | Uint8ClampedArray; t: number } | null = null;
  private frames = 0;

  constructor(
    readonly width: number,
    readonly height: number,
  ) {}

  /** `t` saniyesindeki kare (RGBA, width × height). */
  add(rgba: Uint8Array | Uint8ClampedArray, t: number) {
    if (this.pending) this.write(this.pending.rgba, (t - this.pending.t) * 1000);
    this.pending = { rgba, t };
  }

  /** Son kare `lastDelay` saniye gösterilir; GIF baytları. */
  finish(lastDelay: number): Uint8Array {
    if (this.pending) this.write(this.pending.rgba, lastDelay * 1000);
    this.pending = null;
    this.encoder.finish();
    return this.encoder.bytes();
  }

  get frameCount(): number {
    return this.frames + (this.pending ? 1 : 0);
  }

  private write(rgba: Uint8Array | Uint8ClampedArray, delayMs: number) {
    const palette = quantize(rgba, 256);
    const index = applyPalette(rgba, palette);
    // GIF süresi 1/100 sn; 0 ya da 1 cs olanı tarayıcılar 10 cs sayar: en az 2 cs (20 ms).
    const delay = Math.max(20, delayMs);
    this.encoder.writeFrame(index, this.width, this.height, { palette, delay, repeat: 0 });
    this.frames++;
  }
}
