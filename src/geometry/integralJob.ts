import type { IntegralOp, Vec3 as Triple } from '../core/classify.ts';
import { bind, type CompiledSource, type Params } from '../core/compile.ts';
import { bindDual, type DualSource } from '../core/dual.ts';
import {
  boundaryCirculation,
  centroid,
  coneVolumeIntegral,
  isClosed,
  lineIntegral,
  surfaceFlux,
  type CurveFn,
  type Estimate,
  type SurfaceFn,
  type VectorFn,
} from '../core/integrals.ts';
import type { Vec3 } from '../core/probe.ts';
import { biotSavart, numericJacobian, type Wire } from '../core/biotSavart.ts';

/**
 * Worker'a giden integral işi: alan bileşenleri (derlenmiş), gerekirse alanın Jacobian'ı
 * (curl ve div için) ve eğri/yüzeyin türevli kaynakları.
 */
export interface IntegralJob {
  op: IntegralOp;
  field: Triple<CompiledSource>;
  /** Biot–Savart alanı: sembolik bileşen yerine teller (türevler sayısal). */
  wires?: Wire[];
  jacobian?: Triple<DualSource>;
  /** Eğride t'ye, yüzeyde (u, v)'ye göre 1. dereceden türevli bileşenler. */
  target: Triple<DualSource>;
  t?: readonly [number, number];
  u?: readonly [number, number];
  v?: readonly [number, number];
  params: Params;
  /** Kapalılık denetimi için mutlak tolerans (kutu boyuna göre). */
  tolerance: number;
  /** faraday: kaydırıcı aralığında akı taraması (params'ta bu ad yoktur). */
  sweep?: { name: string; range: readonly [number, number]; samples: number };
}

export interface IntegralResult {
  op: IntegralOp;
  /** lineint ve flux */
  value?: Estimate;
  /** stokes: ∮ F·dr ve ∬ curl F·dS; gauss: ∯ F·dS ve ∭ div F dV */
  lhs?: Estimate;
  rhs?: Estimate;
  /** gauss: yüzey kapalı mı; lineint: eğri kapalı mı (uçları çakışıyor) */
  closed?: boolean;
  /** gauss: içeride |F| çok büyüyor (tekil nokta olabilir) */
  singular?: boolean;
  /** faraday: T örnekleri, Φ_B(T) ve ε(T) = −dΦ/dT (tanımsız örnek NaN). */
  sweep?: { at: number[]; flux: number[]; emf: number[] };
}

/** Tekillik eşiği: içerideki en büyük |F|, ortancanın bu katından büyükse uyar. */
const SINGULAR_RATIO = 1e3;

export function runIntegral(job: IntegralJob): IntegralResult {
  if (job.op === 'faraday') return { op: 'faraday', sweep: fluxSweep(job) };
  const p = job.params;
  const [fx, fy, fz] = job.field.map((c) => bind(c, p)) as Triple<ReturnType<typeof bind>>;
  const wireField = job.wires && biotSavart(job.wires);
  const wout = new Float64Array(3);
  const F: VectorFn = wireField
    ? ([x, y, z]) => {
        wireField(x, y, z, wout);
        return [wout[0]!, wout[1]!, wout[2]!];
      }
    : ([x, y, z]) => [fx(x, y, z), fy(x, y, z), fz(x, y, z)];
  const ds = job.target.map((s) => bindDual(s, p));

  if (job.op === 'lineint') {
    const out = new Float64Array(2);
    const C: CurveFn = (t) => {
      const r: Vec3 = [0, 0, 0];
      const dr: Vec3 = [0, 0, 0];
      ds.forEach((d, i) => {
        d(t, out);
        r[i] = out[0]!;
        dr[i] = out[1]!;
      });
      return { r, dr };
    };
    const [a, b] = [C(job.t![0]).r, C(job.t![1]).r];
    const closed = Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) <= job.tolerance;
    return { op: job.op, value: lineIntegral(F, C, job.t!), closed };
  }

  const out = new Float64Array(3);
  const S: SurfaceFn = (u, v) => {
    const p3: Vec3 = [0, 0, 0];
    const su: Vec3 = [0, 0, 0];
    const sv: Vec3 = [0, 0, 0];
    ds.forEach((d, i) => {
      d(u, v, out);
      p3[i] = out[0]!;
      su[i] = out[1]!;
      sv[i] = out[2]!;
    });
    return { p: p3, su, sv };
  };
  const u = job.u!;
  const v = job.v!;
  if (job.op === 'flux') return { op: job.op, value: surfaceFlux(F, S, u, v) };

  // Biot–Savart'ta türevler merkezi farkla (adım kutu boyunun 1e-5'i).
  const numeric = wireField && numericJacobian(wireField, 10 * job.tolerance);
  const J = numeric ? (q: Vec3) => numeric(...q) as Vec3[] : dualJacobian(job.jacobian!, p);

  if (job.op === 'stokes') {
    const curl: VectorFn = (q) => {
      const m = J(q);
      return [m[2]![1] - m[1]![2], m[0]![2] - m[2]![0], m[1]![0] - m[0]![1]];
    };
    return { op: job.op, lhs: boundaryCirculation(F, S, u, v), rhs: surfaceFlux(curl, S, u, v) };
  }

  // gauss
  const div = (q: Vec3) => {
    const m = J(q);
    return m[0]![0] + m[1]![1] + m[2]![2];
  };
  const c = centroid(S, u, v);
  return {
    op: job.op,
    lhs: surfaceFlux(F, S, u, v),
    rhs: coneVolumeIntegral(div, S, u, v, c),
    closed: isClosed(S, u, v, job.tolerance),
    singular: singularInside(F, S, u, v, c),
  };
}

