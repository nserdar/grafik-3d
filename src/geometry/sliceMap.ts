import type { Bounds } from '../core/bounds.ts';
import type { Axis } from '../core/classify.ts';
import { planeAxes, planePoint, viridis } from './field.ts';
import { niceStep } from '../core/ticks.ts';
import { zeroSet } from './contour.ts';
import type { Point3 } from './curve.ts';
import type { MeshData } from './mesh.ts';

/**
 * Dilim renk haritası: x/y/z = c düzleminde bir skalerin (div F, |curl F|, |F|) renkli
 * görüntüsü. Düğümler veri koordinatında; renkler düğüm başına (ışıksız çizilir).
 *
 * - İşaretli büyüklük (div F) ıraksak ölçekle, sıfır beyaz ve aralık sıfıra göre simetrik.
 * - İşaretsiz büyüklükler (|curl F|, |F|) viridis ile.
 * Tanımsız düğümler gri. İstenirse yuvarlak düzeylerde kontur çizgileri (koyu ince tüpler).
 */

export type MapScale = 'diverging' | 'sequential';

const NEGATIVE = [0.129, 0.4, 0.675];
const NEUTRAL = [0.93, 0.93, 0.93];
const POSITIVE = [0.698, 0.094, 0.169];
export const UNDEFINED_GRAY = 0.25;
/** Renk ölçeğinin alt ve üst uçta kırptığı oran. */
const CLIP = 0.02;

export const srgbToLinear = (c: number) =>
  c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;

/** t ∈ [−1, 1] → doğrusal RGB, mavi–beyaz–kırmızı. */
export function diverging(t: number): [number, number, number] {
  const s = Math.min(1, Math.abs(t));
  const end = t < 0 ? NEGATIVE : POSITIVE;
  return [0, 1, 2].map((i) => srgbToLinear(NEUTRAL[i]! + s * (end[i]! - NEUTRAL[i]!))) as [
    number,
    number,
    number,
  ];
}

export function sliceMap(
  g: (x: number, y: number, z: number) => number,
  axis: Axis,
  at: number,
  bounds: Bounds,
  scale: MapScale,
  n = 96,
): MeshData & { values: Float64Array } {
  const [a, b] = planeAxes(axis);
  const names = ['x', 'y', 'z'] as const;
  const [u0, u1] = bounds[names[a]];
  const [v0, v1] = bounds[names[b]];
  const count = (n + 1) * (n + 1);
  const positions = new Float32Array(3 * count);
  const values = new Float64Array(count);
  const normal = [0, 0, 0];
  normal[{ x: 0, y: 1, z: 2 }[axis]] = 1;
  for (let j = 0; j <= n; j++) {
    for (let i = 0; i <= n; i++) {
      const k = i + j * (n + 1);
      const p = planePoint(axis, at, [u0 + ((u1 - u0) * i) / n, v0 + ((v1 - v0) * j) / n]);
      positions.set(p, 3 * k);
      const v = g(...p);
      values[k] = v;
    }
  }
  const { colors, range: shown } = mapColors(values, scale);
  const indices = new Uint32Array(6 * n * n);
  let t = 0;
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      const k = i + j * (n + 1);
      indices.set([k, k + 1, k + n + 2, k, k + n + 2, k + n + 1], t);
      t += 6;
    }
  }
  const normals = new Float32Array(3 * count);
  for (let k = 0; k < count; k++) normals.set(normal, 3 * k);
  return {
    positions,
    normals,
    indices,
    colors,
    unlit: true,
    values,
    ...(shown ? { range: shown } : {}),
  };
}

/**
 * Kontur düzeyleri: gösterilen aralıkta (lo, hi) yuvarlak adımın tam katları (yaklaşık 8 düzey;
 * ıraksak ölçekte sıfır da bir düzey). Aralık boşsa düzey yok.
 */
export function contourLevels(range: readonly [number, number]): {
  step: number;
  levels: number[];
} {
  const [lo, hi] = range;
  if (!(hi > lo)) return { step: 0, levels: [] };
  const step = niceStep(hi - lo, 8);
  const levels: number[] = [];
  for (let k = Math.ceil(lo / step); k * step <= hi; k++) {
    const c = k * step;
    // Uçtaki düzey (kırpılmış aralığın sınırı) çizilmez: orada çizgi rastgele parçalanır
    if (c > lo && c < hi) levels.push(Math.abs(c) < 1e-12 * step ? 0 : c);
  }
  return { step, levels };
}

/** Dilim haritasında kontur çizgileri: her düzey için değer − c'nin sıfır kümesi. */
export function mapContours(
  mesh: MeshData,
  values: Float64Array,
  levels: readonly number[],
): Point3[][] {
  const shifted = new Float64Array(values.length);
  return levels.flatMap((c) => {
    for (let k = 0; k < values.length; k++) shifted[k] = values[k]! - c;
    return zeroSet(mesh, shifted);
  });
}

/**
 * Değerlerden düğüm renkleri. Ölçek yüzdeliklerle kırpılır: tekil noktaların (tel, yük,
 * eğriliğin patladığı uç) çevresindeki çok büyük değerler ölçeği ezmesin; dışarıdakiler uç
 * renge oturur. Iraksak ölçekte aralık sıfıra göre simetrik; tanımsız değerler gri.
 */
export function mapColors(
  values: Float64Array,
  scale: MapScale,
): { colors: Float32Array; range: [number, number] | null } {
  const finite = Array.from(values).filter(Number.isFinite);
  finite.sort((a, b) => a - b);
  const quantile = (q: number) =>
    finite[Math.min(finite.length - 1, Math.floor(q * finite.length))]!;
  const range: [number, number] | null = finite.length
    ? [quantile(CLIP), quantile(1 - CLIP)]
    : null;
  const [lo, hi] = range ?? [0, 0];
  const colors = new Float32Array(3 * values.length);
  const gray = srgbToLinear(UNDEFINED_GRAY);
  const absMax = range ? Math.max(Math.abs(lo), Math.abs(hi)) : 0;
  for (let k = 0; k < values.length; k++) {
    const v = values[k]!;
    if (!Number.isFinite(v) || !range) {
      colors.set([gray, gray, gray], 3 * k);
    } else if (scale === 'diverging') {
      colors.set(diverging(absMax > 0 ? v / absMax : 0), 3 * k);
    } else {
      colors.set(viridis(hi > lo ? (v - lo) / (hi - lo) : 0.5), 3 * k);
    }
  }
  return { colors, range: range && scale === 'diverging' ? [-absMax, absMax] : range };
}
