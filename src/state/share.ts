import { compressToEncodedURIComponent, decompressFromEncodedURIComponent } from 'lz-string';
import {
  DEFAULT_ANIMATION,
  PLAY_MODES,
  SPEEDS,
  type AnimationSettings,
  type PlayMode,
} from '../core/animate.ts';
import { CURVE_EXTRAS, type CurveExtra } from '../core/curveExtras.ts';
import {
  DEFAULT_DH,
  DH_LIMIT,
  PAYLOAD_LIMIT,
  WORKSPACE_COUNTS,
  type DhExercise,
  type DhRow,
  type DhSettings,
} from '../core/dh.ts';
import {
  MAX_BLEND,
  MAX_DURATION,
  MIN_BLEND,
  MIN_DURATION,
  PROFILES,
  type Profile,
  type TrajectorySettings,
} from '../core/trajectory.ts';
import {
  DEFAULT_GEODESIC,
  type GeodesicSettings,
  GEODESIC_MODES,
  type GeodesicMode,
} from '../core/geodesicSettings.ts';
import { DEFAULT_PROBE, type ProbeSettings } from '../core/probe.ts';
import { DEFAULT_SECTIONS, type SectionSettings } from '../core/sections.ts';
import {
  CURVE_NETS,
  DEFAULT_SHADING,
  isCurvatureMode,
  type CurveNet,
  type ShadingSettings,
} from '../core/shading.ts';
import {
  DEFAULT_CURL,
  DEFAULT_FIELD,
  DEFAULT_FLUX,
  DEFAULT_PARTICLES,
  DEFAULT_STREAM,
  PARTICLE_COUNTS,
  PARTICLE_SPEEDS,
  MAX_CLICK_SEEDS,
  MAX_DENSITY,
  MAX_SEEDS,
  MIN_DENSITY,
  MIN_SEEDS,
  HELMHOLTZ_PARTS,
  type FieldScale,
  type CurlSettings,
  type FieldSettings,
  type FluxSettings,
  type Seeding,
  type SliceAxis,
  type StreamSettings,
} from '../geometry/field.ts';

/**
 * Paylaşılan sahne: nesneler, görüntü aralığı ve kamera. URL'de `#s=…` olarak,
 * lz-string ile sıkıştırılmış JSON şeklinde durur.
 *
 * Bağlantılar dışarıdan gelir; çözülürken her alan doğrulanır, sınırlanır ve bozuk
 * alanlar varsayılana döner. (İfadeler zaten yalnızca izin verilen fonksiyonlarla
 * JS'e çevrildiğinden bağlantıdan kod çalıştırılamaz; buradaki denetim sağlamlık içindir.)
 */
export interface SharedObject {
  latex: string;
  color: string;
  visible: boolean;
  tRange: [string, string];
  uRange: [string, string];
  vRange: [string, string];
  slider: [string, string];
  field: FieldSettings;
  shading: ShadingSettings;
  animation: AnimationSettings;
  probe: ProbeSettings;
  /** Kesişim hedefi satır sırasıyla (kimlikler bağlantıdan yüklemede yenilenir). */
  sections: SectionSettings<number>;
  geodesic: GeodesicSettings;
  dh: DhSettings;
}

export type AxisText = readonly [string, string];

export interface SharedScene {
  objects: SharedObject[];
  bounds: { x: AxisText; y: AxisText; z: AxisText };
  equalScale: boolean;
  /** Kamera konumu ve hedefi (dünya koordinatı); yoksa ana görünüm. */
  camera?: { position: [number, number, number]; target: [number, number, number] };
  /** Sunum adımları: her biri ayrı bir sahne (satırlar, aralık, kamera). */
  steps?: SharedStep[];
  /**
   * Paylaşan İleri düzeydeydi: bağlantıyı açanda İleri araçlar açılır (zorla Temel'e
   * indirilmez; düzey kişisel tercihtir).
   */
  advanced?: true;
  /** Ödev bağlantısı: görev metni (düz yazı, `$…$` arası LaTeX). */
  task?: string;
}

export type SharedStep = Omit<SharedScene, 'steps' | 'advanced' | 'task'>;

const VERSION = 1;
const HASH_KEY = 's';

export const LIMITS = { objects: 200, latex: 2000, range: 100, steps: 50, task: 2000 } as const;

