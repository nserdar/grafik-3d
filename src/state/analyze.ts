import { convertLatexToAsciiMath } from 'mathlive';
import { UNIT_SCALE, type Bounds, type Scale } from '../core/bounds.ts';
import { classify, type Entry } from '../core/classify.ts';
import { compile, type Params } from '../core/compile.ts';
import { latexToText } from '../core/latex.ts';
import { parseExpression } from '../core/normalize.ts';
import { pickParams, resolveParams, type ParamResolution } from '../core/params.ts';
import { preprocess } from '../core/text.ts';
import { draftJob, jobFromEntry, type MeshJob } from '../geometry/jobs.ts';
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

let lastObjects: readonly PlotObject[] | null = null;
let lastResolution: ParamResolution = { values: {}, issues: {} };

/** Listenin parametre değerleri ve satır sorunları; aynı liste için bir kez hesaplanır. */
export function resolveObjects(objects: readonly PlotObject[]): ParamResolution {
  if (objects !== lastObjects) {
    lastResolution = resolveParams(
      objects.map((o) => ({ id: o.id, entry: analyze(o.latex).entry })),
    );
    lastObjects = objects;
  }
  return lastResolution;
}

/** "2\pi" ya da "a" gibi sabit bir ifadenin değeri; geçersizse NaN. */
export function evaluateConstant(latex: string, params: Params = {}): number {
  try {
    const node = parseExpression(preprocess(latexToText(latex, convertLatexToAsciiMath)));
    return compile(node, [])(params);
  } catch {
    return NaN;
  }
}

/** t aralığı geçerliyse [t0, t1], değilse null. Sınırlar parametre içerebilir. */
export function tRangeOf(obj: PlotObject, params: Params): [number, number] | null {
  const t0 = evaluateConstant(obj.tRange[0], params);
  const t1 = evaluateConstant(obj.tRange[1], params);
  return Number.isFinite(t0) && Number.isFinite(t1) && t0 < t1 ? [t0, t1] : null;
}

export type Quality = 'full' | 'draft';

/** Satırın worker işi; çizilecek bir şey yoksa ya da kullandığı bir ad tanımsızsa null. */
export function jobFor(
  obj: PlotObject,
  bounds: Bounds,
  values: Params,
  quality: Quality,
  scale: Scale = UNIT_SCALE,
): MeshJob | null {
  const { entry } = analyze(obj.latex);
  if (!('deps' in entry)) return null;
  if (entry.deps.some((d) => !(d in values))) return null;
  const params = pickParams(values, entry.deps);

  let job: MeshJob | null;
  if (entry.kind === 'curve') {
    const t = tRangeOf(obj, values);
    job = t ? jobFromEntry(entry, bounds, params, t, scale) : null;
  } else {
    job = jobFromEntry(entry, bounds, params);
  }
  return job && quality === 'draft' ? draftJob(job) : job;
}
