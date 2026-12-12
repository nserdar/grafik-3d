import { viridisCss } from '../geometry/field.ts';

/** Renk ölçeği göstergeleri (CSS): viridis (büyüklük) ve ıraksak (işaretli). */
export const VIRIDIS_GRADIENT = `linear-gradient(to right, ${[0, 0.25, 0.5, 0.75, 1].map(viridisCss).join(', ')})`;
/** Eğrilik ölçeği: mavi (negatif) – beyaz (sıfır) – kırmızı (pozitif), geometry/sliceMap.ts ile aynı. */
export const DIVERGING_GRADIENT =
  'linear-gradient(to right, rgb(33 102 172), rgb(237 237 237), rgb(178 24 43))';