const DEFAULT_T: AxisText = ['0', '2\\pi'];
const DEFAULT_U: AxisText = ['0', '2\\pi'];
const DEFAULT_V: AxisText = ['0', '\\pi'];
const DEFAULT_SLIDER: AxisText = ['-10', '10'];
const DEFAULT_AXIS: AxisText = ['-5', '5'];
const FALLBACK_COLOR = '#0072b2';

/** Kısa anahtarlı biçim: varsayılan değerler yazılmaz, böylece bağlantı kısa kalır. */
interface Compact extends CompactStep {
  v: number;
  /** Sunum adımları */
  st?: CompactStep[];
  /** İleri araçlar açık paylaşıldı */
  lv?: 1;
  /** Görev metni */
  tk?: string;
}

interface CompactStep {
  o: {
    l: string;
    c: string;
    h?: 1;
    t?: AxisText;
    u?: AxisText;
    v?: AxisText;
    s?: AxisText;
    /** Vektör alanı ayarlarının varsayılandan farklı olanları. */
    f?: Partial<FieldSettings>;
    /** Yüzey boyamasının varsayılandan farklı olanları. */
    g?: Partial<ShadingSettings>;
    /** Kaydırıcı oynatma kipi ve hızı (varsayılandan farklıysa). */
    a?: Partial<AnimationSettings>;
    /** Jeodezik ayarlarının varsayılandan farklı olanları. */
    j?: Partial<GeodesicSettings>;
    /** Prob: açık mı, konum, yön açısı (yalnızca açıksa yazılır). */
    p?: { a?: number[]; t?: number; u?: number; f?: 'b'; l?: 1; s?: 1; g?: 1; x?: string };
  }[];
  b?: { x?: AxisText; y?: AxisText; z?: AxisText };
  e?: 1;
  k?: number[];
}

export function encodeScene(scene: SharedScene): string {
  const compact: Compact = { v: VERSION, ...compactStep(scene) };
  if (scene.steps?.length) compact.st = scene.steps.map(compactStep);
  if (scene.advanced) compact.lv = 1;
  const task = scene.task?.trim();
  if (task) compact.tk = task.slice(0, LIMITS.task);
  return compressToEncodedURIComponent(JSON.stringify(compact));
}

function compactStep(scene: SharedStep): CompactStep {
  const compact: CompactStep = {
    o: scene.objects.map((o) => ({
      l: o.latex,
      c: o.color,
      ...(o.visible ? {} : { h: 1 as const }),
      ...(sameRange(o.tRange, DEFAULT_T) ? {} : { t: o.tRange }),
      ...(sameRange(o.uRange, DEFAULT_U) ? {} : { u: o.uRange }),
      ...(sameRange(o.vRange, DEFAULT_V) ? {} : { v: o.vRange }),
      ...(sameRange(o.slider, DEFAULT_SLIDER) ? {} : { s: o.slider }),
      ...diff('f', o.field, DEFAULT_FIELD),
      ...diff('g', o.shading, DEFAULT_SHADING),
      ...diff('a', o.animation, DEFAULT_ANIMATION),
      ...probeCompact(o.probe),
      ...diff('k', o.sections, DEFAULT_SECTIONS as SectionSettings<number>),
      ...diff('j', o.geodesic, DEFAULT_GEODESIC),
      ...dhCompact(o.dh),
    })),
  };
  const b: Compact['b'] = {};
  for (const axis of ['x', 'y', 'z'] as const) {
    if (!sameRange(scene.bounds[axis], DEFAULT_AXIS)) b[axis] = scene.bounds[axis];
  }
  if (Object.keys(b).length > 0) compact.b = b;
  if (scene.equalScale) compact.e = 1;
  if (scene.camera) {
    compact.k = [...scene.camera.position, ...scene.camera.target].map(
      (n) => Math.round(n * 1000) / 1000,
    );
  }
  return compact;
}

