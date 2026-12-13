import { promoteFrames } from '../core/frames.ts';
import type { MathNode } from 'mathjs';
import { convertLatexToAsciiMath } from 'mathlive';
import { DEFAULT_BOUNDS, UNIT_SCALE, type Bounds, type Scale } from '../core/bounds.ts';
import { ARC, classify, depsOf, type Entry, type RobotLink, type Vec3 } from '../core/classify.ts';
import type { DhSettings } from '../core/dh.ts';
import type { CurvatureMode } from '../core/curvature.ts';
import { toDualSource, type DualSource } from '../core/dual.ts';
import { isCurvatureMode } from '../core/shading.ts';
import { EXPLICIT_INPUTS } from '../geometry/explicit.ts';
import { compile, toSource, type CompiledSource, type Params } from '../core/compile.ts';
import { expandFunctions, isSurfaceFunction } from '../core/functions.ts';
import { sampleWire, type Wire } from '../core/biotSavart.ts';
import {
  resolveIntegralRefs,
  resolveParticleRefs,
  resolveWireRefs,
  type IntegralRefs,
  type ParticleRefs,
} from '../core/integralRefs.ts';
import { ParseIssue, type Issue } from '../core/issues.ts';
import { latexToText } from '../core/latex.ts';
import { math } from '../core/math.ts';
import { parseExpression } from '../core/normalize.ts';
import {
  pickParams,
  resolveParams,
  resolvePoint,
  type ParamResolution,
  type Point,
} from '../core/params.ts';
import { preprocess } from '../core/text.ts';
import {
  chargeSeeds,
  equipotentialLevels,
  seedPoints,
  type ChargePoint,
  type FieldOptions,
  type FieldSettings,
} from '../geometry/field.ts';
import {
  draftJob,
  jobFromEntry,
  markerJob,
  PARTICLE_STEPS,
  FRENET_STEPS,
  type FieldSpec,
  type FlowSpec,
  type MeshJob,
  type SectionOptions,
} from '../geometry/jobs.ts';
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

/** Listenin çözümü: açılmış girdiler (fonksiyonlar yerine konmuş), değerler ve sorunlar. */
export interface ObjectsResolution extends ParamResolution {
  /** Satır kimliği → fonksiyon çağrıları açılmış girdi. */
  entries: Readonly<Record<string, Entry>>;
  /** Integral satırı → alan ve eğri/yüzey satırları (çözülebilenler). */
  integrals: Readonly<Record<string, IntegralRefs>>;
  /** Biot–Savart alan satırı → sayısal teller (kırık çizgi + akım). */
  wires: Readonly<Record<string, Wire[]>>;
  /** Parçacık satırı → E ve B alan satırları. */
  particles: Readonly<Record<string, ParticleRefs>>;
}

let lastObjects: readonly PlotObject[] | null = null;
let lastResolution: ObjectsResolution = {
  values: {},
  points: {},
  frames: {},
  frameValues: {},
  chains: {},
  issues: {},
  defined: new Set(),
  entries: {},
  integrals: {},
  wires: {},
  particles: {},
};

/**
 * Listenin çözümü; aynı liste için bir kez hesaplanır. Sıra: önce kullanıcı fonksiyonları
 * açılır, sonra parametreler ve adlı noktalar çözülür.
 */
export function resolveObjects(objects: readonly PlotObject[]): ObjectsResolution {
  if (objects !== lastObjects) {
    const raw = objects.map((o) => ({ id: o.id, entry: analyze(o.latex).entry }));
    const expanded = expandFunctions(raw);
    const rows = promoteFrames(
      objects.map((o) => ({ id: o.id, entry: withRobotTable(expanded.entries[o.id]!, o) })),
    );
    const entries = { ...expanded.entries };
    for (const r of rows) entries[r.id] = r.entry;
    const params = resolveParams(rows);
    // Açılım hatası (döngü, argüman sayısı) parametre sorunlarından önce gelir.
    const issues = { ...params.issues, ...expanded.issues };
    const wireRefs = resolveWireRefs(rows, issues);
    Object.assign(issues, wireRefs.issues);
    const wires = numericWires(objects, rows, wireRefs.refs, params.values, issues);
    const integrals = resolveIntegralRefs(rows, issues);
    const particles = resolveParticleRefs(rows, issues);
    Object.assign(integrals.issues, particles.issues);
    lastResolution = {
      particles: particles.refs,
      ...params,
      issues: { ...issues, ...integrals.issues },
      entries: constantFields(entries, [
        ...Object.values(integrals.refs).map((r) => r.fieldId),
        ...Object.values(particles.refs).flatMap((r) => [r.eId, r.bId]),
      ]),
      integrals: integrals.refs,
      wires,
    };
    lastObjects = objects;
  }
  return lastResolution;
}

