import { convertLatexToAsciiMath } from 'mathlive';
import { UNIT_SCALE, type Bounds, type Scale } from '../core/bounds.ts';
import { classify, type Entry } from '../core/classify.ts';
import { compile, type Params } from '../core/compile.ts';
import { latexToText } from '../core/latex.ts';
import { parseExpression } from '../core/normalize.ts';
import {
  pickParams,
  resolveParams,
  resolvePoint,
  type ParamResolution,
  type Point,
} from '../core/params.ts';
import { preprocess } from '../core/text.ts';
import { draftJob, jobFromEntry, markerJob, type MeshJob } from '../geometry/jobs.ts';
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
let lastResolution: ParamResolution = {
  values: {},
  points: {},
  issues: {},
  defined: new Set(),
};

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

/** Aralık geçerliyse [a, b], değilse null. Sınırlar parametre içerebilir (0 ≤ t ≤ a). */
export function rangeOf(texts: readonly [string, string], params: Params): [number, number] | null {
  const a = evaluateConstant(texts[0], params);
  const b = evaluateConstant(texts[1], params);
  return Number.isFinite(a) && Number.isFinite(b) && a < b ? [a, b] : null;
}

/** Satırın kullandığı aralıklar geçerli mi (eğride t, yüzeyde u ve v)? */
export function rangesValid(obj: PlotObject, entry: Entry, params: Params): boolean {
  if (entry.kind === 'curve') return rangeOf(obj.tRange, params) !== null;
  if (entry.kind === 'surface') {
    return rangeOf(obj.uRange, params) !== null && rangeOf(obj.vRange, params) !== null;
  }
  return true;
}

export type Quality = 'full' | 'draft';

/** Satırın worker işi; çizilecek bir şey yoksa ya da kullandığı bir ad tanımsızsa null. */
export function jobFor(
  obj: PlotObject,
  bounds: Bounds,
  resolution: Pick<ParamResolution, 'values' | 'points'>,
  quality: Quality,
  scale: Scale = UNIT_SCALE,
): MeshJob | null {
  const { values, points } = resolution;
  const { entry } = analyze(obj.latex);
  if (!('deps' in entry)) return null;
  if (entry.deps.some((d) => !(d in values) && !(d in points))) return null;
  const params = pickParams(values, entry.deps);

  // Nokta, vektör, doğru parçası: uçlar burada çözülür, worker'a koordinat gider.
  if (entry.kind === 'point' || entry.kind === 'vector' || entry.kind === 'segment') {
    const ends = markerEnds(entry, values, points);
    return ends ? markerJob(entry.kind, ends[0], ends[1], bounds, scale) : null;
  }

  let job: MeshJob | null;
  if (entry.kind === 'curve') {
    const t = rangeOf(obj.tRange, values);
    job = t ? jobFromEntry(entry, bounds, params, { t, scale }) : null;
  } else if (entry.kind === 'surface') {
    const u = rangeOf(obj.uRange, values);
    const v = rangeOf(obj.vRange, values);
    job = u && v ? jobFromEntry(entry, bounds, params, { u, v }) : null;
  } else {
    job = jobFromEntry(entry, bounds, params);
  }
  return job && quality === 'draft' ? draftJob(job) : job;
}

/**
 * Noktada [p, p], vektör ve doğru parçasında [başlangıç, bitiş]. Uçlardan biri tanımsızsa null.
 */
export function markerEnds(
  entry: Extract<Entry, { kind: 'point' | 'vector' | 'segment' }>,
  values: Params,
  points: Readonly<Record<string, Point>>,
): [Point, Point] | null {
  if (entry.kind === 'point') {
    const p = resolvePoint({ tuple: entry.comps }, values, points);
    return p ? [p, p] : null;
  }
  const a = resolvePoint(entry.from, values, points);
  const b = resolvePoint(entry.to, values, points);
  return a && b ? [a, b] : null;
}
