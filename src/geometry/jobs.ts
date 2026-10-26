import type { Bounds } from '../core/bounds.ts';
import type { Axis, Entry } from '../core/classify.ts';
import { instantiate, toSource, type CompiledSource, type Params } from '../core/compile.ts';
import { EXPLICIT_INPUTS, explicitSurface } from './explicit.ts';
import { implicitSurface } from './implicit.ts';
import type { MeshData } from './mesh.ts';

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
    };

export const EXPLICIT_RESOLUTION = 128;
/** Kenar başına düğüm; 64³ ≈ 262 bin değerlendirme. */
export const IMPLICIT_RESOLUTION = 64;

/** Ana thread'de: girdiden iş tanımı. Henüz çizilmeyen türler için null. */
export function jobFromEntry(entry: Entry, bounds: Bounds, params: Params): MeshJob | null {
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
    default:
      return null;
  }
}

/** Worker'da (ya da testte): işi çalıştırıp ağı üretir. */
export function runJob(job: MeshJob): MeshData {
  const f = instantiate(job.f);
  const p = job.params;
  switch (job.kind) {
    case 'explicit':
      return explicitSurface((a, b) => f(a, b, p), job.axis, job.bounds, job.resolution);
    case 'implicit':
      return implicitSurface((x, y, z) => f(x, y, z, p), job.bounds, job.resolution);
  }
}
