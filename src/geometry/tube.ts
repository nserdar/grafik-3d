import { transport } from '../core/rmf.ts';
import type { Point3 } from './curve.ts';
import type { MeshData } from './mesh.ts';

type Vec = [number, number, number];

const sub = (a: Vec, b: Vec): Vec => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const scale = (a: Vec, s: number): Vec => [a[0] * s, a[1] * s, a[2] * s];
const cross = (a: Vec, b: Vec): Vec => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const normalize = (a: Vec): Vec => scale(a, 1 / Math.hypot(...a));

/**
 * Kopuk parçalardan oluşan eğriyi `radius` yarıçaplı, `sides` kenarlı tüpe çevirir.
 *
 * Kesit çerçevesi eğri boyunca "dönmeyi en aza indiren" çerçeveyle taşınır
 * (çift yansıma yöntemi, Wang ve ark. 2008). Frenet çerçevesinin aksine eğriliğin
 * sıfır olduğu yerlerde (düz kısımlar, büküm noktaları) bozulmaz ve tüpü burmaz.
 * Uçlar düz kapakla kapatılır.
 */
export function tubeMesh(
  pieces: Point3[][],
  radius: number,
  sides = 10,
  values?: number[][],
): MeshData & { scalars?: Float32Array } {
  const pos: number[] = [];
  const nrm: number[] = [];
  const idx: number[] = [];
  // İsteğe bağlı: nokta başına değer (ör. hız) düğümlere aktarılır; renk için.
  const sca: number[] = [];

  for (const [pieceIndex, raw] of pieces.entries()) {
    const kept = dedupe(raw, radius * 1e-3);
    const pts = kept.map((i) => raw[i]!) as Vec[];
    const val = values ? kept.map((i) => values[pieceIndex]![i]!) : null;
    if (pts.length < 2) continue;
    const tangents = pts.map((_, i) =>
      normalize(sub(pts[Math.min(i + 1, pts.length - 1)]!, pts[Math.max(i - 1, 0)]!)),
    );

    // İlk dik vektör: teğete en dik eksenle çarpım.
    const t0 = tangents[0]!;
    const axis: Vec =
      Math.abs(t0[0]) < 0.9 ? [1, 0, 0] : Math.abs(t0[1]) < 0.9 ? [0, 1, 0] : [0, 0, 1];
    let r = normalize(cross(t0, axis));

    const ringStart = pos.length / 3;
    for (let i = 0; i < pts.length; i++) {
      if (i > 0) r = transport(pts[i - 1]!, pts[i]!, tangents[i - 1]!, tangents[i]!, r);
      const t = tangents[i]!;
      const s = cross(t, r);
      for (let k = 0; k < sides; k++) {
        const a = (2 * Math.PI * k) / sides;
        const n: Vec = [
          Math.cos(a) * r[0] + Math.sin(a) * s[0],
          Math.cos(a) * r[1] + Math.sin(a) * s[1],
          Math.cos(a) * r[2] + Math.sin(a) * s[2],
        ];
        const p = pts[i]!;
        pos.push(p[0] + radius * n[0], p[1] + radius * n[1], p[2] + radius * n[2]);
        nrm.push(...n);
        if (val) sca.push(val[i]!);
      }
    }
    for (let i = 0; i < pts.length - 1; i++) {
      for (let k = 0; k < sides; k++) {
        const a = ringStart + i * sides + k;
        const b = ringStart + i * sides + ((k + 1) % sides);
        const c = a + sides;
        const d = b + sides;
        // Normaller dışa bakacak sarım: (r, s, t) sağ el sistemi.
        idx.push(a, b, d, a, d, c);
      }
    }

    cap(pos, nrm, idx, pts[0]!, scale(tangents[0]!, -1), ringStart, sides, true);
    if (val) for (let k = 0; k <= sides; k++) sca.push(val[0]!);
    cap(
      pos,
      nrm,
      idx,
      pts[pts.length - 1]!,
      tangents[pts.length - 1]!,
      ringStart + (pts.length - 1) * sides,
      sides,
      false,
    );
    if (val) for (let k = 0; k <= sides; k++) sca.push(val[val.length - 1]!);
  }

  const mesh: MeshData & { scalars?: Float32Array } = {
    positions: Float32Array.from(pos),
    normals: Float32Array.from(nrm),
    indices: Uint32Array.from(idx),
  };
  if (values) mesh.scalars = Float32Array.from(sca);
  return mesh;
}

/** Uç kapağı: merkez noktası + halka, normal `outward` yönünde. */
function cap(
  pos: number[],
  nrm: number[],
  idx: number[],
  center: Point3,
  outward: Vec,
  ring: number,
  sides: number,
  start: boolean,
) {
  const base = pos.length / 3;
  pos.push(...center);
  nrm.push(...outward);
  for (let k = 0; k < sides; k++) {
    pos.push(pos[3 * (ring + k)]!, pos[3 * (ring + k) + 1]!, pos[3 * (ring + k) + 2]!);
    nrm.push(...outward);
  }
  for (let k = 0; k < sides; k++) {
    const a = base + 1 + k;
    const b = base + 1 + ((k + 1) % sides);
    // Başlangıç kapağı -t yönüne baktığından sarım ters.
    if (start) idx.push(base, b, a);
    else idx.push(base, a, b);
  }
}

/**
 * Ardışık, birbirine çok yakın noktaları atar (sıfır uzunluklu parçalar teğeti bozar).
 * Kalan noktaların sırasını (indislerini) döndürür.
 */
function dedupe(pts: Point3[], eps: number): number[] {
  const out: number[] = [];
  for (const [i, p] of pts.entries()) {
    const last = out.length ? pts[out[out.length - 1]!]! : null;
    if (!last || Math.hypot(p[0] - last[0], p[1] - last[1], p[2] - last[2]) > eps) out.push(i);
  }
  return out;
}
