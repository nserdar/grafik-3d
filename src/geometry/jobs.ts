import type { Bounds } from '../core/bounds.ts';
import type { Axis, Entry, Vec3 } from '../core/classify.ts';
import { instantiate, toSource, type CompiledSource, type Params } from '../core/compile.ts';
import { sampleCurve } from './curve.ts';
import { EXPLICIT_INPUTS, explicitSurface } from './explicit.ts';
import { implicitSurface } from './implicit.ts';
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
      kind: 'curve';
      comps: Vec3<CompiledSource>;
      t: readonly [number, number];
      bounds: Bounds;
      params: Params;
    };

export const EXPLICIT_RESOLUTION = 128;
/** Kenar başına düğüm; 64³ ≈ 262 bin değerlendirme. */
export const IMPLICIT_RESOLUTION = 64;
/** Kaydırıcı sürüklenirken kullanılan kaba çözünürlükler (bırakınca tam çözünürlük gelir). */
export const DRAFT_EXPLICIT_RESOLUTION = 48;
export const DRAFT_IMPLICIT_RESOLUTION = 32;
/** Eğrilerin varsayılan parametre aralığı. */
export const DEFAULT_T_RANGE = [0, 2 * Math.PI] as const;
/** Tüp yarıçapı, görüntü kutusunun en uzun kenarına oranla. */
const TUBE_RADIUS = 0.006;

/** Ana thread'de: girdiden iş tanımı. Henüz çizilmeyen türler için null. */
export function jobFromEntry(
  entry: Entry,
  bounds: Bounds,
  params: Params,
  t: readonly [number, number] = DEFAULT_T_RANGE,
): MeshJob | null {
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
    case 'curve':
      return {
        kind: 'curve',
        comps: entry.comps.map((c) => toSource(c, ['t'])) as Vec3<CompiledSource>,
        t,
        bounds,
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
    case 'curve':
      return job;
  }
}

/** Worker'da (ya da testte): işi çalıştırıp ağı üretir. */
export function runJob(job: MeshJob): MeshData {
  const p = job.params;
  switch (job.kind) {
    case 'explicit': {
      const f = instantiate(job.f);
      return explicitSurface((a, b) => f(a, b, p), job.axis, job.bounds, job.resolution);
    }
    case 'implicit': {
      const f = instantiate(job.f);
      return implicitSurface((x, y, z) => f(x, y, z, p), job.bounds, job.resolution);
    }
    case 'curve': {
      const [fx, fy, fz] = job.comps.map(instantiate) as Vec3<ReturnType<typeof instantiate>>;
      const pieces = sampleCurve((t) => [fx(t, p), fy(t, p), fz(t, p)], ...job.t, job.bounds);
      const { x, y, z } = job.bounds;
      const span = Math.max(x[1] - x[0], y[1] - y[0], z[1] - z[0]);
      return tubeMesh(pieces, span * TUBE_RADIUS);
    }
  }
}
