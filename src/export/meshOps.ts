import type { Bounds } from '../core/bounds.ts';

/**
 * Dışa aktarım için üçgen işlemleri. Üçgenler indekssiz tutulur: 9 sayı (3 köşe) bir üçgen.
 * Renkler (varsa) köşe başına doğrusal RGB, konumlarla aynı düzende.
 */
export interface Triangles {
  positions: Float32Array;
  colors: Float32Array | null;
}

type V3 = [number, number, number];

/**
 * Üçgenleri kutuya kırpar (Sutherland–Hodgman, 6 düzlem). Ekranda kutunun dışı gölgelendiricide
 * kesilir; dosyada ise geometrinin kendisi kutuda bitmeli (3B baskıda taşan parça olmasın).
 * Kırpılan çokgen yelpaze biçiminde yeniden üçgenlenir; renkler doğrusal ara değerlenir.
 */
export function clipToBox(tris: Triangles, box: Bounds): Triangles {
  const { positions: p, colors: c } = tris;
  const outP: number[] = [];
  const outC: number[] = [];
  const planes: [axis: 0 | 1 | 2, value: number, sign: 1 | -1][] = [
    [0, box.x[0], 1],
    [0, box.x[1], -1],
    [1, box.y[0], 1],
    [1, box.y[1], -1],
    [2, box.z[0], 1],
    [2, box.z[1], -1],
  ];
  // Köşe: konum + renk (renk yoksa boş)
  type Vertex = { p: V3; c: V3 | null };
  const lerp = (a: Vertex, b: Vertex, t: number): Vertex => ({
    p: [0, 1, 2].map((i) => a.p[i]! + t * (b.p[i]! - a.p[i]!)) as V3,
    c: a.c && b.c ? ([0, 1, 2].map((i) => a.c![i]! + t * (b.c![i]! - a.c![i]!)) as V3) : null,
  });

  for (let t = 0; t < p.length; t += 9) {
    let poly: Vertex[] = [0, 1, 2].map((k) => ({
      p: [p[t + 3 * k]!, p[t + 3 * k + 1]!, p[t + 3 * k + 2]!],
      c: c ? [c[t + 3 * k]!, c[t + 3 * k + 1]!, c[t + 3 * k + 2]!] : null,
    }));
    if (poly.some((v) => !v.p.every(Number.isFinite))) continue;
    for (const [axis, value, sign] of planes) {
      // İçeride: sign · (x − değer) ≥ 0
      const d = (v: Vertex) => sign * (v.p[axis] - value);
      const next: Vertex[] = [];
      for (let i = 0; i < poly.length; i++) {
        const a = poly[i]!;
        const b = poly[(i + 1) % poly.length]!;
        const da = d(a);
        const db = d(b);
        if (da >= 0) next.push(a);
        if (da >= 0 !== db >= 0) next.push(lerp(a, b, da / (da - db)));
      }
      poly = next;
      if (poly.length < 3) break;
    }
    for (let i = 1; i + 1 < poly.length; i++) {
      for (const v of [poly[0]!, poly[i]!, poly[i + 1]!]) {
        outP.push(...v.p);
        if (v.c) outC.push(...v.c);
      }
    }
  }
  return { positions: Float32Array.from(outP), colors: c ? Float32Array.from(outC) : null };
}

/**
 * Aynı konumdaki köşeleri birleştirir (konum, `tolerance` ızgarasına yuvarlanarak). Ayrık
 * köşeli ağlarda (marching cubes, kırpma sonrası) komşuluk ve kenar bilgisi için gerekir.
 */
export function weld(
  positions: Float32Array,
  tolerance: number,
): { vertices: Float64Array; indices: Uint32Array } {
  const map = new Map<string, number>();
  const verts: number[] = [];
  const indices = new Uint32Array(positions.length / 3);
  for (let i = 0; i < indices.length; i++) {
    const x = positions[3 * i]!;
    const y = positions[3 * i + 1]!;
    const z = positions[3 * i + 2]!;
    const key = `${Math.round(x / tolerance)},${Math.round(y / tolerance)},${Math.round(z / tolerance)}`;
    let id = map.get(key);
    if (id === undefined) {
      id = verts.length / 3;
      verts.push(x, y, z);
      map.set(key, id);
    }
    indices[i] = id;
  }
  return { vertices: Float64Array.from(verts), indices };
}

