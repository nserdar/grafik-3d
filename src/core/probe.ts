import type { CurveExtra } from './curveExtras.ts';
import { explicitShape, implicitShape, parametricShape, type SurfaceShape } from './curvature.ts';
import { formatNumber } from './format.ts';

/**
 * Yüzey probu: yüzey üzerindeki bir noktada türevler, teğet düzlem, normal ve yönlü türev.
 * Türevler ileri yönlü otomatik türevden (dual.ts) gelir; sonlu fark yok.
 */

export type Vec2 = [number, number];
export type Vec3 = [number, number, number];

/** f(x, y, out): değer döner; out = [f, f_x, f_y, f_xx, f_xy, f_yy] (bkz. bindDual, order 2). */
export type Dual2 = (x: number, y: number, out: Float64Array) => number;
/** F(x, y, z, out): out = [F, F_x, F_y, F_z, F_xx, F_xy, F_xz, F_yy, F_yz, F_zz] (order 2). */
export type Dual3 = (x: number, y: number, z: number, out: Float64Array) => number;

/** z = f(x, y) yüzeyinde prob. */
export interface ExplicitProbe {
  kind: 'explicit';
  point: Vec3;
  /** ∇f = (f_x, f_y) */
  gradient: Vec2;
  /** u = (cos θ, sin θ) */
  direction: Vec2;
  /** D_u f = ∇f · u: u yönündeki eğim. */
  slope: number;
  /** Birim normal, yukarı bakan: (−f_x, −f_y, 1)/‖·‖ */
  normal: Vec3;
  /** Noktadaki şekil (ikinci türevler tanımlıysa). */
  shape: SurfaceShape | null;
}

/** F(x, y, z) = 0 yüzeyinde prob. */
export interface ImplicitProbe {
  kind: 'implicit';
  point: Vec3;
  /** ∇F: teğet düzlem ∇F · (r − p) = 0. */
  gradient: Vec3;
  normal: Vec3;
  shape: SurfaceShape | null;
}

export interface ParametricProbe {
  kind: 'parametric';
  point: Vec3;
  /** Noktanın parametreleri */
  uv: Vec2;
  /** Teğet vektörler ∂r/∂u, ∂r/∂v */
  ru: Vec3;
  rv: Vec3;
  /** Birim normal r_u × r_v / ‖·‖ */
  normal: Vec3;
  shape: SurfaceShape | null;
}

export type Probe = ExplicitProbe | ImplicitProbe | ParametricProbe;

/**
 * r(u, v) jeti: `out`a bileşen başına [r, r_u, r_v, r_uu, r_uv, r_vv] (18 sayı, dual sayılarla
 * kesin türevler).
 */
export type SurfaceJet = (u: number, v: number, out: Float64Array) => void;

export function parametricProbe(jet: SurfaceJet, u: number, v: number): ParametricProbe | null {
  const out = new Float64Array(18);
  jet(u, v, out);
  const col = (j: number): Vec3 => [out[j]!, out[6 + j]!, out[12 + j]!];
  const point = col(0);
  const ru = col(1);
  const rv = col(2);
  const n: Vec3 = [
    ru[1] * rv[2] - ru[2] * rv[1],
    ru[2] * rv[0] - ru[0] * rv[2],
    ru[0] * rv[1] - ru[1] * rv[0],
  ];
  const len = Math.hypot(...n);
  // Tekil nokta (koni ucu, küre kutbu): normal tanımsız
  if (!finite(...point, ...ru, ...rv) || !(len > 1e-12)) return null;
  const second = [col(3), col(4), col(5)];
  return {
    kind: 'parametric',
    point,
    uv: [u, v],
    ru,
    rv,
    normal: [n[0] / len, n[1] / len, n[2] / len],
    shape: second.every((c) => finite(...c))
      ? parametricShape(ru, rv, second[0]!, second[1]!, second[2]!)
      : null,
  };
}

/** Kaba aramada eksen başına örnek; ardından Gauss–Newton yinelemesi. */
const SEARCH = 48;
const REFINE = 20;

/**
 * Yüzeyin `p`'ye en yakın noktasının (u, v)'si: aralıkta kaba ızgarada en yakın örnek, sonra
 * min ‖r(u, v) − p‖² için Newton (ikinci türevlerle; gerekirse Gauss–Newton), aralığa kırpılarak. Tıklanan ağ
 * noktası yüzeydedir; kendini kesen yüzeyde aynı uzaklıktaki iki dilimden biri seçilir.
 */
