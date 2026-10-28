import { Color } from 'three';
import type { Bounds } from '../core/bounds.ts';
import { segmentMesh } from '../geometry/markers.ts';
import { LIGHT_THEME } from '../scene/theme.ts';
import type { ExportPart } from './formats.ts';
import { extent } from './meshOps.ts';

/**
 * "AR'da görüntüle" için model: gerçek boyutta (metre), nesnelerin en alt noktası zemine
 * oturur ve xy'de ortalanır (AR'da masaya konunca havada durmaz). İsteğe bağlı eksenler
 * ince silindirler olarak eklenir (AR'da çizgi kalınlığı yoktur).
 */
export interface ArOptions {
  /** Modelin en uzun kenarı (metre): masa üstü 0,3; oda 1. */
  sizeM: number;
  axes: boolean;
}

export const AR_SIZES = [0.3, 1] as const;
export const DEFAULT_AR: ArOptions = { sizeM: 0.3, axes: true };

/** Eksen silindirinin yarıçapı, kutu boyuna oranla. */
const AXIS_RADIUS = 0.004;

/** Kutunun içinde, orijinden geçen (orijin dışarıdaysa kutunun ortasından) üç eksen. */
export function axisParts(box: Bounds): ExportPart[] {
  const span = Math.max(box.x[1] - box.x[0], box.y[1] - box.y[0], box.z[1] - box.z[0]);
  const at = (r: readonly [number, number]) => (r[0] <= 0 && 0 <= r[1] ? 0 : (r[0] + r[1]) / 2);
  const o = [at(box.x), at(box.y), at(box.z)] as const;
  const axes = ['x', 'y', 'z'] as const;
  return axes.map((a, i) => {
    const from: [number, number, number] = [o[0], o[1], o[2]];
    const to: [number, number, number] = [o[0], o[1], o[2]];
    from[i] = box[a][0];
    to[i] = box[a][1];
    const mesh = segmentMesh(from, to, span * AXIS_RADIUS);
    const positions = new Float32Array(mesh.indices.length * 3);
    mesh.indices.forEach((k, j) => positions.set(mesh.positions.subarray(3 * k, 3 * k + 3), 3 * j));
    const c = new Color(LIGHT_THEME.axis[a]);
    return {
      name: `${a}-axis`,
      tris: { positions, colors: null },
      color: [c.r, c.g, c.b],
      opacity: 1,
    };
  });
}

/** Parçaları metreye ölçekler ve zemine oturtur; eksenler istenirse eklenir. */
export function arParts(parts: readonly ExportPart[], box: Bounds, opts: ArOptions): ExportPart[] {
  const all = [...parts, ...(opts.axes ? axisParts(box) : [])];
  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];
  for (const p of all) {
    const e = extent(p.tris.positions);
    for (let i = 0; i < 3; i++) {
      min[i] = Math.min(min[i]!, e.min[i]!);
      max[i] = Math.max(max[i]!, e.max[i]!);
    }
  }
  const span = Math.max(...[0, 1, 2].map((i) => max[i]! - min[i]!));
  const k = span > 0 ? opts.sizeM / span : 1;
  const center = [(min[0]! + max[0]!) / 2, (min[1]! + max[1]!) / 2, min[2]!];
  return all.map((p) => ({
    ...p,
    tris: {
      ...p.tris,
      positions: p.tris.positions.map((v, i) => (v - center[i % 3]!) * k),
    },
  }));
}
