import type { Bounds } from '../core/bounds.ts';
import type { Entry } from '../core/classify.ts';
import { compile, type Params } from '../core/compile.ts';
import { bindDual, toDualSource } from '../core/dual.ts';
import { flux, type FieldEval, type FluxResult } from '../core/flux.ts';
import { pickParams } from '../core/params.ts';
import type { Vec3 } from '../core/probe.ts';
import { entryOf, type ObjectsResolution } from './analyze.ts';
import type { PlotObject } from './objects.ts';

/** Diverjans probu sonucu: akı, Φ/V ve merkezde kesin div F (otomatik türevden). */
export interface FluxView extends FluxResult {
  /** ∂P/∂x, ∂Q/∂y, ∂R/∂z merkezde */
  partials: Vec3;
  divergence: number;
}

interface CompiledField {
  key: string;
  f: FieldEval;
  /** i'inci bileşenin xᵢ'ye göre türevi (merkezde). */
  partials: (p: Vec3) => Vec3;
  /** J[i][j] = ∂Fᵢ/∂xⱼ */
  jacobian: (p: Vec3) => Vec3[];
}

const cache = new WeakMap<Entry, CompiledField>();

/** Vektör alanının ana iş parçacığında değerlendirilen hali (önbellekli). */
export function fieldFunction(entry: Entry, values: Params): CompiledField | null {
  if (entry.kind !== 'field' || entry.deps.some((d) => !(d in values))) return null;
  const params = pickParams(values, entry.deps);
  const key = JSON.stringify(params);
  const hit = cache.get(entry);
  if (hit?.key === key) return hit;
  const xyz = ['x', 'y', 'z'] as const;
  const fs = entry.comps.map((c) => compile(c, xyz));
  const ds = entry.comps.map((c) => bindDual(toDualSource(c, xyz, xyz, 1), params));
  const out = new Float64Array(4);
  const compiled: CompiledField = {
    key,
    f: (x, y, z, o) => {
      o[0] = fs[0]!(x, y, z, params);
      o[1] = fs[1]!(x, y, z, params);
      o[2] = fs[2]!(x, y, z, params);
    },
    partials: (p) =>
      [0, 1, 2].map((i) => {
        ds[i]!(...p, out);
        return out[1 + i]!;
      }) as Vec3,
    jacobian: (p) =>
      [0, 1, 2].map((i) => {
        ds[i]!(...p, out);
        return [out[1]!, out[2]!, out[3]!] as Vec3;
      }),
  };
  cache.set(entry, compiled);
  return compiled;
}

const center = (b: Bounds): Vec3 => [
  (b.x[0] + b.x[1]) / 2,
  (b.y[0] + b.y[1]) / 2,
  (b.z[0] + b.z[1]) / 2,
];

/** Satırın diverjans probu (açıksa ve hesaplanabiliyorsa). */
export function fluxOf(
  obj: PlotObject,
  resolution: ObjectsResolution,
  bounds: Bounds,
): FluxView | null {
  const s = obj.field.flux;
  if (!s.enabled || resolution.issues[obj.id]) return null;
  const field = fieldFunction(entryOf(obj, resolution), resolution.values);
  if (!field) return null;
  const c = s.center ?? center(bounds);
  const result = flux(field.f, s.shape, c, s.size);
  if (!result) return null;
  const partials = field.partials(c);
  return { ...result, partials, divergence: partials[0] + partials[1] + partials[2] };
}