export function projectToParametric(
  jet: SurfaceJet,
  p: Vec3,
  u: readonly [number, number],
  v: readonly [number, number],
): Vec2 | null {
  const out = new Float64Array(18);
  const dist = (a: number, b: number) => {
    jet(a, b, out);
    return (out[0]! - p[0]) ** 2 + (out[6]! - p[1]) ** 2 + (out[12]! - p[2]) ** 2;
  };
  let best: Vec2 | null = null;
  let bestD = Infinity;
  for (let i = 0; i <= SEARCH; i++)
    for (let j = 0; j <= SEARCH; j++) {
      const a = u[0] + ((u[1] - u[0]) * i) / SEARCH;
      const b = v[0] + ((v[1] - v[0]) * j) / SEARCH;
      const d = dist(a, b);
      if (d < bestD) [best, bestD] = [[a, b], d];
    }
  if (!best) return null;
  let [a, b] = best;
  for (let k = 0; k < REFINE; k++) {
    jet(a, b, out);
    const e = [p[0] - out[0]!, p[1] - out[6]!, p[2] - out[12]!];
    const ru = [out[1]!, out[7]!, out[13]!];
    const rv = [out[2]!, out[8]!, out[14]!];
    const dot = (x: number[], y: number[]) => x[0]! * y[0]! + x[1]! * y[1]! + x[2]! * y[2]!;
    // Gauss–Newton matrisi JᵀJ; artık sıfır değilse tam Newton için e · r'' terimleri de
    // (dıştaki noktada yakınsama doğrusal değil karesel olur). Hessian pozitif tanımlı
    // değilse (eyer bölgesi, uzak nokta) Gauss–Newton'a dönülür.
    const ruu = [out[3]!, out[9]!, out[15]!];
    const ruv = [out[4]!, out[10]!, out[16]!];
    const rvv = [out[5]!, out[11]!, out[17]!];
    let A = dot(ru, ru);
    let B = dot(ru, rv);
    let C = dot(rv, rv);
    const [nA, nB, nC] = [A - dot(e, ruu), B - dot(e, ruv), C - dot(e, rvv)];
    if (nA > 0 && nA * nC - nB * nB > 0) [A, B, C] = [nA, nB, nC];
    const gu = dot(ru, e);
    const gv = dot(rv, e);
    const det = A * C - B * B;
    if (!(Math.abs(det) > 1e-18)) break;
    const du = (C * gu - B * gv) / det;
    const dv = (A * gv - B * gu) / det;
    a = Math.min(u[1], Math.max(u[0], a + du));
    b = Math.min(v[1], Math.max(v[0], b + dv));
    if (Math.hypot(du, dv) < 1e-13 * (1 + Math.hypot(a, b))) break;
  }
  return finite(a, b) ? [a, b] : null;
}

const finite = (...v: number[]) => v.every(Number.isFinite);

export function explicitProbe(f: Dual2, x: number, y: number, angle: number): ExplicitProbe | null {
  const out = new Float64Array(6);
  const z = f(x, y, out);
  const fx = out[1]!;
  const fy = out[2]!;
  if (!finite(x, y, z, fx, fy)) return null;
  const second = [out[3]!, out[4]!, out[5]!] as const;
  const direction: Vec2 = [Math.cos(angle), Math.sin(angle)];
  const len = Math.hypot(fx, fy, 1);
  return {
    kind: 'explicit',
    point: [x, y, z],
    gradient: [fx, fy],
    direction,
    slope: fx * direction[0] + fy * direction[1],
    normal: [-fx / len, -fy / len, 1 / len],
    shape: finite(...second) ? explicitShape(fx, fy, ...second) : null,
  };
}

export function implicitProbe(F: Dual3, p: Vec3): ImplicitProbe | null {
  const out = new Float64Array(10);
  F(p[0], p[1], p[2], out);
  const g: Vec3 = [out[1]!, out[2]!, out[3]!];
  const len = Math.hypot(...g);
  if (!finite(...p, ...g) || len === 0) return null;
  const h = [out[4]!, out[5]!, out[6]!, out[7]!, out[8]!, out[9]!] as const;
  return {
    kind: 'implicit',
    point: p,
    gradient: g,
    normal: [g[0] / len, g[1] / len, g[2] / len],
    shape: finite(...h) ? implicitShape(g, h) : null,
  };
}

/**
 * Noktayı F = 0 yüzeyine Newton adımlarıyla taşır: p ← p − F ∇F / ‖∇F‖². Ağdan (ışın
 * izlemeden) gelen nokta üçgen düzleminde olduğundan yüzeye çok yakındır; birkaç adım yeter.
 * `maxMove`'dan uzağa kayarsa ya da yakınsamazsa null.
 */
