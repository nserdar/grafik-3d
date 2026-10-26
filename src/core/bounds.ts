export type Interval = readonly [min: number, max: number];

/** Görüntü kutusu: her eksen için [min, max]. */
export interface Bounds {
  x: Interval;
  y: Interval;
  z: Interval;
}

export const DEFAULT_BOUNDS: Bounds = { x: [-5, 5], y: [-5, 5], z: [-5, 5] };
