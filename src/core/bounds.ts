export type Interval = readonly [min: number, max: number];

/** Görüntü kutusu: her eksen için [min, max]. */
export interface Bounds {
  x: Interval;
  y: Interval;
  z: Interval;
}

export const DEFAULT_BOUNDS: Bounds = { x: [-5, 5], y: [-5, 5], z: [-5, 5] };

/** Eksen başına ölçek: dünya koordinatı = veri koordinatı × ölçek. */
export type Scale = readonly [number, number, number];

export const UNIT_SCALE: Scale = [1, 1, 1];

/**
 * Veriden ekrana ölçek. Eşit ölçekte (1:1) her eksen aynıdır. Aksi halde kutu küp olacak
 * şekilde her eksen ayrı ölçeklenir: z ∈ [-100, 100], x ∈ [-5, 5] ince bir iğne olmaz.
 * Küpün kenarı en uzun aralığa eşittir; böylece eşit aralıklarda iki mod aynı görünür.
 */
export function displayScale(b: Bounds, equal: boolean): Scale {
  if (equal) return UNIT_SCALE;
  const spans = [b.x[1] - b.x[0], b.y[1] - b.y[0], b.z[1] - b.z[0]] as const;
  const side = Math.max(...spans);
  return [side / spans[0], side / spans[1], side / spans[2]];
}

/** Kutu ölçeklendikten sonraki (dünyadaki) sınırlar. */
export function scaleBounds(b: Bounds, s: Scale): Bounds {
  return {
    x: [b.x[0] * s[0], b.x[1] * s[0]],
    y: [b.y[0] * s[1], b.y[1] * s[1]],
    z: [b.z[0] * s[2], b.z[1] * s[2]],
  };
}
