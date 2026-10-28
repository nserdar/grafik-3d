import type { Point3 } from './curve.ts';
import { arrowMesh, mergeMeshes, pointMesh, segmentMesh } from './markers.ts';
import type { MeshData } from './mesh.ts';

/**
 * Koordinat çerçevesi ağları (dünya koordinatında, eksen ölçeği `k` uygulanmış): R'nin sütunları
 * p'den başlayan oklar (x kırmızı, y yeşil, z mavi), başlangıçta gri nokta. Sütun boyları
 * olduğu gibi: dik olmayan (doğrusal karıştırılmış) R kısa eksenle görünür.
 */

/** Çerçeve eksenleri (doğrusal RGB): x kırmızı, y yeşil, z mavi; başlangıç gri. */
export const FRAME_COLORS: readonly (readonly [number, number, number])[] = [
  [0.75, 0.03, 0.03],
  [0.03, 0.34, 0.06],
  [0.012, 0.21, 0.67],
  [0.3, 0.3, 0.3],
];

/** Robot bağları (doğrusal RGB, açık gri). */
export const LINK_COLOR = [0.45, 0.45, 0.45] as const;

/** Kalınlıklar, kutunun en uzun kenarına (dünya) oranla. */
export const FRAME_SIZES = { shaft: 0.006, headLength: 0.045, headRadius: 0.016, point: 0.012 };

export function paint(mesh: MeshData, rgb: readonly [number, number, number]): MeshData {
  const n = mesh.positions.length / 3;
  const colors = new Float32Array(3 * n);
  for (let i = 0; i < n; i++) colors.set(rgb, 3 * i);
  return { ...mesh, colors };
}

/** Ağları renkleriyle birleştirir. */
export function mergePainted(parts: MeshData[]): MeshData {
  const mesh = mergeMeshes(parts);
  mesh.colors = Float32Array.from(parts.flatMap((q) => [...q.colors!]));
  return mesh;
}

export type Scale3 = readonly [number, number, number];

export const originOf = (m: readonly number[], k: Scale3): Point3 => [
  m[3]! * k[0],
  m[7]! * k[1],
  m[11]! * k[2],
];

/** Tek çerçevenin üçlüsü; `axis` ok boyu (veri birimi), `span` kutunun en uzun kenarı (dünya), `thin` kalınlık katı. */
export function triadParts(
  m: readonly number[],
  axis: number,
  span: number,
  k: Scale3,
  thin = 1,
): MeshData[] {
  const size = {
    shaft: span * FRAME_SIZES.shaft * thin,
    headLength: span * FRAME_SIZES.headLength * thin,
    headRadius: span * FRAME_SIZES.headRadius * thin,
  };
  const p = originOf(m, k);
  const parts = [0, 1, 2].map((c) => {
    const tip: Point3 = [
      (m[3]! + axis * m[c]!) * k[0],
      (m[7]! + axis * m[4 + c]!) * k[1],
      (m[11]! + axis * m[8 + c]!) * k[2],
    ];
    return paint(arrowMesh(p, tip, size), FRAME_COLORS[c]!);
  });
  parts.push(paint(pointMesh(p, span * FRAME_SIZES.point * thin), FRAME_COLORS[3]!));
  return parts;
}

/** Ardışık çerçeve başlangıçlarını birleştiren bağ (robot kolu). */
export function linkPart(a: readonly number[], b: readonly number[], span: number, k: Scale3) {
  return paint(
    segmentMesh(originOf(a, k), originOf(b, k), span * FRAME_SIZES.shaft * 2),
    LINK_COLOR,
  );
}
