/**
 * Çizgi integral evrişimi (LIC, Cabral & Leedom 1993) dilim düzleminde: alanın düzleme
 * izdüşümü n × n ızgarada bir kez örneklenir; her piksel için birim yön alanı boyunca ileri ve
 * geri RK2 ile izlenir, yol üzerindeki beyaz gürültü (çift doğrusal) kutu çekirdeğiyle
 * ortalanır. Sonuç akış yönünde uzayan çizgili bir dokudur; parlaklık LIC, renk |F| (viridis;
 * isteğe bağlı log ölçek: tekillikli alanlarda doğrusal ölçek neredeyse her yeri koyu bırakır).
 * Gürültü sabit tohumlu (aynı alan aynı doku). Düzleme dik alan (izdüşüm ≈ 0) olan yerlerde
 * doku gürültü olarak kalır.
 */
import type { Axis } from '../core/classify.ts';
import type { Bounds } from '../core/bounds.ts';
import { planeAxes, planePoint, viridis } from './field.ts';
import type { MeshData } from './mesh.ts';
import { srgbToLinear, UNDEFINED_GRAY } from './sliceMap.ts';

/** Çekirdeğin yarı uzunluğu (piksel) ve adım (piksel). */
const HALF_LENGTH = 14;
const STEP = 0.5;

/** Sabit tohumlu gürültü (mulberry32). */
function noise(n: number, seed = 0x9e3779b9): Float32Array {
  let a = seed;
  const out = new Float32Array(n * n);
  for (let i = 0; i < out.length; i++) {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    out[i] = ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  return out;
}

/**
 * Izgara alanından LIC yoğunluğu: vu, vv piksel başına düzlem bileşenleri (n × n, satır j).
 * Dönen değerler kabaca [0, 1] (kontrast germe sonrası); tanımsız piksel NaN.
 */
export function licIntensity(
  vu: Float64Array,
  vv: Float64Array,
  n: number,
  halfLength = HALF_LENGTH,
): Float64Array {
  const tex = noise(n);
  const at = (arr: ArrayLike<number>, x: number, y: number) => {
    const i = Math.min(n - 2, Math.max(0, Math.floor(x)));
    const j = Math.min(n - 2, Math.max(0, Math.floor(y)));
    const fx = Math.min(1, Math.max(0, x - i));
    const fy = Math.min(1, Math.max(0, y - j));
    const k = i + j * n;
    return (
      (arr[k]! * (1 - fx) + arr[k + 1]! * fx) * (1 - fy) +
      (arr[k + n]! * (1 - fx) + arr[k + n + 1]! * fx) * fy
    );
  };
  // Birim yön (sıfır/NaN: 0)
  const du = new Float64Array(n * n);
  const dv = new Float64Array(n * n);
  for (let k = 0; k < n * n; k++) {
    const l = Math.hypot(vu[k]!, vv[k]!);
    if (l > 1e-12 && Number.isFinite(l)) {
      du[k] = vu[k]! / l;
      dv[k] = vv[k]! / l;
    }
  }
  const dir = (x: number, y: number): [number, number] => {
    const a = at(du, x, y);
    const b = at(dv, x, y);
    const l = Math.hypot(a, b);
    return l > 1e-9 ? [a / l, b / l] : [0, 0];
  };
  const steps = Math.round(halfLength / STEP);
  const out = new Float64Array(n * n);
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const k = i + j * n;
      if (!Number.isFinite(vu[k]!) || !Number.isFinite(vv[k]!)) {
        out[k] = NaN;
        continue;
      }
      let sum = tex[k]!;
      let count = 1;
      for (const sign of [1, -1]) {
        let x = i;
        let y = j;
        for (let s = 0; s < steps; s++) {
          const [a, b] = dir(x, y);
          if (a === 0 && b === 0) break;
          const [c, d] = dir(x + sign * 0.5 * STEP * a, y + sign * 0.5 * STEP * b);
          x += sign * STEP * c;
          y += sign * STEP * d;
          if (x < 0 || y < 0 || x > n - 1 || y > n - 1) break;
          sum += at(tex, x, y);
          count++;
        }
      }
      out[k] = sum / count;
    }
  // Kontrast germe: ortalama 0,5, ±2,5σ → [0, 1] (ortalama gürültüyü daraltır)
  let mean = 0;
  let m = 0;
  for (const v of out)
    if (Number.isFinite(v)) {
      mean += v;
      m++;
    }
  mean /= m || 1;
  let varSum = 0;
  for (const v of out) if (Number.isFinite(v)) varSum += (v - mean) ** 2;
  const sigma = Math.sqrt(varSum / (m || 1)) || 1;
  for (let k = 0; k < out.length; k++)
    if (Number.isFinite(out[k]!))
      out[k] = Math.min(1, Math.max(0, 0.5 + (out[k]! - mean) / (5 * sigma)));
  return out;
}

