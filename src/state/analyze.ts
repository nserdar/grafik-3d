import { convertLatexToAsciiMath } from 'mathlive';
import type { Bounds } from '../core/bounds.ts';
import { classify, type Entry } from '../core/classify.ts';
import { compile } from '../core/compile.ts';
import { latexToText } from '../core/latex.ts';
import { parseExpression } from '../core/normalize.ts';
import { preprocess } from '../core/text.ts';
import { jobFromEntry, type MeshJob } from '../geometry/jobs.ts';
import type { PlotObject } from './objects.ts';

export interface Analysis {
  text: string;
  entry: Entry;
}

/** Aynı LaTeX tekrar tekrar ayrıştırılmasın (her tuşta tüm liste yeniden çizilir). */
const cache = new Map<string, Analysis>();
const CACHE_LIMIT = 500;

export function analyze(latex: string): Analysis {
  let a = cache.get(latex);
  if (!a) {
    const text = latexToText(latex, convertLatexToAsciiMath);
    a = { text, entry: classify(text) };
    if (cache.size >= CACHE_LIMIT) cache.delete(cache.keys().next().value!);
    cache.set(latex, a);
  }
  return a;
}

/** "2\pi" gibi sabit bir ifadenin değeri; geçersizse NaN. */
export function evaluateConstant(latex: string): number {
  try {
    const node = parseExpression(preprocess(latexToText(latex, convertLatexToAsciiMath)));
    return compile(node, [])({});
  } catch {
    return NaN;
  }
}

/** t aralığı geçerliyse [t0, t1], değilse null. */
export function tRangeOf(obj: PlotObject): [number, number] | null {
  const t0 = evaluateConstant(obj.tRange[0]);
  const t1 = evaluateConstant(obj.tRange[1]);
  return Number.isFinite(t0) && Number.isFinite(t1) && t0 < t1 ? [t0, t1] : null;
}

/** Satırın worker işi; çizilecek bir şey yoksa null. */
export function jobFor(obj: PlotObject, bounds: Bounds): MeshJob | null {
  const { entry } = analyze(obj.latex);
  if ('deps' in entry && entry.deps.length > 0) return null;
  if (entry.kind === 'curve') {
    const t = tRangeOf(obj);
    return t ? jobFromEntry(entry, bounds, {}, t) : null;
  }
  return jobFromEntry(entry, bounds, {});
}
