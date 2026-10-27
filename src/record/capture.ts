import { SRGBColorSpace, WebGLRenderTarget } from 'three';
import type { SceneView } from '../scene/SceneView.ts';
import { labelHeight } from './plan.ts';

/** Filigran metni (sağ alt köşe). */
export const WATERMARK = 'Grafik 3D';

/**
 * Video karelerini çeken yardımcı: sahne ekrandan bağımsız, istenen boyuttaki bir render
 * hedefine (4× MSAA) çizilir, pikseller okunup 2D tuvale aktarılır, filigran eklenir.
 * Kodlayıcı bu tuvali okur.
 */
export class FrameCapture {
  readonly canvas: HTMLCanvasElement;
  private readonly target: WebGLRenderTarget;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly pixels: Uint8Array;
  private readonly image: ImageData;

  constructor(
    private readonly view: SceneView,
    readonly width: number,
    readonly height: number,
    private readonly watermark: boolean,
  ) {
    this.target = new WebGLRenderTarget(width, height, { samples: 4 });
    // Ekrana çizimdeki gibi sRGB çıktı (aksi halde renkler soluk ve koyu çıkar).
    this.target.texture.colorSpace = SRGBColorSpace;
    this.canvas = document.createElement('canvas');
    this.canvas.width = width;
    this.canvas.height = height;
    // Pikseller her karede yazılıp (GIF'te) okunur: CPU tuvali daha hızlı.
    this.ctx = this.canvas.getContext('2d', { alpha: false, willReadFrequently: true })!;
    this.pixels = new Uint8Array(width * height * 4);
    this.image = this.ctx.createImageData(width, height);
  }

  /** Kareyi çizer: `turn` kamera dönüşü (radyan), `distance` kamera uzaklığı. */
  capture(turn: number, distance: number) {
    const { width: w, height: h } = this;
    this.view.renderCapture(this.target, turn, distance, labelHeight(w, h));
    this.view.renderer.readRenderTargetPixels(this.target, 0, 0, w, h, this.pixels);
    // WebGL alt satırdan başlar; tuval üstten.
    const row = w * 4;
    const out = this.image.data;
    for (let y = 0; y < h; y++) {
      out.set(this.pixels.subarray((h - 1 - y) * row, (h - y) * row), y * row);
    }
    this.ctx.putImageData(this.image, 0, 0);
    if (this.watermark) this.drawWatermark();
  }

  private drawWatermark() {
    const { ctx, width: w, height: h } = this;
    // Küçük GIF'te de okunsun: en az 11 piksel.
    const size = Math.max(11, Math.round(Math.min(w, h) * 0.028));
    const pad = Math.round(size * 0.9);
    ctx.save();
    ctx.font = `600 ${size}px system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif`;
    ctx.textAlign = 'right';
    ctx.textBaseline = 'bottom';
    // Açık ve koyu temada okunur: yarı saydam beyaz yazı, ince koyu gölge.
    ctx.shadowColor = 'rgb(0 0 0 / 0.45)';
    ctx.shadowBlur = size * 0.25;
    ctx.fillStyle = 'rgb(255 255 255 / 0.75)';
    ctx.fillText(WATERMARK, w - pad, h - pad);
    ctx.restore();
  }

  dispose() {
    this.target.dispose();
  }
}
