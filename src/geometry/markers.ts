import type { Point3 } from './curve.ts';
import type { MeshData } from './mesh.ts';
import { tubeMesh } from './tube.ts';

/**
 * Nokta, ok (vektör) ve doğru parçası ağları. Konumlar ve boyutlar dünya koordinatındadır
 * (eksen ölçeği uygulanmış); çağıran veri koordinatına çevirir (space.ts).
 */

/** Nokta: UV küre. */
export function pointMesh(center: Point3, radius: number, segments = 16, rings = 10): MeshData {
  const pos: number[] = [];
  const nrm: number[] = [];
  const idx: number[] = [];
  for (let j = 0; j <= rings; j++) {
    const phi = (Math.PI * j) / rings;
    for (let i = 0; i <= segments; i++) {
      const theta = (2 * Math.PI * i) / segments;
      const n: Point3 = [
        Math.sin(phi) * Math.cos(theta),
        Math.sin(phi) * Math.sin(theta),
        Math.cos(phi),
      ];
      nrm.push(...n);
      pos.push(center[0] + radius * n[0], center[1] + radius * n[1], center[2] + radius * n[2]);
    }
  }
  const row = segments + 1;
  for (let j = 0; j < rings; j++) {
    for (let i = 0; i < segments; i++) {
      const a = i + j * row;
      const b = a + 1;
      const c = a + row;
      const d = c + 1;
      // Dışa bakan sarım: (∂/∂φ) × (∂/∂θ) dışarı bakar.
      if (j > 0) idx.push(a, c, b);
      if (j < rings - 1) idx.push(b, c, d);
    }
  }
  return {
    positions: Float32Array.from(pos),
    normals: Float32Array.from(nrm),
    indices: Uint32Array.from(idx),
  };
}

/** Bundan kısa ok çizilmez. */
const MIN_ARROW = 1e-9;

export interface ArrowSize {
  shaft: number;
  headLength: number;
  headRadius: number;
}

/**
 * from → to ok: gövde tüp, uçta koni. Ok uç uzunluğundan kısaysa uç orantılı küçülür,
 * gövde kaybolur; sıfır uzunlukta ok çizilmez.
 */
export function arrowMesh(from: Point3, to: Point3, size: ArrowSize, sides = 16): MeshData {
  const d: Point3 = [to[0] - from[0], to[1] - from[1], to[2] - from[2]];
  const length = Math.hypot(...d);
  // Sayısal sıfır da (Jacobian'da 1e-17'lik sütunlar): koni yüksekliği 0 olup NaN üretirdi.
  if (length < MIN_ARROW) return emptyMesh();
  const dir: Point3 = [d[0] / length, d[1] / length, d[2] / length];

  // Uç, okun en fazla yarısı kadar; çok kısa okta uç küçülür.
  const k = Math.min(1, length / (2 * size.headLength));
  const headLength = size.headLength * k;
  const headRadius = size.headRadius * k;
  const base: Point3 = [
    to[0] - dir[0] * headLength,
    to[1] - dir[1] * headLength,
    to[2] - dir[2] * headLength,
  ];

  const parts: MeshData[] = [];
  if (length - headLength > 1e-9) parts.push(tubeMesh([[from, base]], size.shaft * k, 12));
  parts.push(coneMesh(base, to, headRadius, sides));
  return mergeMeshes(parts);
}

/** Doğru parçası: uçları kapalı tüp. */
export function segmentMesh(from: Point3, to: Point3, radius: number): MeshData {
  if (from.every((c, i) => c === to[i])) return emptyMesh();
  return tubeMesh([[from, to]], radius, 12);
}

/** Taban merkezi `base`, tepe `apex`, yarıçap r olan koni (tabanı kapalı). */
function coneMesh(base: Point3, apex: Point3, r: number, sides: number): MeshData {
  const axis: Point3 = [apex[0] - base[0], apex[1] - base[1], apex[2] - base[2]];
  const h = Math.hypot(...axis);
  const t: Point3 = [axis[0] / h, axis[1] / h, axis[2] / h];
  // Eksene dik iki birim vektör
  const ref: Point3 = Math.abs(t[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0];
  const e1 = normalize(cross(t, ref));
  const e2 = cross(t, e1);
  // Yan yüzey normali: radyal yönün eksene doğru eğilmesi (koni açısı).
  const slope = r / h;

  const pos: number[] = [];
  const nrm: number[] = [];
  const idx: number[] = [];
  for (let i = 0; i < sides; i++) {
    const a0 = (2 * Math.PI * i) / sides;
    const a1 = (2 * Math.PI * (i + 1)) / sides;
    const am = (a0 + a1) / 2;
    const radial = (a: number): Point3 => [
      Math.cos(a) * e1[0] + Math.sin(a) * e2[0],
      Math.cos(a) * e1[1] + Math.sin(a) * e2[1],
      Math.cos(a) * e1[2] + Math.sin(a) * e2[2],
    ];
    const side = (a: number) => normalize(add(radial(a), scale(t, slope)));
    const p0 = add(base, scale(radial(a0), r));
    const p1 = add(base, scale(radial(a1), r));
    // Yan üçgen (tepe noktası her üçgende ayrı: normali yüzün ortasından).
    const s = pos.length / 3;
    pos.push(...p0, ...p1, ...apex);
    nrm.push(...side(a0), ...side(a1), ...side(am));
    idx.push(s, s + 1, s + 2);
    // Taban üçgeni
    const b = pos.length / 3;
    const down = scale(t, -1);
    pos.push(...base, ...p1, ...p0);
    nrm.push(...down, ...down, ...down);
    idx.push(b, b + 1, b + 2);
  }
  return {
    positions: Float32Array.from(pos),
    normals: Float32Array.from(nrm),
    indices: Uint32Array.from(idx),
  };
}

export function mergeMeshes(parts: MeshData[]): MeshData {
  const total = (key: 'positions' | 'normals' | 'indices') =>
    parts.reduce((n, m) => n + m[key].length, 0);
  const positions = new Float32Array(total('positions'));
  const normals = new Float32Array(total('normals'));
  const indices = new Uint32Array(total('indices'));
  let p = 0;
  let q = 0;
  for (const m of parts) {
    positions.set(m.positions, p);
    normals.set(m.normals, p);
    const offset = p / 3;
    for (let i = 0; i < m.indices.length; i++) indices[q + i] = m.indices[i]! + offset;
    p += m.positions.length;
    q += m.indices.length;
  }
  return { positions, normals, indices };
}

export function emptyMesh(): MeshData {
  return { positions: new Float32Array(), normals: new Float32Array(), indices: new Uint32Array() };
}

const add = (a: Point3, b: Point3): Point3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const scale = (a: Point3, s: number): Point3 => [a[0] * s, a[1] * s, a[2] * s];
const cross = (a: Point3, b: Point3): Point3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const normalize = (a: Point3): Point3 => scale(a, 1 / Math.hypot(...a));
