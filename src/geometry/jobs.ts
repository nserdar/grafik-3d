import { scaleBounds, UNIT_SCALE, type Bounds, type Scale } from '../core/bounds.ts';
import type { Axis, Entry, Vec3 } from '../core/classify.ts';
import { bind, toSource, type CompiledSource, type Params } from '../core/compile.ts';
import { sampleCurve } from './curve.ts';
import { EXPLICIT_INPUTS, explicitSurface } from './explicit.ts';
import { implicitSurface } from './implicit.ts';
import { parametricSurface } from './parametric.ts';
import type { MeshData } from './mesh.ts';
import { tubeMesh } from './tube.ts';

/**
 * Worker'a gönderilen iş: yalnızca düz veri (structured clone ile kopyalanır).
 * İfadeler derlenmiş JS kaynağı olarak gider; worker math.js yüklemez.
 */
export type MeshJob =
  | {
      kind: 'explicit';
      axis: Axis;
      f: CompiledSource;
      bounds: Bounds;
      params: Params;
      resolution: number;
    }
  | {
      kind: 'implicit';
      f: CompiledSource;
      bounds: Bounds;
      params: Params;
      resolution: number;
    }
  | {
      kind: 'surface';
      comps: Vec3<CompiledSource>;
      u: readonly [number, number];
      v: readonly [number, number];
      bounds: Bounds;
      params: Params;
      resolution: number;
    }
  | {
      kind: 'curve';
      comps: Vec3<CompiledSource>;
      t: readonly [number, number];
      bounds: Bounds;
      /** Tüp ekranda yuvarlak görünsün diye dünya ölçeği (bkz. displayScale). */
      scale: Scale;
      params: Params;
    };

export const EXPLICIT_RESOLUTION = 128;
/** Kenar başına düğüm; 64³ ≈ 262 bin değerlendirme. */
export const IMPLICIT_RESOLUTION = 64;
/** Kaydırıcı sürüklenirken kullanılan kaba çözünürlükler (bırakınca tam çözünürlük gelir). */
export const DRAFT_EXPLICIT_RESOLUTION = 48;
export const DRAFT_IMPLICIT_RESOLUTION = 32;
/** Parametrik yüzey: u ve v yönünde düğüm sayısı. */
export const SURFACE_RESOLUTION = 128;
export const DRAFT_SURFACE_RESOLUTION = 40;
/** Eğrilerin varsayılan parametre aralığı. */
export const DEFAULT_T_RANGE = [0, 2 * Math.PI] as const;
/**
 * Parametrik yüzeylerin varsayılan aralıkları: standart küre (cos u sin v, sin u sin v, cos v).
 * v ∈ [0, 2π] küreyi iki kez kaplar; üst üste binen katmanlar benekli görünebilir.
 */
export const DEFAULT_U_RANGE = [0, 2 * Math.PI] as const;
export const DEFAULT_V_RANGE = [0, Math.PI] as const;

/** Girdinin türüne göre ek seçenekler (aralıklar, eksen ölçeği). */
export interface JobOptions {
  t?: readonly [number, number];
  u?: readonly [number, number];
  v?: readonly [number, number];
  scale?: Scale;
}
/** Tüp yarıçapı, görüntü kutusunun en uzun kenarına oranla. */
const TUBE_RADIUS = 0.006;

/** Ana thread'de: girdiden iş tanımı. Henüz çizilmeyen türler için null. */
export function jobFromEntry(
  entry: Entry,
  bounds: Bounds,
  params: Params,
  options: JobOptions = {},
): MeshJob | null {
  const {
    t = DEFAULT_T_RANGE,
    u = DEFAULT_U_RANGE,
    v = DEFAULT_V_RANGE,
    scale = UNIT_SCALE,
  } = options;
  switch (entry.kind) {
    case 'explicit':
      return {
        kind: 'explicit',
        axis: entry.axis,
        f: toSource(entry.expr, EXPLICIT_INPUTS[entry.axis]),
        bounds,
        params,
        resolution: EXPLICIT_RESOLUTION,
      };
    case 'implicit':
      return {
        kind: 'implicit',
        f: toSource(entry.expr, ['x', 'y', 'z']),
        bounds,
        params,
        resolution: IMPLICIT_RESOLUTION,
      };
    case 'surface':
      return {
        kind: 'surface',
        comps: entry.comps.map((c) => toSource(c, ['u', 'v'])) as Vec3<CompiledSource>,
        u,
        v,
        bounds,
        params,
        resolution: SURFACE_RESOLUTION,
      };
    case 'curve':
      return {
        kind: 'curve',
        comps: entry.comps.map((c) => toSource(c, ['t'])) as Vec3<CompiledSource>,
        t,
        bounds,
        scale,
        params,
      };
    default:
      return null;
  }
}

