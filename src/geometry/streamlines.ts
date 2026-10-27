import { scaleBounds, type Bounds, type Scale } from '../core/bounds.ts';
import type { Point3 } from './curve.ts';
import { viridis, type FieldFn } from './field.ts';
import { arrowMesh, mergeMeshes } from './markers.ts';
import type { MeshData } from './mesh.ts';
import { toDataSpace } from './space.ts';
import { tubeMesh } from './tube.ts';

/**
 * Akım çizgileri: dx/ds = F(x)/|F(x)| denkleminin tohum noktalarından iki yöne RK4 ile
 * çözümü. İntegrasyon dünya koordinatında yapılır (eksen ölçeği uygulanmış): adımlar ve
 * tüp kalınlığı ekranda düzgün olur, eksenler farklı ölçeklense de çizgiler doğru yöndedir.
 *
 * Duruş: kutudan çıkma, |F| ≈ 0 (durağan nokta), tanımsız değer, adım sınırı ya da kapalı
 * yörüngede tohuma geri dönme.
 */

export interface StreamOptions {
  /** Tohum noktaları (veri koordinatı). */
  seeds: readonly Point3[];
  /** Çizgilerin bu noktalara `sinkRadius`'tan yaklaşınca durduğu noktalar (yükler; veri koordinatı). */
  sinks?: readonly Point3[];
  sinkRadius?: number;
  /** Çizgileri |F|'ye göre renklendir (viridis); yoksa nesne rengi. */
  colorBySpeed: boolean;
}

/** Adım boyu, kutunun en uzun kenarına (dünya) oranla. */
const STEP = 0.008;
/** Yön başına en çok adım: ~6 kutu boyu. */
const MAX_STEPS = 800;
const TUBE_RADIUS = 0.0035;
/** Kapalı yörünge: en az bu kadar adımdan sonra tohuma adımın bu katından yakın. */
const LOOP_MIN_STEPS = 20;
const LOOP_TOLERANCE = 0.75;

export interface Streamline {
  /** Dünya koordinatında noktalar, geri yönden ileri yöne sıralı. */
  points: Point3[];
  /** Her noktada |F| (veri). */
  speeds: number[];
  /** Tohumun `points` içindeki sırası (ok başı ileri yönde onun yakınına konur). */
  seedIndex: number;
}

/** Dünya koordinatında birim yön ve |F|; tanımsız ya da sıfırsa null. */
function direction(f: FieldFn, p: Point3, k: Scale, out: Float64Array): [Point3, number] | null {
  out.fill(NaN);
  f(p[0] / k[0], p[1] / k[1], p[2] / k[2], out);
  const speed = Math.hypot(out[0]!, out[1]!, out[2]!);
  const w: Point3 = [out[0]! * k[0], out[1]! * k[1], out[2]! * k[2]];
  const len = Math.hypot(...w);
  if (!Number.isFinite(len) || !(speed > 1e-12)) return null;
  return [[w[0] / len, w[1] / len, w[2] / len], speed];
}

/** Tohumdan bir yönde (sign = ±1) RK4; ilk nokta tohumun kendisi değil. */
function march(
  f: FieldFn,
  seed: Point3,
  sign: 1 | -1,
  h: number,
  box: Bounds,
  k: Scale,
  sinks: readonly Point3[] = [],
  sinkRadius = 0,
): { points: Point3[]; speeds: number[]; closed: boolean } {
  const out = new Float64Array(3);
  // Yüke (kuyuya) varma: veri koordinatında uzaklık
  const atSink = (p: Point3) =>
    sinks.some(
      (s) => Math.hypot(p[0] / k[0] - s[0], p[1] / k[1] - s[1], p[2] / k[2] - s[2]) < sinkRadius,
    );
  const inside = (p: Point3) =>
    p[0] >= box.x[0] &&
    p[0] <= box.x[1] &&
    p[1] >= box.y[0] &&
    p[1] <= box.y[1] &&
    p[2] >= box.z[0] &&
    p[2] <= box.z[1];
  const points: Point3[] = [];
  const speeds: number[] = [];
  let p = seed;
  const step = (a: Point3, d: Point3, s: number): Point3 => [
    a[0] + s * d[0],
    a[1] + s * d[1],
    a[2] + s * d[2],
  ];
  for (let i = 0; i < MAX_STEPS; i++) {
    const k1 = direction(f, p, k, out);
    if (!k1) break;
    const k2 = direction(f, step(p, k1[0], (sign * h) / 2), k, out);
    if (!k2) break;
    const k3 = direction(f, step(p, k2[0], (sign * h) / 2), k, out);
    if (!k3) break;
    const k4 = direction(f, step(p, k3[0], sign * h), k, out);
    if (!k4) break;
    const d: Point3 = [0, 1, 2].map(
      (c) => (k1[0][c]! + 2 * k2[0][c]! + 2 * k3[0][c]! + k4[0][c]!) / 6,
    ) as Point3;
    const next = step(p, d, sign * h);
    if (!inside(next) || atSink(next)) break;
    const v = direction(f, next, k, out);
    if (!v) break;
    points.push(next);
    speeds.push(v[1]);
    p = next;
    if (
      i >= LOOP_MIN_STEPS &&
      Math.hypot(p[0] - seed[0], p[1] - seed[1], p[2] - seed[2]) < LOOP_TOLERANCE * h
    ) {
      return { points: [...points, seed], speeds: [...speeds, speeds[0] ?? v[1]], closed: true };
    }
  }
  return { points, speeds, closed: false };
}

