import type { Entry } from '../core/classify.ts';
import type { Bounds } from '../core/bounds.ts';
import { compile, type Params } from '../core/compile.ts';
import { EXPLICIT_INPUTS, explicitSurface } from './explicit.ts';
import type { MeshData } from './mesh.ts';

export const EXPLICIT_RESOLUTION = 128;

/** Bir girdiden çizilecek ağı üretir. Henüz desteklenmeyen türler için null döner. */
export function buildMesh(entry: Entry, bounds: Bounds, params: Params): MeshData | null {
  switch (entry.kind) {
    case 'explicit': {
      const f = compile(entry.expr, EXPLICIT_INPUTS[entry.axis]);
      return explicitSurface((a, b) => f(a, b, params), entry.axis, bounds, EXPLICIT_RESOLUTION);
    }
    default:
      return null;
  }
}