/** İçeride |F| ortancanın çok üstüne çıkıyor ya da tanımsızlaşıyorsa: tekil nokta olabilir. */
function singularInside(
  F: VectorFn,
  S: SurfaceFn,
  u: readonly [number, number],
  v: readonly [number, number],
  c: Vec3,
  n = 8,
): boolean {
  const mags: number[] = [];
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) {
      const { p } = S(
        u[0] + ((i + 0.5) * (u[1] - u[0])) / n,
        v[0] + ((j + 0.5) * (v[1] - v[0])) / n,
      );
      // Merkeze çok yakın örnekler de: tekillik çoğunlukla koni merkezindedir (yük, kaynak).
      for (const rho of [0.001, 0.01, 0.05, 0.15, 0.25, 0.35, 0.45, 0.55, 0.65, 0.75, 0.85, 0.95]) {
        const q: Vec3 = [
          c[0] + rho * (p[0] - c[0]),
          c[1] + rho * (p[1] - c[1]),
          c[2] + rho * (p[2] - c[2]),
        ];
        const m = Math.hypot(...F(q));
        if (!Number.isFinite(m)) return true;
        mags.push(m);
      }
    }
  }
  mags.sort((a, b) => a - b);
  const median = mags[Math.floor(mags.length / 2)]!;
  return mags[mags.length - 1]! > SINGULAR_RATIO * Math.max(median, 1e-12);
}

/** Türev kaynaklarından Jacobian: J[i][j] = ∂Fᵢ/∂xⱼ. */
function dualJacobian(src: Triple<DualSource>, p: Params) {
  const jds = src.map((s) => bindDual(s, p));
  const out = new Float64Array(4);
  return (q: Vec3) =>
    jds.map((d) => {
      d(q[0], q[1], q[2], out);
      return [out[1]!, out[2]!, out[3]!] as Vec3;
    });
}

/**
 * Faraday: kaydırıcı aralığının eşit aralıklı örneklerinde akı Φ_B(T) (alan da yüzey de T'ye
 * bağlı olabilir), ε = −dΦ/dT örneklerden sonlu farkla (içte merkezi, uçlarda ikinci
 * mertebeden tek yönlü).
 */
export function fluxSweep(job: IntegralJob): { at: number[]; flux: number[]; emf: number[] } {
  const { name, range, samples } = job.sweep!;
  const n = Math.max(3, samples);
  const h = (range[1] - range[0]) / (n - 1);
  const at = Array.from({ length: n }, (_, i) => range[0] + i * h);
  const flux = at.map((T) => {
    const r = runIntegral({ ...job, op: 'flux', params: { ...job.params, [name]: T } });
    return r.value && Number.isFinite(r.value.value) ? r.value.value : NaN;
  });
  return { at, flux, emf: emfOf(flux, h) };
}

/** ε = −dΦ/dT eşit aralıklı örneklerden (O(h²)). */
export function emfOf(flux: readonly number[], h: number): number[] {
  const n = flux.length;
  const f = (i: number) => flux[i]!;
  return flux.map((_, i) => {
    if (i === 0) return -(-3 * f(0) + 4 * f(1) - f(2)) / (2 * h);
    if (i === n - 1) return -(3 * f(n - 1) - 4 * f(n - 2) + f(n - 3)) / (2 * h);
    return -(f(i + 1) - f(i - 1)) / (2 * h);
  });
}
