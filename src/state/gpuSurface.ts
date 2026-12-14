import type { Bounds } from '../core/bounds.ts';
import { isSurfaceFunction } from '../core/functions.ts';
import { toGlsl } from '../core/glsl.ts';
import { EXPLICIT_INPUTS } from '../geometry/explicit.ts';
import type { MeshJob } from '../geometry/jobs.ts';
import type { GpuExplicitSpec } from '../scene/gpuExplicit.ts';
import type { GpuImplicitSpec } from '../scene/gpuMarching.ts';
import { entryOf, type ObjectsResolution } from './analyze.ts';
import type { PlotObject } from './objects.ts';

/**
 * Sürüklemede GPU önizlemesine uygun açık yüzeyin tanımı; uygun değilse null. Uygun değil:
 * worker'a özgü eklentiler (eğrilik/jeodezik/akış boyaması, kesitler), GLSL'e çevrilemeyen
 * ifade ya da sayısal olmayan bağımlılık (nokta koordinatı gibi).
 */
export function gpuExplicitSpec(
  obj: PlotObject,
  job: MeshJob,
  resolution: ObjectsResolution,
  bounds: Bounds,
): GpuExplicitSpec | null {
  if (job.kind !== 'explicit' || job.curvature || job.distance || job.flow || job.sections)
    return null;
  const resolved = entryOf(obj, resolution);
  const entry = isSurfaceFunction(resolved)
    ? { kind: 'explicit' as const, axis: 'z' as const, expr: resolved.expr }
    : resolved;
  if (entry.kind !== 'explicit') return null;
  try {
    const g = toGlsl([entry.expr], EXPLICIT_INPUTS[entry.axis]);
    const params: number[] = [];
    for (const name of g.params) {
      const v = resolution.values[name];
      if (typeof v !== 'number') return null;
      params.push(v);
    }
    return { axis: entry.axis, body: g.bodies[0]!, params, bounds };
  } catch {
    return null;
  }
}

/**
 * Sürüklemede WebGPU marching cubes'a uygun örtük yüzeyin tanımı; uygun değilse null
 * (eğrilik/jeodezik boyaması, kesitler, WGSL'e çevrilemeyen ifade, sayısal olmayan bağımlılık).
 */
export function gpuImplicitSpec(
  obj: PlotObject,
  job: MeshJob,
  resolution: ObjectsResolution,
  bounds: Bounds,
): GpuImplicitSpec | null {
  if (job.kind !== 'implicit' || job.curvature || job.distance || job.sections) return null;
  const entry = entryOf(obj, resolution);
  if (entry.kind !== 'implicit') return null;
  try {
    const g = toGlsl([entry.expr], ['x', 'y', 'z'], 'wgsl');
    const params: number[] = [];
    for (const name of g.params) {
      const v = resolution.values[name];
      if (typeof v !== 'number') return null;
      params.push(v);
    }
    return { body: g.bodies[0]!, params, bounds };
  } catch {
    return null;
  }
}