const robotCache = new WeakMap<DhSettings, { links: RobotLink[]; deps: string[] } | Issue>();

/** DH hücresini (LaTeX) ayrıştırır. */
export function parseDhCell(latex: string): MathNode {
  return parseExpression(preprocess(latexToText(latex, convertLatexToAsciiMath)));
}

/** Robot satırına tablonun ayrıştırılmış hücrelerini ekler; bozuk hücrede sorun girdisi. */
function withRobotTable(entry: Entry, obj: PlotObject): Entry {
  if (entry.kind !== 'robot') return entry;
  let parsed = robotCache.get(obj.dh);
  if (!parsed) {
    try {
      const links: RobotLink[] = obj.dh.rows.map((r) => ({
        theta: parseDhCell(r.theta),
        d: parseDhCell(r.d),
        a: parseDhCell(r.a),
        alpha: parseDhCell(r.alpha),
        convention: r.convention,
      }));
      const nodes = links.flatMap((l) => [l.theta, l.d, l.a, l.alpha]);
      parsed = { links, deps: depsOf(nodes) };
    } catch (e) {
      parsed = e instanceof ParseIssue ? e.toIssue() : { code: 'syntax' };
    }
    robotCache.set(obj.dh, parsed);
  }
  return 'code' in parsed ? { kind: 'error', issue: parsed } : { ...entry, ...parsed };
}