/** Konumların kapsadığı kutu. */
export function extent(positions: Float32Array): { min: V3; max: V3 } {
  const min: V3 = [Infinity, Infinity, Infinity];
  const max: V3 = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < positions.length; i++) {
    const a = i % 3;
    min[a] = Math.min(min[a]!, positions[i]!);
    max[a] = Math.max(max[a]!, positions[i]!);
  }
  return { min, max };
}

/** Kaynaklanmış ağda yalnızca bir üçgene ait kenarlar (üçgendeki yönleriyle). */
export function boundaryEdges(indices: Uint32Array): [number, number][] {
  const count = new Map<string, { n: number; a: number; b: number }>();
  for (let t = 0; t < indices.length; t += 3) {
    for (let k = 0; k < 3; k++) {
      const a = indices[t + k]!;
      const b = indices[t + ((k + 1) % 3)]!;
      if (a === b) continue;
      const key = a < b ? `${a},${b}` : `${b},${a}`;
      const e = count.get(key);
      if (e) e.n++;
      else count.set(key, { n: 1, a, b });
    }
  }
  return [...count.values()].filter((e) => e.n === 1).map((e) => [e.a, e.b]);
}

/**
 * Açık yüzeyi 3B baskı için kalınlaştırır: köşeler alan ağırlıklı normal boyunca ±h/2
 * kaydırılır, iki yüz ve sınır kenarlarında yan duvarlar kapalı (su geçirmez) bir kabuk yapar.
 * Sınırı olmayan (zaten kapalı) yüzey olduğu gibi döner.
 */
export function thicken(positions: Float32Array, h: number, tolerance: number): Float32Array {
  const { vertices: v, indices } = weld(positions, tolerance);
  // Bozuk (iki köşesi aynı) üçgenler atılır
  const tris: number[] = [];
  for (let t = 0; t < indices.length; t += 3) {
    const [a, b, c] = [indices[t]!, indices[t + 1]!, indices[t + 2]!];
    if (a !== b && b !== c && a !== c) tris.push(a, b, c);
  }
  const idx = Uint32Array.from(tris);
  const edges = boundaryEdges(idx);
  if (edges.length === 0) return positions;

  const n = new Float64Array(v.length);
  for (let t = 0; t < idx.length; t += 3) {
    const [a, b, c] = [idx[t]!, idx[t + 1]!, idx[t + 2]!];
    const e1 = [0, 1, 2].map((i) => v[3 * b + i]! - v[3 * a + i]!);
    const e2 = [0, 1, 2].map((i) => v[3 * c + i]! - v[3 * a + i]!);
    // Çapraz çarpımın büyüklüğü alanla orantılı: büyük üçgen daha çok ağırlık taşır.
    const cr = [
      e1[1]! * e2[2]! - e1[2]! * e2[1]!,
      e1[2]! * e2[0]! - e1[0]! * e2[2]!,
      e1[0]! * e2[1]! - e1[1]! * e2[0]!,
    ];
    for (const k of [a, b, c]) for (let i = 0; i < 3; i++) n[3 * k + i] = n[3 * k + i]! + cr[i]!;
  }
  const count = v.length / 3;
  const top = new Float64Array(v.length);
  const bottom = new Float64Array(v.length);
  for (let k = 0; k < count; k++) {
    const len = Math.hypot(n[3 * k]!, n[3 * k + 1]!, n[3 * k + 2]!) || 1;
    for (let i = 0; i < 3; i++) {
      const off = (n[3 * k + i]! / len) * (h / 2);
      top[3 * k + i] = v[3 * k + i]! + off;
      bottom[3 * k + i] = v[3 * k + i]! - off;
    }
  }

  const out: number[] = [];
  const put = (src: Float64Array, k: number) =>
    out.push(src[3 * k]!, src[3 * k + 1]!, src[3 * k + 2]!);
  for (let t = 0; t < idx.length; t += 3) {
    const [a, b, c] = [idx[t]!, idx[t + 1]!, idx[t + 2]!];
    put(top, a);
    put(top, b);
    put(top, c);
    // Alt yüz ters yönde: normali dışarı (aşağı) baksın
    put(bottom, a);
    put(bottom, c);
    put(bottom, b);
  }
  // Duvar: a → b kenarı üçgendeki yönüyle; dörtgen (üst a, alt a, alt b, üst b) dışa bakar.
  for (const [a, b] of edges) {
    put(top, a);
    put(bottom, a);
    put(bottom, b);
    put(top, a);
    put(bottom, b);
    put(top, b);
  }
  return Float32Array.from(out);
}
