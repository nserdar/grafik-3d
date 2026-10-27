import { formatNumber } from './format.ts';

/**
 * Yüzey probu: yüzey üzerindeki bir noktada türevler, teğet düzlem, normal ve yönlü türev.
 * Türevler ileri yönlü otomatik türevden (dual.ts) gelir; sonlu fark yok.
 */

export type Vec2 = [number, number];
export type Vec3 = [number, number, number];

/** f(x, y, out): değer döner; out = [f, ∂f/∂x, ∂f/∂y] (bkz. bindDual). */
export type Dual2 = (x: number, y: number, out: Float64Array) => number;
/** F(x, y, z, out): out = [F, ∂F/∂x, ∂F/∂y, ∂F/∂z]. */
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
}

/** F(x, y, z) = 0 yüzeyinde prob. */
export interface ImplicitProbe {
  kind: 'implicit';
  point: Vec3;
  /** ∇F: teğet düzlem ∇F · (r − p) = 0. */
  gradient: Vec3;
  normal: Vec3;
}

export type Probe = ExplicitProbe | ImplicitProbe;

const finite = (...v: number[]) => v.every(Number.isFinite);

export function explicitProbe(f: Dual2, x: number, y: number, angle: number): ExplicitProbe | null {
  const out = new Float64Array(3);
  const z = f(x, y, out);
  const fx = out[1]!;
  const fy = out[2]!;
  if (!finite(x, y, z, fx, fy)) return null;
  const direction: Vec2 = [Math.cos(angle), Math.sin(angle)];
  const len = Math.hypot(fx, fy, 1);
  return {
    kind: 'explicit',
    point: [x, y, z],
    gradient: [fx, fy],
    direction,
    slope: fx * direction[0] + fy * direction[1],
    normal: [-fx / len, -fy / len, 1 / len],
  };
}

export function implicitProbe(F: Dual3, p: Vec3): ImplicitProbe | null {
  const out = new Float64Array(4);
  F(p[0], p[1], p[2], out);
  const g: Vec3 = [out[1]!, out[2]!, out[3]!];
  const len = Math.hypot(...g);
  if (!finite(...p, ...g) || len === 0) return null;
  return { kind: 'implicit', point: p, gradient: g, normal: [g[0] / len, g[1] / len, g[2] / len] };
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
  const out = new Float64Array(4);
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
}

export const DEFAULT_PROBE: ProbeSettings = {
  enabled: false,
  at: null,
  angle: 0,
  t: null,
  frame: 'frenet',
  along: false,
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
  const [a, b, c] = p.gradient;
  const parts = [term(a, 'x', x0, true)];
  parts.push(term(b, 'y', y0, parts.join('') === ''));
  parts.push(term(c, 'z', z0, parts.join('') === ''));
  return `${parts.join('')}=0`;
}

/** Vektörü (a, b, …) biçiminde yazar. */
export function vectorText(v: readonly number[]): string {
  return `(${v.map(num).join(', ')})`;
}