/** Tek bir tohumdan akım çizgisi (dünya koordinatı). Tohum kutu dışındaysa ya da F tanımsızsa null. */
export function traceStreamline(
  f: FieldFn,
  seed: Point3,
  bounds: Bounds,
  scale: Scale,
  sinks: readonly Point3[] = [],
  sinkRadius = 0,
): Streamline | null {
  const box = scaleBounds(bounds, scale);
  const span = Math.max(box.x[1] - box.x[0], box.y[1] - box.y[0], box.z[1] - box.z[0]);
  const h = STEP * span;
  const w: Point3 = [seed[0] * scale[0], seed[1] * scale[1], seed[2] * scale[2]];
  const at = direction(f, w, scale, new Float64Array(3));
  if (!at) return null;
  const fwd = march(f, w, 1, h, box, scale, sinks, sinkRadius);
  // Kapalı yörüngede geri yön aynı halkayı tekrar çizer.
  const back = fwd.closed
    ? { points: [], speeds: [] }
    : march(f, w, -1, h, box, scale, sinks, sinkRadius);
  return {
    points: [...back.points.reverse(), w, ...fwd.points],
    speeds: [...back.speeds.reverse(), at[1], ...fwd.speeds],
    seedIndex: back.points.length,
  };
}

/** Tüm tohumlardan çizgiler: tüpler + her çizgide ileri yönü gösteren bir ok başı (veri koordinatında ağ). */
export function streamlineMesh(
  f: FieldFn,
  bounds: Bounds,
  scale: Scale,
  options: StreamOptions,
): MeshData & { colors?: Float32Array; speedRange: [number, number] | null } {
  const lines = options.seeds
    .map((s) => traceStreamline(f, s, bounds, scale, options.sinks, options.sinkRadius))
    .filter((l): l is Streamline => !!l && l.points.length >= 2);
  const box = scaleBounds(bounds, scale);
  const span = Math.max(box.x[1] - box.x[0], box.y[1] - box.y[0], box.z[1] - box.z[0]);
  const radius = TUBE_RADIUS * span;

  let lo = Infinity;
  let hi = -Infinity;
  for (const l of lines) {
    for (const s of l.speeds) {
      lo = Math.min(lo, s);
      hi = Math.max(hi, s);
    }
  }
  const range: [number, number] | null = lines.length ? [lo, hi] : null;

  const tubes = tubeMesh(
    lines.map((l) => l.points),
    radius,
    8,
    lines.map((l) => l.speeds),
  );
  // Ok başları: tohumdan biraz ileride, ileri yönde.
  const heads: MeshData[] = [];
  const headSpeeds: number[] = [];
  for (const l of lines) {
    const i = Math.min(l.points.length - 2, l.seedIndex + 6);
    if (i < 0) continue;
    const a = l.points[i]!;
    const b = l.points[i + 1]!;
    const d: Point3 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const len = Math.hypot(...d);
    if (len === 0) continue;
    // Ok uzunluğu ucun iki katı: uç küçülmez; gövde tüple aynı kalınlıkta, onun içinde kalır.
    const L = radius * 12;
    const tip: Point3 = [a[0] + (d[0] / len) * L, a[1] + (d[1] / len) * L, a[2] + (d[2] / len) * L];
    const head = arrowMesh(
      a,
      tip,
      { shaft: radius, headLength: L / 2, headRadius: radius * 2.6 },
      10,
    );
    heads.push(head);
    for (let v = 0; v < head.positions.length / 3; v++) headSpeeds.push(l.speeds[i]!);
  }
  const mesh = toDataSpace(mergeMeshes([tubes, ...heads]), scale);

  const result: MeshData & { colors?: Float32Array; speedRange: [number, number] | null } = {
    ...mesh,
    speedRange: range,
  };
  if (options.colorBySpeed && range) {
    const scalars = [...(tubes.scalars ?? []), ...headSpeeds];
    const colors = new Float32Array(scalars.length * 3);
    const t = (s: number) => (hi > lo ? (s - lo) / (hi - lo) : 0.5);
    scalars.forEach((s, i) => colors.set(viridis(t(s)), 3 * i));
    result.colors = colors;
  }
  return result;
}
