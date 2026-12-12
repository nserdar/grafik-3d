import { curveProbe, type CurveJet, type CurveProbe } from './curveProbe.ts';
import type { Vec3 } from './probe.ts';

/**
 * Eğri ekstraları (r(t) uzay eğrisi):
 * - evolüt: eğrilik merkezlerinin yolu c = r + N/κ;
 * - tantriks (teğet göstergesi): T(t)'nin birim küredeki izi;
 * - eğrilik tarağı: her noktada −κN yönünde κ ile orantılı diş, uçları birleşik;
 * - salınım küresi: eğriye 3. mertebeden değen küre, merkez r + ρN + (ρ′/τ)B,
 *   yarıçap √(ρ² + (ρ′/τ)²) (ρ = 1/κ, ρ′ = dρ/ds; düzlemsel eğride τ = 0: tanımsız);
 * - Darboux vektörü ω = τT + κB: Frenet çerçevesinin birim yay başına açısal hızı;
 * - κ(t), τ(t) grafiği: parametre boyunca eğrilik ve burulma.
 */
export type CurveExtra = 'evolute' | 'tantrix' | 'comb' | 'sphere' | 'darboux' | 'plot';
export const CURVE_EXTRAS: readonly CurveExtra[] = [
  'evolute',
  'tantrix',
  'comb',
  'sphere',
  'darboux',
  'plot',
];

const add = (a: Vec3, b: Vec3, k = 1): Vec3 => [a[0] + k * b[0], a[1] + k * b[1], a[2] + k * b[2]];

/** Eğri boyunca örnek problar (yay uzunluğu hesaplanmaz). */
export function curveSamples(
  f: CurveJet,
  range: readonly [number, number],
  n: number,
): (CurveProbe | null)[] {
  return Array.from({ length: n + 1 }, (_, i) => {
    const t = range[0] + ((range[1] - range[0]) * i) / n;
    return curveProbe(f, t, range[0], false);
  });
}

/**
 * Evolüt parçaları: κ ≈ 0 (sonsuz uzak merkez) ya da yarıçap `maxRadius`'u aşınca kesilir.
 */
export function evolute(samples: readonly (CurveProbe | null)[], maxRadius: number): Vec3[][] {
  const pieces: Vec3[][] = [];
  let run: Vec3[] = [];
  for (const s of samples) {
    const o = s?.osculating;
    if (o && o.radius <= maxRadius) run.push(o.center);
    else {
      if (run.length > 1) pieces.push(run);
      run = [];
    }
  }
  if (run.length > 1) pieces.push(run);
  return pieces;
}

/** Tantriks: birim teğetler ve t değerleri (tanımsız olanlar atlanır, iz orada kesilir). */
export function tantrix(samples: readonly (CurveProbe | null)[]): { T: Vec3[]; t: number[] }[] {
  const pieces: { T: Vec3[]; t: number[] }[] = [];
  let run: { T: Vec3[]; t: number[] } = { T: [], t: [] };
  const flush = () => {
    if (run.T.length > 1) pieces.push(run);
    run = { T: [], t: [] };
  };
  for (const s of samples) {
    if (s?.T) {
      run.T.push(s.T);
      run.t.push(s.t);
    } else flush();
  }
  flush();
  return pieces;
}

/**
 * Eğrilik tarağı: diş tabanı r, ucu r − (κ / κ_maks)·`length`·N (eğrilik merkezinin ters
 * yönünde). κ ≈ 0 olan yerde diş boyu 0.
 */
export function curvatureComb(
  samples: readonly (CurveProbe | null)[],
  length: number,
): { base: Vec3; tip: Vec3 }[] {
  const kmax = Math.max(
    0,
    ...samples.map((s) => (s && Number.isFinite(s.curvature) ? s.curvature : 0)),
  );
  return samples.flatMap((s) => {
    if (!s) return [];
    const k = kmax > 0 && s.N ? s.curvature / kmax : 0;
    return [{ base: s.point, tip: s.N ? add(s.point, s.N, -k * length) : s.point }];
  });
}

/** Darboux vektörü ω = τT + κB; çerçeve tanımsızsa null. */
export function darboux(p: CurveProbe): Vec3 | null {
  if (!p.T || !p.B || !Number.isFinite(p.torsion)) return null;
  return add(add([0, 0, 0], p.T, p.torsion), p.B, p.curvature);
}

/**
 * Salınım küresi. ρ′ = dρ/ds, κ'nın t'ye göre merkezi farkı ve |r′| ile. Düzlemsel noktada
 * (τ ≈ 0) küre sonsuz büyür: null.
 */
export function osculatingSphere(
  f: CurveJet,
  p: CurveProbe,
  start: number,
): { center: Vec3; radius: number } | null {
  if (!p.osculating || !p.N || !p.B || !Number.isFinite(p.torsion)) return null;
  const rho = 1 / p.curvature;
  if (Math.abs(p.torsion) * rho < 1e-9) return null;
  const h = 1e-4 * (1 + Math.abs(p.t));
  const a = curveProbe(f, p.t - h, start, false);
  const b = curveProbe(f, p.t + h, start, false);
  if (!a || !b || !(a.curvature > 0) || !(b.curvature > 0) || !(p.speed > 0)) return null;
  const drhoDs = (1 / b.curvature - 1 / a.curvature) / (2 * h) / p.speed;
  const sigma = drhoDs / p.torsion;
  return {
    center: add(add(p.point, p.N, rho), p.B, sigma),
    radius: Math.hypot(rho, sigma),
  };
}
