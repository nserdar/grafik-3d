import type { CurveJet } from './curveProbe.ts';
import type { Vec3 } from './probe.ts';

/**
 * Dönmeyi en aza indiren çerçeve (Bishop çerçevesi, paralel taşıma). Frenet çerçevesinin
 * aksine eğriliğin sıfır olduğu yerlerde tanımsızlaşmaz ve büküm noktalarında takla atmaz.
 * Taşıma çift yansıma yöntemiyle yapılır (Wang, Jüttler, Zheng, Liu 2008).
 */

const sub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const scale = (a: Vec3, s: number): Vec3 => [a[0] * s, a[1] * s, a[2] * s];
export const cross = (a: Vec3, b: Vec3): Vec3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const normalize = (a: Vec3): Vec3 => scale(a, 1 / Math.hypot(...a));

/**
 * Çift yansıma: x0'daki (t0, r) çerçevesini x1'e taşır; t1 x1'deki birim teğet.
 * İlk yansıma x0→x1 doğrusuna dik düzlemde, ikincisi teğeti t1'e oturtur.
 */
export function transport(x0: Vec3, x1: Vec3, t0: Vec3, t1: Vec3, r: Vec3): Vec3 {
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

/** Teğete dik bir birim vektör: teğete en dik eksenle çarpım. */
export function anyNormal(t: Vec3): Vec3 {
  const axis: Vec3 =
    Math.abs(t[0]) < 0.9 ? [1, 0, 0] : Math.abs(t[1]) < 0.9 ? [0, 1, 0] : [0, 0, 1];
  return normalize(cross(t, axis));
}

export interface Frame {
  t: number;
  point: Vec3;
  T: Vec3;
  /** Bishop: M₁ ve M₂ = T × M₁ */
  M1: Vec3;
  M2: Vec3;
}

/** Bu kadar adımla taşınır (aralığın tamamı için); hata adım boyunun karesiyle azalır. */
export const TRANSPORT_STEPS = 2048;

/**
 * [start, end] boyunca Bishop çerçevesi; `at` değerlerinde (artan sırada, aralık içinde)
 * kaydedilir. Başlangıçtaki M₁ Frenet normalidir (tanımlıysa), değilse teğete dik herhangi
 * bir vektör. |r′| = 0 olan yerlerde teğet önceki değerinde tutulur.
 */
export function bishopFrames(
  f: CurveJet,
  start: number,
  end: number,
  at: readonly number[],
  steps = TRANSPORT_STEPS,
): Frame[] {
  const out = new Float64Array(9);
  const sample = (t: number) => {
    f(t, out);
    const r: Vec3 = [out[0]!, out[3]!, out[6]!];
    const v: Vec3 = [out[1]!, out[4]!, out[7]!];
    const a: Vec3 = [out[2]!, out[5]!, out[8]!];
    return { r, v, a };
  };

  const s0 = sample(start);
  let T = normalize(s0.v);
  if (![...s0.r, ...T].every(Number.isFinite)) return [];
  // Başlangıç: Frenet normali N = (v × a) × v yönünde, tanımsızsa herhangi bir dik.
  const n0 = cross(cross(s0.v, s0.a), s0.v);
  let M1 = Math.hypot(...n0) > 1e-12 * Math.hypot(...s0.v) ** 3 ? normalize(n0) : anyNormal(T);
  let x = s0.r;

  // Düzgün adımlar ve kayıt noktaları tek sıralı listede: kayıt noktalarına tam adım atılır.
  const h = (end - start) / steps;
  const visits: { t: number; record: boolean }[] = [];
  const last = Math.max(start, ...at);
  for (let i = 1; i <= steps && start + i * h < last; i++) {
    visits.push({ t: start + i * h, record: false });
  }
  for (const t of at) visits.push({ t, record: true });
  visits.sort((p, q) => p.t - q.t || Number(p.record) - Number(q.record));

  const frames: Frame[] = [];
  for (const { t, record } of visits) {
    if (t > start) {
      const s = sample(t);
      const speed = Math.hypot(...s.v);
      const T1 = speed > 0 ? scale(s.v, 1 / speed) : T;
      if (![...s.r, ...T1].every(Number.isFinite)) break;
      M1 = transport(x, s.r, T, T1, M1);
      T = T1;
      x = s.r;
    }
    if (record) frames.push({ t, point: x, T, M1, M2: cross(T, M1) });
  }
  return frames;
}
