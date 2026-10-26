import type { Point3 } from './curve.ts';
import type { MeshData } from './mesh.ts';

type Vec = [number, number, number];

const sub = (a: Vec, b: Vec): Vec => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a: Vec, b: Vec) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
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
export function tubeMesh(pieces: Point3[][], radius: number, sides = 10): MeshData {
  const pos: number[] = [];
  const nrm: number[] = [];
  const idx: number[] = [];

  for (const raw of pieces) {
    const pts = dedupe(raw, radius * 1e-3);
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
  }

  return {
    positions: Float32Array.from(pos),
    normals: Float32Array.from(nrm),
    indices: Uint32Array.from(idx),
  };
}

/** Çift yansıma: r vektörünü (x0, t0) çerçevesinden (x1, t1) çerçevesine taşır. */
function transport(x0: Vec, x1: Vec, t0: Vec, t1: Vec, r: Vec): Vec {
  const v1 = sub(x1, x0);
  const c1 = dot(v1, v1);
  if (c1 === 0) return r;
  const rL = sub(r, scale(v1, (2 / c1) * dot(v1, r)));
  const tL = sub(t0, scale(v1, (2 / c1) * dot(v1, t0)));
  const v2 = sub(t1, tL);
  const c2 = dot(v2, v2);
  const out = c2 === 0 ? rL : sub(rL, scale(v2, (2 / c2) * dot(v2, rL)));
  // Kayan nokta birikimine karşı teğete dik ve birim tut.
  return normalize(sub(out, scale(t1, dot(out, t1))));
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

/** Ardışık, birbirine çok yakın noktaları atar (sıfır uzunluklu parçalar teğeti bozar). */
function dedupe(pts: Point3[], eps: number): Vec[] {
  const out: Vec[] = [];
  for (const p of pts) {
    const last = out[out.length - 1];
    if (!last || Math.hypot(p[0] - last[0], p[1] - last[1], p[2] - last[2]) > eps) out.push(p);
  }
  return out;
}
