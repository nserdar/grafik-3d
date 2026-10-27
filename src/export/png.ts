import { SRGBColorSpace, WebGLRenderTarget } from 'three';
import type { SceneView } from '../scene/SceneView.ts';

/** Ekrandaki görünen alana göre büyütme katları. */
export const PNG_SCALES = [2, 4] as const;
export type PngScale = (typeof PNG_SCALES)[number];
/** Uzun kenar sınırı: GPU sınırı ve bellek (8192² RGBA ≈ 256 MB) için. */
export const PNG_MAX_SIDE = 8192;

/** Görünen alanın `scale` katı, en-boy oranı korunarak `maxSide`'a sığdırılır. */
export function pngSize(
  visible: { width: number; height: number },
  scale: number,
  maxSide: number,
): { width: number; height: number } {
  const w = Math.max(1, Math.round(visible.width * scale));
  const h = Math.max(1, Math.round(visible.height * scale));
  const k = Math.min(1, maxSide / Math.max(w, h));
  return { width: Math.max(1, Math.round(w * k)), height: Math.max(1, Math.round(h * k)) };
}

/**
 * Saydam arka planda yarı saydam yüzeyler rengi alfa ile çarpılmış verir (karışım siyah
 * zemine yapılır); PNG düz alfa bekler: renk alfaya bölünür.
 */
export function unpremultiply(rgba: Uint8Array | Uint8ClampedArray) {
  for (let i = 0; i < rgba.length; i += 4) {
    const a = rgba[i + 3]!;
    if (a === 0 || a === 255) continue;
    for (let c = 0; c < 3; c++) rgba[i + c] = Math.min(255, Math.round((rgba[i + c]! * 255) / a));
  }
}

/**
 * Sahnenin yüksek çözünürlüklü görüntüsü: ekrandaki görünüm (kamera, yakınlaştırma) aynen,
 * `scale` kat piksel; eksen etiketleri de aynı oranda büyür. İsteğe bağlı saydam arka plan.
 */
export async function renderPng(
  view: SceneView,
  scale: number,
  transparent: boolean,
): Promise<{ blob: Blob; width: number; height: number }> {
  const visible = view.visibleSize();
  const gl = view.renderer.getContext();
  const maxSide = Math.min(
    PNG_MAX_SIDE,
    view.renderer.capabilities.maxTextureSize,
    gl.getParameter(gl.MAX_RENDERBUFFER_SIZE) as number,
  );
  const { width, height } = pngSize(visible, scale, maxSide);
  const target = new WebGLRenderTarget(width, height, { samples: 4 });
  target.texture.colorSpace = SRGBColorSpace;
  try {
    view.renderCapture(
      target,
      view.orbitPose(0, view.captureDistance(width / height, false)),
      // Etiketler ekrandaki görünen alana oranla aynı boyda
      visible.height,
      transparent,
    );
    const pixels = new Uint8Array(width * height * 4);
    view.renderer.readRenderTargetPixels(target, 0, 0, width, height, pixels);
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d')!;
    const image = ctx.createImageData(width, height);
    const row = width * 4;
    for (let y = 0; y < height; y++) {
      image.data.set(pixels.subarray((height - 1 - y) * row, (height - y) * row), y * row);
    }
    if (transparent) unpremultiply(image.data);
    ctx.putImageData(image, 0, 0);
    const blob = await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('toBlob'))), 'image/png'),
    );
    return { blob, width, height };
  } finally {
    target.dispose();
  }
}