/** Dilim düzleminde LIC dokusu (köşe renkli ızgara ağ); renk |F|, parlaklık LIC. */
export function sliceLic(
  f: (x: number, y: number, z: number, out: Float64Array) => void,
  axis: Axis,
  at: number,
  bounds: Bounds,
  n = 256,
  /** |F| rengi log ölçekte (en büyüğün 1e-6'sı altı tabana kırpılır). */
  log = false,
): MeshData {
  const [a, b] = planeAxes(axis);
  const names = ['x', 'y', 'z'] as const;
  const [u0, u1] = bounds[names[a]];
  const [v0, v1] = bounds[names[b]];
  const count = n * n;
  const positions = new Float32Array(3 * count);
  const vu = new Float64Array(count);
  const vv = new Float64Array(count);
  const mag = new Float64Array(count);
  const out = new Float64Array(3);
  // Piksel hücresi kare olmayabilir: yön, piksel uzayında (u, v ölçekleri farklıysa) düzeltilir
  const su = (n - 1) / (u1 - u0);
  const sv = (n - 1) / (v1 - v0);
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const k = i + j * n;
      const p = planePoint(axis, at, [
        u0 + (u1 - u0) * (i / (n - 1)),
        v0 + (v1 - v0) * (j / (n - 1)),
      ]);
      positions.set(p, 3 * k);
      out.fill(NaN);
      f(p[0], p[1], p[2], out);
      vu[k] = out[a]! * su;
      vv[k] = out[b]! * sv;
      mag[k] = Math.hypot(out[0]!, out[1]!, out[2]!);
    }
  const { colors, range } = licColors(licIntensity(vu, vv, n), mag, log);
  const indices = new Uint32Array(6 * (n - 1) * (n - 1));
  let t = 0;
  for (let j = 0; j < n - 1; j++)
    for (let i = 0; i < n - 1; i++) {
      const k = i + j * n;
      indices.set([k, k + 1, k + n + 1, k, k + n + 1, k + n], t);
      t += 6;
    }
  const normals = new Float32Array(3 * count);
  const normal = [0, 0, 0];
  normal[{ x: 0, y: 1, z: 2 }[axis]] = 1;
  for (let k = 0; k < count; k++) normals.set(normal, 3 * k);
  return {
    positions,
    normals,
    indices,
    colors,
    unlit: true,
    ...(range ? { range } : {}),
  };
}

/**
 * LIC yoğunluğu ve büyüklükten köşe renkleri: renk viridis(|F|, %2–%98 aralığı ya da log),
 * parlaklık doku; tanımsız köşe gri. range: göstergedeki |F| aralığı (veri yoksa yok).
 */
export function licColors(
  intensity: Float64Array,
  mag: Float64Array,
  log: boolean,
): { colors: Float32Array; range?: [number, number] } {
  const count = mag.length;
  const finite = Array.from(mag)
    .filter(Number.isFinite)
    .sort((x, y) => x - y);
  const hi = finite.length ? finite[Math.floor(0.98 * (finite.length - 1))]! : 1;
  const q2 = finite.length ? finite[Math.floor(0.02 * finite.length)]! : 0;
  const lo = log ? Math.max(q2, hi * 1e-6) : q2;
  const level = (m: number) =>
    log
      ? hi > lo && lo > 0
        ? Math.log(Math.max(m, lo) / lo) / Math.log(hi / lo)
        : 0.5
      : hi > lo
        ? (m - lo) / (hi - lo)
        : 0.5;
  const colors = new Float32Array(3 * count);
  const gray = srgbToLinear(UNDEFINED_GRAY);
  for (let k = 0; k < count; k++) {
    const I = intensity[k]!;
    if (!Number.isFinite(I) || !Number.isFinite(mag[k]!)) {
      colors.set([gray, gray, gray], 3 * k);
      continue;
    }
    const c = viridis(Math.min(1, Math.max(0, level(mag[k]!))));
    const shade = 0.15 + 1.1 * I;
    colors.set([c[0] * shade, c[1] * shade, c[2] * shade], 3 * k);
  }
  return finite.length ? { colors, range: [lo, hi] } : { colors };
}
