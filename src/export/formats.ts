import { extent, thicken, weld, type Triangles } from './meshOps.ts';

/** Dışa aktarılacak bir parça (satır ya da satırın ek ağı); konumlar dünya koordinatında, z yukarı. */
export interface ExportPart {
  name: string;
  tris: Triangles;
  /** Doğrusal RGB (köşe rengi yoksa). */
  color: [number, number, number];
  opacity: number;
}

export interface StlOptions {
  /** Modelin en uzun kenarı (mm). */
  sizeMm: number;
  /** Açık yüzeylerin kalınlığı (mm); 0 kalınlaştırmaz. */
  thicknessMm: number;
}

export const DEFAULT_STL: StlOptions = { sizeMm: 100, thicknessMm: 1.5 };

/** Tüm parçaların ortak kutusu. */
function partsExtent(parts: readonly ExportPart[]) {
  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];
  for (const p of parts) {
    const e = extent(p.tris.positions);
    for (let i = 0; i < 3; i++) {
      min[i] = Math.min(min[i]!, e.min[i]!);
      max[i] = Math.max(max[i]!, e.max[i]!);
    }
  }
  const span = Math.max(...[0, 1, 2].map((i) => max[i]! - min[i]!));
  return { min, max, span };
}

/**
 * İkili STL (3B baskı). Dilimleyiciler z yukarı ve milimetre bekler: model en uzun kenarı
 * `sizeMm` olacak biçimde ölçeklenir, en alt köşesi orijine taşınır. Açık yüzeyler kalınlaşır.
 */
export function writeStl(parts: readonly ExportPart[], opts: StlOptions): ArrayBuffer {
  const { min, span } = partsExtent(parts);
  const k = span > 0 ? opts.sizeMm / span : 1;
  const tolerance = opts.sizeMm * 1e-6;
  const meshes = parts.map((part) => {
    const p = part.tris.positions.map((v, i) => (v - min[i % 3]!) * k);
    return opts.thicknessMm > 0 ? thicken(p, opts.thicknessMm, tolerance) : p;
  });
  const count = meshes.reduce((n, m) => n + m.length / 9, 0);
  const buffer = new ArrayBuffer(84 + 50 * count);
  const view = new DataView(buffer);
  const header = new TextEncoder().encode('Grafik 3D STL (mm)');
  new Uint8Array(buffer, 0, 80).set(header);
  view.setUint32(80, count, true);
  let o = 84;
  for (const p of meshes) {
    for (let t = 0; t < p.length; t += 9) {
      const e1 = [0, 1, 2].map((i) => p[t + 3 + i]! - p[t + i]!);
      const e2 = [0, 1, 2].map((i) => p[t + 6 + i]! - p[t + i]!);
      const n = [
        e1[1]! * e2[2]! - e1[2]! * e2[1]!,
        e1[2]! * e2[0]! - e1[0]! * e2[2]!,
        e1[0]! * e2[1]! - e1[1]! * e2[0]!,
      ];
      const len = Math.hypot(...n) || 1;
      for (const v of n) {
        view.setFloat32(o, v / len, true);
        o += 4;
      }
      for (let i = 0; i < 9; i++) {
        view.setFloat32(o, p[t + i]!, true);
        o += 4;
      }
      view.setUint16(o, 0, true);
      o += 2;
    }
  }
  return buffer;
}

/** z yukarı → y yukarı (OBJ ve glTF görüntüleyicilerinin beklediği): (x, y, z) → (x, z, −y). */
export function toYUp(p: Float32Array): Float32Array {
  const out = new Float32Array(p.length);
  for (let i = 0; i < p.length; i += 3) {
    out[i] = p[i]!;
    out[i + 1] = p[i + 2]!;
    out[i + 2] = -p[i + 1]!;
  }
  return out;
}

const linearToSrgb = (c: number) =>
  c <= 0.0031308 ? 12.92 * c : 1.055 * Math.max(0, c) ** (1 / 2.4) - 0.055;

/**
 * Wavefront OBJ: parça başına `o`, köşe rengiyle (`v x y z r g b`, yaygın uzantı, sRGB);
 * aynı konumdaki köşeler birleştirilir. Görüntü birimleri, y yukarı.
 */
export function writeObj(parts: readonly ExportPart[]): string {
  const lines = ['# Grafik 3D', ''];
  let base = 1;
  const f = (v: number) => String(Math.round(v * 1e5) / 1e5);
  for (const part of parts) {
    const { span } = partsExtent([part]);
    const { vertices, indices } = weld(toYUp(part.tris.positions), Math.max(span, 1) * 1e-6);
    const colors = new Float32Array(vertices.length);
    for (let i = 0; i < indices.length; i++) {
      for (let c = 0; c < 3; c++) {
        colors[3 * indices[i]! + c] = part.tris.colors
          ? part.tris.colors[3 * i + c]!
          : part.color[c]!;
      }
    }
    lines.push(`o ${part.name.replace(/\s+/g, '_')}`);
    for (let k = 0; k < vertices.length; k += 3) {
      const rgb = [0, 1, 2].map((c) => f(linearToSrgb(colors[k + c]!)));
      lines.push(
        `v ${f(vertices[k]!)} ${f(vertices[k + 1]!)} ${f(vertices[k + 2]!)} ${rgb.join(' ')}`,
      );
    }
    for (let t = 0; t < indices.length; t += 3) {
      const [a, b, c] = [indices[t]!, indices[t + 1]!, indices[t + 2]!];
      if (a === b || b === c || a === c) continue;
      lines.push(`f ${a + base} ${b + base} ${c + base}`);
    }
    base += vertices.length / 3;
    lines.push('');
  }
  return lines.join('\n');
}