export function projectToImplicit(
  F: Dual3,
  p: Vec3,
  maxMove: number,
  iterations = 20,
): Vec3 | null {
  const out = new Float64Array(10);
  let q: Vec3 = [...p];
  for (let i = 0; i < iterations; i++) {
    const v = F(q[0], q[1], q[2], out);
    const g: Vec3 = [out[1]!, out[2]!, out[3]!];
    const g2 = g[0] ** 2 + g[1] ** 2 + g[2] ** 2;
    if (!finite(v, g2) || g2 === 0) return null;
    const k = v / g2;
    q = [q[0] - k * g[0], q[1] - k * g[1], q[2] - k * g[2]];
    if (Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]) > maxMove) return null;
    if (Math.abs(v) / Math.sqrt(g2) < 1e-12 * (1 + Math.hypot(...q))) return q;
  }
  const v = F(q[0], q[1], q[2], out);
  const g = Math.hypot(out[1]!, out[2]!, out[3]!);
  return Math.abs(v) / g < 1e-8 * (1 + Math.hypot(...q)) ? q : null;
}

/** (x, y) düzlemindeki açıyı [0, 2π)'ye indirger. */
export function normalizeAngle(a: number): number {
  const t = a % (2 * Math.PI);
  return t < 0 ? t + 2 * Math.PI : t;
}

/** Satırda saklanan prob ayarları. */
export interface ProbeSettings {
  enabled: boolean;
  /** Son konum (veri koordinatı); null: ilk açılışta kutunun ortası. */
  at: Vec3 | null;
  /** Yönlü türevin yönü, (x, y) düzleminde açı. */
  angle: number;
  /** Eğri probunun parametresi; null: aralığın ortası. */
  t: number | null;
  /** Eğride gösterilen çerçeve: Frenet (T, N, B) ya da Bishop (T, M₁, M₂). */
  frame: 'frenet' | 'bishop';
  /** Çerçeveyi eğri boyunca birçok noktada da göster (dönme/takla karşılaştırması). */
  along: boolean;
  /**
   * Yüzey probunda eğrilik ayrıntısı: temel formlar, K, H, κ₁, κ₂, asal yön glifleri, Dupin
   * indikatrisi ve Euler kadranı.
   */
  shape: boolean;
  /** Bağlı Gauss haritası: köşede birim küre, probun normali ve çevresindeki yamanın görüntüsü. */
  gauss: boolean;
  /** Eğri probunda ekler: evolüt, tantriks, eğrilik tarağı, salınım küresi, Darboux vektörü. */
  extras: CurveExtra[];
}

export const DEFAULT_PROBE: ProbeSettings = {
  enabled: false,
  at: null,
  angle: 0,
  t: null,
  frame: 'frenet',
  along: false,
  shape: false,
  gauss: false,
  extras: [],
};

const num = (v: number) => formatNumber(v, 3);

/** "a(x − c)" terimi, işaretiyle: katsayı 0 ise boş; c = 0 ise "a x". */
function term(a: number, name: string, c: number, first: boolean): string {
  if (num(a) === '0') return '';
  const abs = Math.abs(a);
  const coef = num(abs) === '1' ? '' : num(abs);
  const inner =
    num(c) === '0' ? name : `\\left(${name}${c < 0 ? '+' : '-'}${num(Math.abs(c))}\\right)`;
  const body = coef && inner === name ? `${coef}${name}` : `${coef}${inner}`;
  const sign = a < 0 ? '-' : first ? '' : '+';
  return `${sign}${body}`;
}

/** Teğet düzlemin LaTeX denklemi. */
export function tangentPlaneLatex(p: Probe): string {
  const [x0, y0, z0] = p.point;
  if (p.kind === 'explicit') {
    const [fx, fy] = p.gradient;
    const rest = term(fx, 'x', x0, false) + term(fy, 'y', y0, false);
    const lead = num(z0);
    const rhs = lead === '0' && rest ? rest.replace(/^\+/, '') : lead + rest;
    return `z=${rhs}`;
  }
  // Örtükte ∇F, parametrikte birim normal: n · (r − p) = 0
  const [a, b, c] = p.kind === 'implicit' ? p.gradient : p.normal;
  const parts = [term(a, 'x', x0, true)];
  parts.push(term(b, 'y', y0, parts.join('') === ''));
  parts.push(term(c, 'z', z0, parts.join('') === ''));
  return `${parts.join('')}=0`;
}

/** Vektörü (a, b, …) biçiminde yazar. */
export function vectorText(v: readonly number[]): string {
  return `(${v.map(num).join(', ')})`;
}
