import { CanvasTexture, LinearFilter, SRGBColorSpace, Sprite, SpriteMaterial } from 'three';

const FONT_PX = 64; // dokunun çözünürlüğü; ekrandaki boyutu `pixelHeight` belirler

export interface LabelOptions {
  color: string;
  /** Ekranda yazının yüksekliği (CSS pikseli). */
  pixelHeight: number;
  bold?: boolean;
  /** Sprite'ın hangi noktası konuma oturur: (0.5, 0.5) ortası. */
  center?: [number, number];
  /** false ise yüzeylerin önünde kalır. */
  depthTest?: boolean;
}

/**
 * Kameraya her zaman dönük, uzaklıktan bağımsız sabit boyutta görünen yazı.
 * Canvas'a çizildiği için video kaydına da girer.
 */
export function createLabel(text: string, opts: LabelOptions): Sprite {
  const font = `${opts.bold ? '600 ' : ''}${FONT_PX}px system-ui, -apple-system, sans-serif`;
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d')!;
  ctx.font = font;
  const pad = FONT_PX * 0.15;
  canvas.width = Math.ceil(ctx.measureText(text).width + 2 * pad);
  canvas.height = Math.ceil(FONT_PX * 1.3);
  ctx.font = font; // boyut değişince bağlam sıfırlanır
  ctx.fillStyle = opts.color;
  ctx.textBaseline = 'middle';
  ctx.fillText(text, pad, canvas.height / 2);

  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  map.minFilter = LinearFilter;
  map.generateMipmaps = false;

  const sprite = new Sprite(
    new SpriteMaterial({
      map,
      sizeAttenuation: false,
      depthTest: opts.depthTest ?? true,
      depthWrite: false,
      transparent: true,
    }),
  );
  if (opts.center) sprite.center.set(...opts.center);
  sprite.renderOrder = 10;
  sprite.userData.label = {
    pixelHeight: opts.pixelHeight,
    aspect: canvas.width / canvas.height,
  } satisfies LabelData;
  return sprite;
}

interface LabelData {
  pixelHeight: number;
  aspect: number;
}

/**
 * sizeAttenuation=false olan sprite'ın ölçeği ekran yüksekliğine göre ayarlanmalı:
 * ekrandaki yükseklik (px) = scale · H / (2 · tan(fov/2)).
 */
export function updateLabelScale(sprite: Sprite, viewportHeight: number, fovDeg: number) {
  const data = sprite.userData.label as LabelData | undefined;
  if (!data) return;
  const h = (2 * data.pixelHeight * Math.tan((fovDeg * Math.PI) / 360)) / viewportHeight;
  sprite.scale.set(h * data.aspect, h, 1);
}