/** Bozuk, eski sürüm ya da tanınmayan veride null. */
export function decodeScene(encoded: string): SharedScene | null {
  let raw: unknown;
  try {
    const json = decompressFromEncodedURIComponent(encoded);
    if (!json) return null;
    raw = JSON.parse(json);
  } catch {
    return null;
  }
  if (!isRecord(raw) || raw.v !== VERSION || !Array.isArray(raw.o)) return null;
  const scene: SharedScene = decodeStep(raw);
  if (Array.isArray(raw.st)) {
    const steps = raw.st
      .filter((st): st is Record<string, unknown> => isRecord(st) && Array.isArray(st.o))
      .slice(0, LIMITS.steps)
      .map(decodeStep);
    if (steps.length > 0) scene.steps = steps;
  }
  if (raw.lv === 1) scene.advanced = true;
  if (typeof raw.tk === 'string' && raw.tk.trim()) scene.task = raw.tk.slice(0, LIMITS.task);
  return scene;
}

function decodeStep(raw: Record<string, unknown>): SharedStep {
  const objects: SharedObject[] = (raw.o as unknown[])
    .slice(0, LIMITS.objects)
    .filter(isRecord)
    .map((o) => ({
      latex: text(o.l, LIMITS.latex) ?? '',
      color:
        typeof o.c === 'string' && /^#[0-9a-f]{6}$/i.test(o.c) ? o.c.toLowerCase() : FALLBACK_COLOR,
      visible: o.h !== 1,
      tRange: range(o.t) ?? [...DEFAULT_T],
      uRange: range(o.u) ?? [...DEFAULT_U],
      vRange: range(o.v) ?? [...DEFAULT_V],
      slider: range(o.s) ?? [...DEFAULT_SLIDER],
      field: fieldSettings(o.f),
      shading: shadingSettings(o.g),
      animation: animationSettings(o.a),
      probe: probeSettings(o.p),
      sections: sectionSettings(o.k),
      geodesic: geodesicSettings(o.j),
      dh: dhSettings(o.d, o.dt, o.dj, o.de, o.dw, o.dy, o.dx, o.dg),
    }));

  const b = isRecord(raw.b) ? raw.b : {};
  const scene: SharedStep = {
    objects,
    bounds: {
      x: range(b.x) ?? DEFAULT_AXIS,
      y: range(b.y) ?? DEFAULT_AXIS,
      z: range(b.z) ?? DEFAULT_AXIS,
    },
    equalScale: raw.e === 1,
  };
  if (Array.isArray(raw.k) && raw.k.length === 6 && raw.k.every(isFiniteNumber)) {
    const k = raw.k as number[];
    scene.camera = { position: [k[0]!, k[1]!, k[2]!], target: [k[3]!, k[4]!, k[5]!] };
  }
  return scene;
}

