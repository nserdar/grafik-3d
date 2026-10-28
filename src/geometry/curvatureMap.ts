import type { Axis, Vec3 } from '../core/classify.ts';
import type { Params } from '../core/compile.ts';
import {
  curvatureValue,
  explicitCurvature,
  implicitCurvature,
  parametricCurvature,
  type CurvatureMode,
} from '../core/curvature.ts';
import { bindDual, dualSize, type DualSource } from '../core/dual.ts';
import { EXPLICIT_INPUTS } from './explicit.ts';
import type { MeshData } from './mesh.ts';
import { mapColors } from './sliceMap.ts';

/**
 * Yüzeyi eğriliğe göre boyama (worker'da, ağ kurulduktan sonra). Türevler dual sayılarla
 * kesin (order 2): açık yüzeyde f'nin, örtükte F'nin (Goldman), parametrikte bileşenlerin
 * birinci ve ikinci türevleri. Renk ıraksak (negatif mavi, sıfır beyaz, pozitif kırmızı).
 */
export type CurvatureSpec =
  | { kind: 'explicit'; mode: CurvatureMode; axis: Axis; d2: DualSource }
  | { kind: 'implicit'; mode: CurvatureMode; d2: DualSource }
  | {
      kind: 'surface';
      mode: CurvatureMode;
      d2: Vec3<DualSource>;
      u: readonly [number, number];
      v: readonly [number, number];
    };

const AXIS_INDEX = { x: 0, y: 1, z: 2 } as const;

/** Düğüm başına eğrilik değeri (tanımsızsa NaN). */
export function curvatureValues(mesh: MeshData, spec: CurvatureSpec, params: Params): Float64Array {
  const pos = mesh.positions;
  const count = pos.length / 3;
  const out = new Float64Array(count).fill(NaN);
  if (spec.kind === 'explicit') {
    const f = bindDual(spec.d2, params);
    const buf = new Float64Array(dualSize(2, 2));
    const [a, b] = EXPLICIT_INPUTS[spec.axis].map((n) => AXIS_INDEX[n as 'x' | 'y' | 'z']);
    for (let k = 0; k < count; k++) {
      f(pos[3 * k + a!]!, pos[3 * k + b!]!, buf);
      out[k] = curvatureValue(
        explicitCurvature(buf[1]!, buf[2]!, buf[3]!, buf[4]!, buf[5]!),
        spec.mode,
      );
    }
  } else if (spec.kind === 'implicit') {
    const f = bindDual(spec.d2, params);
    const buf = new Float64Array(dualSize(3, 2));
    for (let k = 0; k < count; k++) {
      f(pos[3 * k]!, pos[3 * k + 1]!, pos[3 * k + 2]!, buf);
      const c = implicitCurvature(
        [buf[1]!, buf[2]!, buf[3]!],
        [buf[4]!, buf[5]!, buf[6]!, buf[7]!, buf[8]!, buf[9]!],
      );
      out[k] = curvatureValue(c, spec.mode);
    }
  } else {
    // Parametrik: düğümün (u, v) değeri ağdaki ölçekli parametrelerden
    const uv = mesh.params;
    if (!uv) return out;
    const fs = spec.d2.map((d) => bindDual(d, params));
    const bufs = [0, 1, 2].map(() => new Float64Array(dualSize(2, 2)));
    for (let k = 0; k < count; k++) {
      const u = spec.u[0] + uv[2 * k]! * (spec.u[1] - spec.u[0]);
      const v = spec.v[0] + uv[2 * k + 1]! * (spec.v[1] - spec.v[0]);
      fs.forEach((f, i) => f(u, v, bufs[i]!));
      const col = (j: number) => [bufs[0]![j]!, bufs[1]![j]!, bufs[2]![j]!] as const;
      const c = parametricCurvature(col(1), col(2), col(3), col(4), col(5));
      out[k] = curvatureValue(c, spec.mode);
    }
  }
  return out;
}

/** Ağa eğrilik renkleri ve gösterge aralığını ekler. */
export function withCurvatureColors(mesh: MeshData, spec: CurvatureSpec, params: Params): MeshData {
  const { colors, range } = mapColors(curvatureValues(mesh, spec, params), 'diverging');
  return { ...mesh, colors, ...(range ? { curvatureRange: range } : {}) };
}