/** Satırın açılmış girdisi (çözüm yoksa ham sınıflandırma). */
export function entryOf(obj: PlotObject, resolution: ObjectsResolution): Entry {
  return resolution.entries[obj.id] ?? analyze(obj.latex).entry;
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

/**
 * Yüzeyin u, v aralıkları. Silindirik/küresel girişte u = θ (u satırı); r = f(θ, z)'de z
 * kutunun z aralığı, z = f(r, θ)'da r ∈ [0, kutunun xy köşesine uzaklık]; ρ = f(θ, φ)'de
 * φ v satırından. Geçersizse null.
 */
export function surfaceRanges(
  obj: PlotObject,
  entry: Entry,
  params: Params,
  bounds: Bounds,
): { u: [number, number]; v: [number, number] } | null {
  const u = rangeOf(obj.uRange, params);
  const coords = entry.kind === 'surface' ? entry.coords : undefined;
  let v: [number, number] | null;
  if (coords === 'cylindrical') v = [...bounds.z];
  else if (coords === 'polar') {
    const reach = (a: 'x' | 'y') => Math.max(Math.abs(bounds[a][0]), Math.abs(bounds[a][1]));
    v = [0, Math.hypot(reach('x'), reach('y'))];
  } else v = rangeOf(obj.vRange, params);
  return u && v ? { u, v } : null;
}

/** Satırın kullandığı aralıklar geçerli mi (eğride t, yüzeyde u ve v)? */
export function rangesValid(obj: PlotObject, entry: Entry, params: Params): boolean {
  if (entry.kind === 'curve') return rangeOf(obj.tRange, params) !== null;
  if (entry.kind === 'surface') return surfaceRanges(obj, entry, params, DEFAULT_BOUNDS) !== null;
  if (entry.kind === 'field') return fieldOptions(obj.field, params) !== null;
  return true;
}

export type Quality = 'full' | 'draft';

/** Satırın worker işi; çizilecek bir şey yoksa ya da kullandığı bir ad tanımsızsa null. */
export function jobFor(
  obj: PlotObject,
  bounds: Bounds,
  resolution: ObjectsResolution,
  quality: Quality,
  scale: Scale = UNIT_SCALE,
): MeshJob | null {
  const { values, points } = resolution;
  if (resolution.issues[obj.id]) return null;
  const resolved = entryOf(obj, resolution);
  // f(x, y) tanımı z = f(x, y) yüzeyi olarak çizilir.
  const entry: Entry = isSurfaceFunction(resolved)
    ? { kind: 'explicit', axis: 'z', expr: resolved.expr, deps: resolved.deps }
    : resolved;
  if (!('deps' in entry)) return null;
  if (entry.kind === 'frame') {
    const m = resolution.frameValues[obj.id];
    return m ? { kind: 'frame', ms: [m], axis: 1, links: false, bounds, scale } : null;
  }
  if (entry.kind === 'robot') {
    const ms = resolution.chains[obj.id];
    // Eksen boyu kutunun en uzun kenarının 0,1'i (robot boyutları kutuyla birlikte seçilir)
    const side = Math.max(...(['x', 'y', 'z'] as const).map((a) => bounds[a][1] - bounds[a][0]));
    return ms ? { kind: 'frame', ms, axis: 0.1 * side, links: true, bounds, scale } : null;
  }
  if (entry.deps.some((d) => !(d in values) && !(d in points))) return null;
  const params = pickParams(values, entry.deps);

  // Nokta, vektör, doğru parçası: uçlar burada çözülür, worker'a koordinat gider.
  if (entry.kind === 'point' || entry.kind === 'vector' || entry.kind === 'segment') {
    const ends = markerEnds(entry, values, points);
    return ends ? markerJob(entry.kind, ends[0], ends[1], bounds, scale) : null;
  }

  if (entry.kind === 'particle') {
    const job = particleJob(obj, entry, resolution, bounds, scale);
    return job && quality === 'draft' ? draftJob(job) : job;
  }

  let job: MeshJob | null;
  if (entry.kind === 'curve') {
    const t = rangeOf(obj.tRange, values);
    job = t ? jobFromEntry(entry, bounds, params, { t, scale }) : null;
  } else if (entry.kind === 'field') {
    const field = fieldOptions(obj.field, values, bounds, chargesOf(entry, values));
    const wires = resolution.wires[obj.id];
    job = field
      ? jobFromEntry(entry, bounds, params, { scale, field, ...(wires ? { wires } : {}) })
      : null;
  } else if (entry.kind === 'surface') {
    const uv = surfaceRanges(obj, entry, values, bounds);
    job = uv ? jobFromEntry(entry, bounds, params, uv) : null;
  } else {
    job = jobFromEntry(entry, bounds, params);
  }
  if (job) job = withSections(job, obj, resolution, scale);
  if (job && isCurvatureMode(obj.shading.colorMode)) {
    job = withCurvature(job, entry, obj.shading.colorMode);
  }
  if (
    job &&
    obj.shading.colorMode === 'distance' &&
    (job.kind === 'explicit' || job.kind === 'implicit' || job.kind === 'surface')
  ) {
    job = { ...job, distance: { from: obj.shading.distanceFrom ?? [0, 0, 0] } };
  }
  if (
    job &&
    obj.shading.colorMode === 'flow' &&
    (job.kind === 'explicit' || job.kind === 'surface')
  ) {
    const flow = flowSpec(obj.shading.flowField, resolution, obj.shading.flowLog === true);
    if (flow) job = { ...job, flow };
  }
  return job && quality === 'draft' ? draftJob(job) : job;
}

/** Yüzey LIC için adı verilen (sembolik ya da yüklü) alan satırı; tellilerde ve tanımsızda null. */
function flowSpec(
  name: string | undefined,
  resolution: ObjectsResolution,
  log: boolean,
): FlowSpec | null {
  if (!name) return null;
  const field = Object.values(resolution.entries).find(
    (e): e is Extract<Entry, { kind: 'field' }> => e.kind === 'field' && e.name === name,
  );
  if (!field || field.wires) return null;
  const { values, points } = resolution;
  if (field.deps.some((d) => !(d in values) && !(d in points))) return null;
  return {
    comps: field.comps.map((c) => toSource(c, ['x', 'y', 'z'])) as Vec3<CompiledSource>,
    params: pickParams(values, field.deps),
    ...(log ? { log: true } : {}),
  };
}

/**
 * Eğriliğe göre boyama: yüzey işine ikinci mertebe dual kaynak eklenir (worker düğüm başına
 * K, H, κ₁, κ₂ hesaplar). İfade ikinci türevi desteklemiyorsa boyamasız kalır.
 */
function withCurvature(job: MeshJob, entry: Entry, mode: CurvatureMode): MeshJob {
  try {
    if (job.kind === 'explicit' && entry.kind === 'explicit') {
      const inputs = EXPLICIT_INPUTS[entry.axis];
      return {
        ...job,
        curvature: {
          kind: 'explicit',
          mode,
          axis: entry.axis,
          d2: toDualSource(entry.expr, inputs, inputs, 2),
        },
      };
    }
    if (job.kind === 'implicit' && entry.kind === 'implicit') {
      const xyz = ['x', 'y', 'z'];
      return {
        ...job,
        curvature: { kind: 'implicit', mode, d2: toDualSource(entry.expr, xyz, xyz, 2) },
      };
    }
    if (job.kind === 'surface' && entry.kind === 'surface') {
      const uv = ['u', 'v'];
      const d2 = entry.comps.map((c) => toDualSource(c, uv, uv, 2)) as Vec3<DualSource>;
      return { ...job, curvature: { kind: 'surface', mode, d2, u: job.u, v: job.v } };
    }
  } catch {
    // ikinci türevi olmayan fonksiyon (floor, mod…): eğrilik yok, düz renk
  }
  return job;
}

/**
 * Satır ayarlarından iş seçenekleri: dilim konumu ve akım çizgisi tohumları burada
 * hesaplanır. Dilim ya da tohum düzlemi konumu sayı değilse null.
 */
export function fieldOptions(
  settings: FieldSettings,
  params: Params,
  bounds: Bounds = DEFAULT_BOUNDS,
  charges: readonly ChargePoint[] = [],
): FieldOptions | null {
  const { scale, density, colorByMagnitude, slice, arrows } = settings;
  let sliceOption: FieldOptions['slice'] = null;
  if (slice !== 'none') {
    const at = evaluateConstant(settings.sliceAt, params);
    if (!Number.isFinite(at)) return null;
    sliceOption = { axis: slice, at };
  }
  let stream: FieldOptions['stream'] = null;
  if (settings.stream.enabled && settings.stream.seeding === 'charges') {
    // Akıya orantılı: yüklerden çıkan çizgiler, yüklere varınca durur.
    const { seeds, radius } = chargeSeeds(charges, settings.stream.count, bounds);
    stream = { seeds, sinks: charges.map((c) => c.p), sinkRadius: radius / 2 };
  } else if (settings.stream.enabled) {
    const at = evaluateConstant(settings.stream.at, params);
    if (!Number.isFinite(at)) return null;
    stream = { seeds: seedPoints(settings.stream, at, bounds) };
  }
  let map: FieldOptions['map'] = null;
  if (settings.map.quantity !== 'none') {
    const at = evaluateConstant(settings.map.at, params);
    if (!Number.isFinite(at)) return null;
    map = {
      quantity: settings.map.quantity,
      axis: settings.map.axis,
      at,
      contours: settings.map.contours === true,
      ...(settings.map.log ? { log: true } : {}),
    };
  }
  return {
    scale,
    density,
    colorByMagnitude,
    slice: sliceOption,
    arrows,
    stream,
    map,
    curlArrows: settings.curlArrows,
    ...(settings.helmholtz !== 'none' ? { helmholtz: settings.helmholtz } : {}),
    equipotential:
      settings.equipotential.enabled && charges.length
        ? { levels: equipotentialLevels(charges, settings.equipotential.count, bounds) }
        : null,
  };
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

/**
 * Sayı değerli parametre satırının kaydırıcısı: ad, değer ve aralık (yazılan değer aralığın
 * dışındaysa aralık onu kapsayacak şekilde genişler). Türetilmiş parametrede null.
 */
export function sliderOf(obj: PlotObject, entry: Entry, values: Params) {
  if (entry.kind !== 'parameter' || entry.deps.length > 0) return null;
  const e = entry.expr;
  const literal =
    e.type === 'ConstantNode' ||
    (e.type === 'OperatorNode' &&
      (e as unknown as { fn: string; args: { type: string }[] }).fn === 'unaryMinus' &&
      (e as unknown as { args: { type: string }[] }).args[0]?.type === 'ConstantNode');
  const value = values[entry.name];
  if (!literal || value === undefined) return null;

  let min = evaluateConstant(obj.slider[0], values);
  let max = evaluateConstant(obj.slider[1], values);
  if (!Number.isFinite(min) || !Number.isFinite(max) || min >= max) [min, max] = [-10, 10];
  // Yazılan değer aralığın dışındaysa aralık değeri kapsayacak şekilde genişler.
  min = Math.min(min, value);
  max = Math.max(max, value);
  const eq = obj.latex.indexOf('=');
  return { name: entry.name, nameLatex: obj.latex.slice(0, eq), value, min, max };
}

/** charges(…) alanının yükleri, sayısal; konumu ya da yükü hesaplanamayan yük atlanır. */
export function chargesOf(entry: Entry, values: Params): ChargePoint[] {
  if (entry.kind !== 'field' || !entry.sources) return [];
  const out: ChargePoint[] = [];
  for (const s of entry.sources) {
    const p = s.p.map((c) => compile(c, [])(values)) as [number, number, number];
    const q = compile(s.q, [])(values);
    if (p.every(Number.isFinite) && Number.isFinite(q)) out.push({ p, q });
  }
  return out;
}

/**
 * Biot–Savart alanlarının telleri: eğrinin kendi t aralığında örneklenmiş kırık çizgi ve
 * akımın değeri. Hesaplanamayan (tanımsız akım, geçersiz aralık) satıra sorun yazılır.
 */
function numericWires(
  objects: readonly PlotObject[],
  rows: readonly { id: string; entry: Entry }[],
  refs: Readonly<Record<string, string[]>>,
  values: Params,
  issues: Record<string, Issue>,
): Record<string, Wire[]> {
  const out: Record<string, Wire[]> = {};
  const entryById = new Map(rows.map((r) => [r.id, r.entry]));
  for (const [id, curveIds] of Object.entries(refs)) {
    const field = entryById.get(id);
    if (field?.kind !== 'field' || !field.wires || issues[id]) continue;
    if (field.deps.some((d) => !(d in values))) continue; // tanımsız ad: resolveParams yazdı
    const wires: Wire[] = [];
    for (const [i, curveId] of curveIds.entries()) {
      const curve = entryById.get(curveId);
      const obj = objects.find((o) => o.id === curveId);
      const t = obj && rangeOf(obj.tRange, values);
      const current = compile(field.wires[i]!.current, [])(values);
      if (curve?.kind !== 'curve' || !t || !Number.isFinite(current)) {
        issues[id] = { code: 'invalid-value', detail: field.wires[i]!.curve };
        break;
      }
      const fs = curve.comps.map((c) => compile(c, ['t']));
      wires.push(
        sampleWire((s) => fs.map((f) => f(s, values)) as [number, number, number], t, current),
      );
    }
    if (!issues[id]) out[id] = wires;
  }
  return out;
}

/** Alan satırının worker tanımı: sembolik (alan ya da sabit nokta) ya da Biot–Savart telleri. */
function fieldSpec(
  id: string,
  resolution: ObjectsResolution,
): { spec: FieldSpec; deps: string[] } | null {
  const e = resolution.entries[id];
  if (e?.kind === 'field' && e.wires) {
    const wires = resolution.wires[id];
    return wires ? { spec: { wires }, deps: e.deps } : null;
  }
  if (e?.kind !== 'field' && e?.kind !== 'point') return null;
  const comps = e.comps.map((c) => toSource(c, ['x', 'y', 'z'])) as [
    CompiledSource,
    CompiledSource,
    CompiledSource,
  ];
  return { spec: { comps }, deps: e.deps };
}

/** Parçacık işi: başlangıç konumu ve hızı, k ve süre (satırın t aralığının uzunluğu). */
function particleJob(
  obj: PlotObject,
  entry: Extract<Entry, { kind: 'particle' }>,
  resolution: ObjectsResolution,
  bounds: Bounds,
  scale: Scale,
): MeshJob | null {
  const { values, points } = resolution;
  if (entry.mode === 'frenet' && entry.tau) {
    const s = rangeOf(obj.tRange, values);
    if (!s || entry.deps.some((d) => !(d in values))) return null;
    return {
      kind: 'frenet',
      kappa: toSource(entry.k, [ARC]),
      tau: toSource(entry.tau, [ARC]),
      s,
      steps: FRENET_STEPS,
      bounds,
      scale,
      params: pickParams(values, entry.deps),
    };
  }
  const refs = resolution.particles[obj.id];
  if (!refs) return null;
  const e = refs.eId ? fieldSpec(refs.eId, resolution) : null;
  const b = refs.bId ? fieldSpec(refs.bId, resolution) : null;
  if ((refs.eId && !e) || (refs.bId && !b)) return null;
  const x0 = resolvePoint(entry.start, values, points);
  const v0 = resolvePoint(entry.velocity, values, points);
  const k = compile(entry.k, [])(values);
  const t = rangeOf(obj.tRange, values);
  if (!x0 || !v0 || !Number.isFinite(k) || !t) return null;
  const deps = [...entry.deps, ...(e?.deps ?? []), ...(b?.deps ?? [])];
  if (deps.some((d) => !(d in values) && !(d in points))) return null;
  return {
    kind: 'particle',
    ...(entry.mode === 'flow' ? { mode: entry.mode } : {}),
    e: e?.spec ?? null,
    b: b?.spec ?? null,
    x0,
    v0,
    k,
    T: t[1] - t[0],
    steps: PARTICLE_STEPS,
    bounds,
    scale,
    params: pickParams(values, deps),
  };
}

/**
 * Alan olarak kullanılan adlı noktalar (B = (0, 0, 1) değişken içermediği için nokta
 * sınıflanır) sabit vektör alanına çevrilir: nokta olarak değil ok olarak çizilir.
 */
function constantFields(
  entries: Record<string, Entry>,
  fieldIds: readonly (string | null)[],
): Record<string, Entry> {
  const out = { ...entries };
  for (const id of fieldIds) {
    const e = id ? out[id] : undefined;
    if (e?.kind !== 'point') continue;
    out[id!] = { kind: 'field', ...(e.name ? { name: e.name } : {}), comps: e.comps, deps: e.deps };
  }
  return out;
}

/** Yüzeyin örtük fonksiyonu G = 0: açık yüzeyde eksen − f, örtükte F, f(x, y) tanımında z − f. */
export function implicitOf(entry: Entry | undefined): MathNode | null {
  if (!entry) return null;
  if (entry.kind === 'implicit') return entry.expr;
  if (entry.kind === 'explicit' || isSurfaceFunction(entry)) {
    const axis = entry.kind === 'explicit' ? entry.axis : 'z';
    const expr = (entry as Extract<Entry, { kind: 'explicit' | 'function' }>).expr;
    return new math.OperatorNode('-', 'subtract', [
      new math.SymbolNode(axis),
      new math.ParenthesisNode(expr),
    ]);
  }
  return null;
}

/** Yüzey ve eğri işlerine kesit/kesişim/izdüşüm ekleri; ayar yoksa iş değişmez. */
function withSections(
  job: MeshJob,
  obj: PlotObject,
  resolution: ObjectsResolution,
  scale: Scale,
): MeshJob {
  if (
    job.kind !== 'explicit' &&
    job.kind !== 'implicit' &&
    job.kind !== 'surface' &&
    job.kind !== 'curve'
  ) {
    return job;
  }
  const s = obj.sections;
  const surface = job.kind !== 'curve';
  const sections: SectionOptions = { scale };
  let params = job.params;
  if (surface && s.slice !== 'none') {
    const at = evaluateConstant(s.sliceAt, resolution.values);
    if (Number.isFinite(at)) sections.slice = { axis: s.slice, at, plane: s.plane };
  }
  if (surface && s.intersect && s.intersect !== obj.id && !resolution.issues[s.intersect]) {
    const target = resolution.entries[s.intersect];
    const g = implicitOf(target);
    const deps = target && 'deps' in target ? target.deps : [];
    if (g && deps.every((d) => d in resolution.values)) {
      sections.intersect = toSource(g, ['x', 'y', 'z']);
      params = { ...params, ...pickParams(resolution.values, deps) };
    }
  }
  if (s.projection.length) sections.projection = [...s.projection];
  if (!sections.slice && !sections.intersect && !sections.projection) return job;
  return { ...job, params, sections };
}