/** Adres çubuğundaki `#s=…` değerini okur. */
export function sceneFromHash(hash: string): SharedScene | null {
  const value = new URLSearchParams(hash.replace(/^#/, '')).get(HASH_KEY);
  return value ? decodeScene(value) : null;
}

export function hashForScene(scene: SharedScene): string {
  return `#${HASH_KEY}=${encodeScene(scene)}`;
}

/** Ayar nesnesinin varsayılandan farklı alanları, `key` altında; fark yoksa boş. */
function diff<K extends string, T extends object>(key: K, value: T, defaults: T) {
  const out: Partial<T> = {};
  // Varsayılanda olmayan isteğe bağlı alanlar da (ör. distanceFrom, flowField) yazılır.
  const keys = new Set([...Object.keys(defaults), ...Object.keys(value)] as (keyof T)[]);
  for (const k of keys) {
    // İç içe ayarlar (akım çizgileri) değerce karşılaştırılır.
    if (JSON.stringify(value[k]) !== JSON.stringify(defaults[k])) out[k] = value[k];
  }
  return (Object.keys(out).length > 0 ? { [key]: out } : {}) as Partial<Record<K, Partial<T>>>;
}

const round4 = (v: number) => Math.round(v * 1e4) / 1e4;

function probeCompact(p: ProbeSettings): {
  p?: { a?: number[]; t?: number; u?: number; f?: 'b'; l?: 1; s?: 1; g?: 1; x?: string };
} {
  if (!p.enabled) return {};
  return {
    p: {
      ...(p.at ? { a: p.at.map(round4) } : {}),
      ...(p.angle !== 0 ? { t: round4(p.angle) } : {}),
      ...(p.t !== null ? { u: round4(p.t) } : {}),
      ...(p.frame === 'bishop' ? { f: 'b' as const } : {}),
      ...(p.along ? { l: 1 as const } : {}),
      ...(p.shape ? { s: 1 as const } : {}),
      ...(p.gauss ? { g: 1 as const } : {}),
      ...(p.extras.length ? { x: p.extras.map((e) => EXTRA_CODES[e]).join('') } : {}),
    },
  };
}

/** Jeodezik ayarları (bağlantıdan): bozuk alanlar varsayılana döner. */
function geodesicSettings(v: unknown): GeodesicSettings {
  const g = isRecord(v) ? v : {};
  const d = DEFAULT_GEODESIC;
  const str = (x: unknown, fallback: string) => text(x, LIMITS.range) ?? fallback;
  return {
    enabled: g.enabled === true,
    u: str(g.u, d.u),
    v: str(g.v, d.v),
    angle: isFiniteNumber(g.angle) ? g.angle : d.angle,
    length: str(g.length, d.length),
    circles: g.circles === true,
    mode: GEODESIC_MODES.includes(g.mode as GeodesicMode) ? (g.mode as GeodesicMode) : 'shoot',
    u2: str(g.u2, d.u2),
    v2: str(g.v2, d.v2),
    radius: str(g.radius, d.radius),
  };
}

function trajectoryCompact(t: TrajectorySettings): (string | number | number[])[] {
  const out = [t.profile, t.duration, t.blend, t.a, t.b];
  return t.space === 'cartesian' ? [...out, 'c'] : out;
}

/** Yörünge (bağlantıdan): profil ve sayılar geçersizse yok sayılır, sınırlar kırpılır. */
function trajectorySettings(v: unknown): { trajectory?: TrajectorySettings } {
  if (!Array.isArray(v) || (v.length !== 5 && v.length !== 6)) return {};
  const [profile, duration, blend, a, b, space] = v as unknown[];
  const list = (x: unknown): x is number[] =>
    Array.isArray(x) && x.length > 0 && x.length <= DH_LIMIT && x.every(isFiniteNumber);
  if (
    !PROFILES.includes(profile as Profile) ||
    !isFiniteNumber(duration) ||
    !isFiniteNumber(blend) ||
    !list(a) ||
    !list(b) ||
    a.length !== b.length
  )
    return {};
  return {
    trajectory: {
      profile: profile as Profile,
      duration: Math.min(MAX_DURATION, Math.max(MIN_DURATION, duration)),
      blend: Math.min(MAX_BLEND, Math.max(MIN_BLEND, blend)),
      a,
      b,
      ...(space === 'c' ? { space: 'cartesian' as const } : {}),
    },
  };
}

/** DH tablosu bağlantıda satır başına [θ, d, a, α, tür] (tür: R/P/F, modifiyede sonda "m"). */
const rowCompact = (r: DhRow): string[] => [
  r.theta,
  r.d,
  r.a,
  r.alpha,
  r.joint + (r.convention === 'mdh' ? 'm' : ''),
];

function dhRows(v: readonly unknown[]): DhRow[] {
  const rows: DhRow[] = [];
  for (const r of v.slice(0, DH_LIMIT)) {
    if (!Array.isArray(r) || r.length !== 5) continue;
    const cells = r.slice(0, 4).map((c) => text(c, LIMITS.range));
    const kind = typeof r[4] === 'string' ? r[4] : '';
    const joint = kind[0];
    if (cells.some((c) => c === null) || (joint !== 'R' && joint !== 'P' && joint !== 'F'))
      continue;
    rows.push({
      theta: cells[0]!,
      d: cells[1]!,
      a: cells[2]!,
      alpha: cells[3]!,
      joint,
      convention: kind[1] === 'm' ? 'mdh' : 'std',
    });
  }
  return rows;
}

function exerciseSettings(v: unknown): { exercise?: DhExercise } {
  if (!Array.isArray(v) || v.length !== 2 || !Array.isArray(v[1])) return {};
  const kind = v[0];
  const answer = dhRows(v[1] as unknown[]);
  return (kind === 'table' || kind === 'tip') && answer.length > 0
    ? { exercise: { kind, answer } }
    : {};
}

function dhCompact(dh: DhSettings): {
  d?: string[][];
  dt?: 1;
  dj?: 'v' | 'w';
  de?: 'v' | 'f';
  dw?: number;
  dy?: (string | number | number[])[];
  dx?: [string, string[][]];
  dg?: number;
} {
  const trace = {
    ...(dh.trace ? { dt: 1 as const } : {}),
    ...(dh.jacobian ? { dj: dh.jacobian } : {}),
    ...(dh.ellipsoid ? { de: dh.ellipsoid === 'velocity' ? ('v' as const) : ('f' as const) } : {}),
    ...(dh.workspace ? { dw: dh.workspace } : {}),
    ...(dh.gravity ? { dg: dh.gravity.payload } : {}),
    ...(dh.trajectory ? { dy: trajectoryCompact(dh.trajectory) } : {}),
    ...(dh.exercise
      ? { dx: [dh.exercise.kind, dh.exercise.answer.map(rowCompact)] as [string, string[][]] }
      : {}),
  };
  if (JSON.stringify(dh.rows) === JSON.stringify(DEFAULT_DH.rows)) return trace;
  return {
    ...trace,
    d: dh.rows.map(rowCompact),
  };
}

function dhSettings(
  v: unknown,
  trace: unknown,
  jacobian: unknown,
  ellipsoid: unknown,
  workspace: unknown,
  trajectory: unknown,
  exercise: unknown,
  gravity?: unknown,
): DhSettings {
  const extra: Omit<DhSettings, 'rows'> = {
    trace: trace === 1,
    ...(jacobian === 'v' || jacobian === 'w' ? { jacobian } : {}),
    ...(ellipsoid === 'v' ? { ellipsoid: 'velocity' as const } : {}),
    ...(ellipsoid === 'f' ? { ellipsoid: 'force' as const } : {}),
    ...(WORKSPACE_COUNTS.includes(workspace as number) ? { workspace: workspace as number } : {}),
    ...trajectorySettings(trajectory),
    ...exerciseSettings(exercise),
    ...(isFiniteNumber(gravity) && gravity >= 0 && gravity <= PAYLOAD_LIMIT
      ? { gravity: { payload: gravity } }
      : {}),
  };
  if (!Array.isArray(v)) return { ...DEFAULT_DH, ...extra };
  const rows = dhRows(v);
  return rows.length > 0 ? { rows, ...extra } : { ...DEFAULT_DH, ...extra };
}

/** Eğri ekleri bağlantıda tek harfle. */
const EXTRA_CODES: Record<CurveExtra, string> = {
  evolute: 'e',
  tantrix: 't',
  comb: 'c',
  sphere: 's',
  darboux: 'd',
  plot: 'g',
};

function probeSettings(v: unknown): ProbeSettings {
  if (!isRecord(v)) return DEFAULT_PROBE;
  const at =
    Array.isArray(v.a) && v.a.length === 3 && v.a.every(isFiniteNumber)
      ? (v.a as [number, number, number])
      : null;
  const angle = isFiniteNumber(v.t) ? v.t : 0;
  const t = isFiniteNumber(v.u) ? v.u : null;
  return {
    enabled: true,
    at,
    angle,
    t,
    frame: v.f === 'b' ? 'bishop' : 'frenet',
    along: v.l === 1,
    shape: v.s === 1,
    gauss: v.g === 1,
    extras:
      typeof v.x === 'string'
        ? CURVE_EXTRAS.filter((e) => (v.x as string).includes(EXTRA_CODES[e]))
        : [],
  };
}

const SLICES = ['none', 'x', 'y', 'z'] as const;

function sectionSettings(v: unknown): SectionSettings<number> {
  const d = DEFAULT_SECTIONS as SectionSettings<number>;
  if (!isRecord(v)) return d;
  const axes = ['x', 'y', 'z'] as const;
  return {
    slice: SLICES.includes(v.slice as 'x') ? (v.slice as SectionSettings['slice']) : d.slice,
    sliceAt: text(v.sliceAt, LIMITS.range) ?? d.sliceAt,
    plane: typeof v.plane === 'boolean' ? v.plane : d.plane,
    intersect:
      Number.isInteger(v.intersect) &&
      (v.intersect as number) >= 0 &&
      (v.intersect as number) < LIMITS.objects
        ? (v.intersect as number)
        : null,
    projection: Array.isArray(v.projection)
      ? axes.filter((a) => (v.projection as unknown[]).includes(a))
      : [],
  };
}

function animationSettings(v: unknown): AnimationSettings {
  const a = isRecord(v) ? v : {};
  return {
    mode: PLAY_MODES.includes(a.mode as PlayMode) ? (a.mode as PlayMode) : DEFAULT_ANIMATION.mode,
    speed: SPEEDS.includes(a.speed as number) ? (a.speed as number) : DEFAULT_ANIMATION.speed,
  };
}

function shadingSettings(v: unknown): ShadingSettings {
  const g = isRecord(v) ? v : {};
  const bool = (x: unknown, fallback: boolean) => (typeof x === 'boolean' ? x : fallback);
  return {
    colorMode:
      g.colorMode === 'height' ||
      g.colorMode === 'distance' ||
      g.colorMode === 'flow' ||
      (typeof g.colorMode === 'string' && isCurvatureMode(g.colorMode))
        ? (g.colorMode as ShadingSettings['colorMode'])
        : 'solid',
    contours: bool(g.contours, DEFAULT_SHADING.contours),
    grid: bool(g.grid, DEFAULT_SHADING.grid),
    opacity:
      isFiniteNumber(g.opacity) && g.opacity >= 0.1 && g.opacity <= 1
        ? g.opacity
        : DEFAULT_SHADING.opacity,
    lines: CURVE_NETS.includes(g.lines as CurveNet) ? (g.lines as CurveNet) : DEFAULT_SHADING.lines,
    ...(Array.isArray(g.distanceFrom) &&
    g.distanceFrom.length === 3 &&
    g.distanceFrom.every(isFiniteNumber)
      ? { distanceFrom: g.distanceFrom as [number, number, number] }
      : {}),
    ...(typeof g.flowField === 'string' && /^[A-Za-z][A-Za-z0-9_]{0,15}$/.test(g.flowField)
      ? { flowField: g.flowField }
      : {}),
    ...(g.flowLog === true ? { flowLog: true } : {}),
  };
}

const FIELD_SCALES: readonly FieldScale[] = ['linear', 'normalize', 'log'];
const SLICE_AXES: readonly SliceAxis[] = ['none', 'x', 'y', 'z'];

function fieldSettings(v: unknown): FieldSettings {
  const f = isRecord(v) ? v : {};
  const pick = <T>(value: unknown, allowed: readonly T[], fallback: T): T =>
    allowed.includes(value as T) ? (value as T) : fallback;
  return {
    scale: pick(f.scale, FIELD_SCALES, DEFAULT_FIELD.scale),
    density:
      Number.isInteger(f.density) &&
      (f.density as number) >= MIN_DENSITY &&
      (f.density as number) <= MAX_DENSITY
        ? (f.density as number)
        : DEFAULT_FIELD.density,
    colorByMagnitude:
      typeof f.colorByMagnitude === 'boolean' ? f.colorByMagnitude : DEFAULT_FIELD.colorByMagnitude,
    slice: pick(f.slice, SLICE_AXES, DEFAULT_FIELD.slice),
    sliceAt: text(f.sliceAt, LIMITS.range) ?? DEFAULT_FIELD.sliceAt,
    arrows: typeof f.arrows === 'boolean' ? f.arrows : DEFAULT_FIELD.arrows,
    stream: streamSettings(f.stream),
    flux: fluxSettings(f.flux),
    curl: curlSettings(f.curl),
    map: mapSettings(f.map),
    curlArrows: f.curlArrows === true,
    equipotential: equipotentialSettings(f.equipotential),
    helmholtz: pick(f.helmholtz, HELMHOLTZ_PARTS, DEFAULT_FIELD.helmholtz),
    ...(isRecord(f.particles)
      ? {
          particles: {
            count: pick(
              f.particles.count,
              PARTICLE_COUNTS as readonly number[],
              DEFAULT_PARTICLES.count,
            ),
            speed: pick(
              f.particles.speed,
              PARTICLE_SPEEDS as readonly number[],
              DEFAULT_PARTICLES.speed,
            ),
          },
        }
      : {}),
  };
}

function equipotentialSettings(v: unknown): FieldSettings['equipotential'] {
  const d = DEFAULT_FIELD.equipotential;
  if (!isRecord(v)) return d;
  return {
    enabled: v.enabled === true,
    count:
      Number.isInteger(v.count) && (v.count as number) >= 1 && (v.count as number) <= 6
        ? (v.count as number)
        : d.count,
  };
}

const MAP_QUANTITIES: readonly FieldSettings['map']['quantity'][] = [
  'none',
  'div',
  'curl',
  'magnitude',
  'lic',
];

function mapSettings(v: unknown): FieldSettings['map'] {
  const d = DEFAULT_FIELD.map;
  if (!isRecord(v)) return d;
  return {
    quantity: MAP_QUANTITIES.includes(v.quantity as 'div') ? (v.quantity as 'div') : d.quantity,
    axis: AXES3.includes(v.axis as 'x') ? (v.axis as 'x' | 'y' | 'z') : d.axis,
    at: text(v.at, LIMITS.range) ?? d.at,
    ...(v.contours === true ? { contours: true } : {}),
    ...(v.log === true ? { log: true } : {}),
  };
}

function curlSettings(v: unknown): CurlSettings {
  const d = DEFAULT_CURL;
  if (!isRecord(v)) return d;
  const vec = (x: unknown) =>
    Array.isArray(x) && x.length === 3 && x.every(isFiniteNumber)
      ? (x as [number, number, number])
      : null;
  const axis = vec(v.axis);
  return {
    enabled: v.enabled === true,
    center: vec(v.center),
    axis:
      axis && Math.hypot(...axis) > 0
        ? axis
        : ['x', 'y', 'z', 'curl'].includes(v.axis as string)
          ? (v.axis as 'x')
          : d.axis,
    radius: isFiniteNumber(v.radius) && v.radius > 0 && v.radius <= 1e6 ? v.radius : d.radius,
    spin: typeof v.spin === 'boolean' ? v.spin : d.spin,
  };
}

const FLUX_VIEWS: readonly FluxSettings['view'][] = ['total', 'x', 'y', 'z'];

function fluxSettings(v: unknown): FluxSettings {
  const d = DEFAULT_FLUX;
  if (!isRecord(v)) return d;
  const c = v.center;
  return {
    enabled: v.enabled === true,
    shape: v.shape === 'sphere' ? 'sphere' : 'cube',
    center:
      Array.isArray(c) && c.length === 3 && c.every(isFiniteNumber)
        ? (c as [number, number, number])
        : null,
    size: isFiniteNumber(v.size) && v.size > 0 && v.size <= 1e6 ? v.size : d.size,
    view: FLUX_VIEWS.includes(v.view as 'x') ? (v.view as FluxSettings['view']) : d.view,
  };
}

const SEEDINGS: readonly Seeding[] = ['plane', 'rake', 'click', 'charges'];
const AXES3 = ['x', 'y', 'z'] as const;

/** (u, v) çifti: iki sonlu sayı. */
function pair(v: unknown): [number, number] | null {
  return Array.isArray(v) && v.length === 2 && v.every(isFiniteNumber)
    ? [v[0] as number, v[1] as number]
    : null;
}

function streamSettings(v: unknown): StreamSettings {
  const d = DEFAULT_STREAM;
  if (!isRecord(v)) return d;
  const rake = Array.isArray(v.rake) && v.rake.length === 2 ? v.rake.map(pair) : null;
  return {
    enabled: v.enabled === true,
    seeding: SEEDINGS.includes(v.seeding as Seeding) ? (v.seeding as Seeding) : d.seeding,
    axis: AXES3.includes(v.axis as 'x') ? (v.axis as 'x' | 'y' | 'z') : d.axis,
    at: text(v.at, LIMITS.range) ?? d.at,
    count:
      Number.isInteger(v.count) &&
      (v.count as number) >= MIN_SEEDS &&
      (v.count as number) <= MAX_SEEDS
        ? (v.count as number)
        : d.count,
    rake: rake && rake[0] && rake[1] ? [rake[0], rake[1]] : d.rake,
    points: Array.isArray(v.points)
      ? v.points
          .slice(0, MAX_CLICK_SEEDS)
          .map(pair)
          .filter((p): p is [number, number] => p !== null)
      : [],
  };
}

function sameRange(a: AxisText, b: AxisText) {
  return a[0] === b[0] && a[1] === b[1];
}

function range(v: unknown): [string, string] | null {
  if (!Array.isArray(v) || v.length !== 2) return null;
  const lo = text(v[0], LIMITS.range);
  const hi = text(v[1], LIMITS.range);
  return lo !== null && hi !== null ? [lo, hi] : null;
}

function text(v: unknown, max: number): string | null {
  return typeof v === 'string' && v.length <= max ? v : null;
}

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function isFiniteNumber(v: unknown): v is number {
  return typeof v === 'number' && Number.isFinite(v);
}