/** Aynı işin kaba çözünürlüklü hali (eğriler zaten ucuz; değişmez). */
export function draftJob(job: MeshJob): MeshJob {
  switch (job.kind) {
    case 'explicit':
      return { ...job, resolution: Math.min(job.resolution, DRAFT_EXPLICIT_RESOLUTION) };
    case 'implicit':
      return { ...job, resolution: Math.min(job.resolution, DRAFT_IMPLICIT_RESOLUTION) };
    case 'surface':
      return { ...job, resolution: Math.min(job.resolution, DRAFT_SURFACE_RESOLUTION) };
    case 'curve':
      return job;
  }
}

/** Worker'da (ya da testte): işi çalıştırıp ağı üretir. */
export function runJob(job: MeshJob): MeshData {
  const p = job.params;
  switch (job.kind) {
    case 'explicit': {
      const f = bind(job.f, p);
      return explicitSurface((a, b) => f(a, b), job.axis, job.bounds, job.resolution);
    }
    case 'implicit': {
      const f = bind(job.f, p);
      return implicitSurface((x, y, z) => f(x, y, z), job.bounds, job.resolution);
    }
    case 'surface': {
      const [fx, fy, fz] = job.comps.map((c) => bind(c, p)) as Vec3<ReturnType<typeof bind>>;
      const n = job.resolution;
      return parametricSurface(
        (u, v) => [fx(u, v), fy(u, v), fz(u, v)],
        job.u,
        job.v,
        job.bounds,
        n,
        n,
      );
    }
    case 'curve': {
      const [fx, fy, fz] = job.comps.map((c) => bind(c, p)) as Vec3<ReturnType<typeof bind>>;
      const [kx, ky, kz] = job.scale;
      // Eğri dünya (ekran) koordinatında örneklenir ve tüp orada kurulur: eksenler farklı
      // ölçeklense de tüp kesiti ekranda yuvarlak, örnekleme sıklığı ekrana göre olur.
      const world = scaleBounds(job.bounds, job.scale);
      const pieces = sampleCurve((t) => [fx(t) * kx, fy(t) * ky, fz(t) * kz], ...job.t, world);
      const { x, y, z } = world;
      const span = Math.max(x[1] - x[0], y[1] - y[0], z[1] - z[0]);
      return toDataSpace(tubeMesh(pieces, span * TUBE_RADIUS), job.scale);
    }
  }
}

/**
 * Dünya koordinatında kurulmuş ağı veri koordinatına çevirir; sahnedeki nesne grubu
 * yeniden ölçekleyince aynı şekle döner. Normaller ters-devrik dönüşümle: n_veri ∝ n_dünya · k.
 */
function toDataSpace(mesh: MeshData, scale: Scale): MeshData {
  if (scale.every((k) => k === 1)) return mesh;
  const { positions: pos, normals: nrm } = mesh;
  for (let i = 0; i < pos.length; i += 3) {
    pos[i] = pos[i]! / scale[0];
    pos[i + 1] = pos[i + 1]! / scale[1];
    pos[i + 2] = pos[i + 2]! / scale[2];
    const nx = nrm[i]! * scale[0];
    const ny = nrm[i + 1]! * scale[1];
    const nz = nrm[i + 2]! * scale[2];
    const len = Math.hypot(nx, ny, nz) || 1;
    nrm[i] = nx / len;
    nrm[i + 1] = ny / len;
    nrm[i + 2] = nz / len;
  }
  return mesh;
}
