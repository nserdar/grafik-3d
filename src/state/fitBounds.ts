import { formatNumber } from '../core/format.ts';
import type { BoundsText } from './settings.ts';

/**
 * Nokta bulutunu (ve tabanı, orijini) içine alan görüntü kutusu: her eksende kenar başına %5 pay, yuvarlak
 * sınırlar. Düz kalan eksene (düzlemsel kolun z'si) en geniş eksenin beşte biri kadar kalınlık
 * verilir; kutu yassılaşıp eksen etiketleri üst üste binmesin.
 */
export function fitBounds(
  min: readonly [number, number, number],
  max: readonly [number, number, number],
): BoundsText {
  const lo = min.map((v) => Math.min(v, 0));
  const hi = max.map((v) => Math.max(v, 0));
  const widest = Math.max(...hi.map((h, i) => h - lo[i]!), 1e-6);
  const out = (['x', 'y', 'z'] as const).map((_, i) => {
    let a = lo[i]!;
    let b = hi[i]!;
    const floor = widest / 5;
    if (b - a < floor) {
      const mid = (a + b) / 2;
      a = mid - floor / 2;
      b = mid + floor / 2;
    }
    const pad = 0.05 * (b - a);
    const step = niceStep(b - a);
    return [
      formatNumber(Math.floor((a - pad) / step) * step, 6),
      formatNumber(Math.ceil((b + pad) / step) * step, 6),
    ] as [string, string];
  });
  return { x: out[0]!, y: out[1]!, z: out[2]! };
}

/** Aralığın ~10'da biri, 1-2-5 dizisinde. */
function niceStep(span: number): number {
  const raw = span / 10;
  const p = 10 ** Math.floor(Math.log10(raw));
  const m = raw / p;
  return (m < 1.5 ? 1 : m < 3.5 ? 2 : m < 7.5 ? 5 : 10) * p;
}
