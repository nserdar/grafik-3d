/** Görüntü sınırlarının metinden okunması (math.js kullanır; worker'a girmesin diye ayrı dosyada). */
import type { Bounds, Interval } from './bounds.ts';
import { compile } from './compile.ts';
import { parseExpression } from './normalize.ts';
import { preprocess } from './text.ts';

/** Kullanıcının yazdığı sınır ("-2pi", "10", "1e3"); geçersizse NaN. */
export function evaluateText(text: string): number {
  try {
    const value = compile(parseExpression(preprocess(text)), [])({});
    return Number.isFinite(value) ? value : NaN;
  } catch {
    return NaN;
  }
}

/** Metin sınırlardan geçerli bir kutu; herhangi bir eksen geçersizse null. */
export function parseBounds(
  text: Record<'x' | 'y' | 'z', readonly [string, string]>,
): Bounds | null {
  const out: Partial<Record<'x' | 'y' | 'z', Interval>> = {};
  for (const axis of ['x', 'y', 'z'] as const) {
    const lo = evaluateText(text[axis][0]);
    const hi = evaluateText(text[axis][1]);
    if (!(lo < hi)) return null;
    out[axis] = [lo, hi];
  }
  return out as Bounds;
}
