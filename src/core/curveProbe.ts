import type { Vec3 } from './probe.ts';

/**
 * Uzay eğrisi r(t) üzerinde bir noktanın diferansiyel geometrisi: hız, ivme, Frenet
 * çerçevesi (T, N, B), eğrilik κ, burulma τ, salınım çemberi, ivmenin teğet/normal
 * bileşenleri ve yay uzunluğu.
 *
 * r′ ve r″ ileri yönlü otomatik türevden (2. derece) gelir; r‴ yalnızca τ için gerekir ve
 * r″'nün merkezi farkıyla bulunur (türevi kesin olan fonksiyonun farkı: hata ~h²).
 */

/** t'de r, r′, r″: out = [x, x′, x″, y, y′, y″, z, z′, z″]. */
export type CurveJet = (t: number, out: Float64Array) => void;

export interface CurveProbe {
  kind: 'curve';
  t: number;
  point: Vec3;
  velocity: Vec3;
  acceleration: Vec3;
  speed: number;
  /** Birim teğet; |r′| ≈ 0 ise null. */
  T: Vec3 | null;
  /** Asıl normal ve binormal; κ ≈ 0 ise (doğru parçası gibi) null. */
  N: Vec3 | null;
  B: Vec3 | null;
  curvature: number;
  /** κ ≈ 0 ise NaN. */
  torsion: number;
  /** Salınım çemberi: merkez r + N/κ, yarıçap 1/κ (κ ≈ 0 ise null). */
  osculating: { center: Vec3; radius: number } | null;
  /** a = a_T T + a_N N */
  tangential: number;
  normal: number;
  /** Aralığın başından t'ye yay uzunluğu. */
  arcLength: number;
}

const sub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const scale = (a: Vec3, k: number): Vec3 => [a[0] * k, a[1] * k, a[2] * k];
const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: Vec3, b: Vec3): Vec3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const norm = (a: Vec3) => Math.hypot(...a);

/** Bağıl eşik: |v × a| bundan küçükse eğri yerel olarak doğrudur (κ ≈ 0). */
const STRAIGHT = 1e-9;

function jet(f: CurveJet, t: number, out: Float64Array) {
  f(t, out);
  return {
    r: [out[0]!, out[3]!, out[6]!] as Vec3,
    v: [out[1]!, out[4]!, out[7]!] as Vec3,
    a: [out[2]!, out[5]!, out[8]!] as Vec3,
  };
}

/** `withArc` false ise yay uzunluğu hesaplanmaz (NaN): eğri boyunca çok noktada çağrılırken. */
export function curveProbe(
  f: CurveJet,
  t: number,
  start: number,
  withArc = true,
): CurveProbe | null {
  const out = new Float64Array(9);
  const { r, v, a } = jet(f, t, out);
  if (![...r, ...v, ...a].every(Number.isFinite)) return null;

  const speed = norm(v);
  const va = cross(v, a);
  const vaNorm = norm(va);
  const T = speed > 0 ? scale(v, 1 / speed) : null;
  const straight = !(speed > 0) || vaNorm <= STRAIGHT * speed * Math.max(norm(a), speed);
  const curvature = straight ? 0 : vaNorm / speed ** 3;

  let B: Vec3 | null = null;
  let N: Vec3 | null = null;
  let torsion = NaN;
  let osculating: CurveProbe['osculating'] = null;
  if (!straight && T) {
    B = scale(va, 1 / vaNorm);
    N = cross(B, T);
    // r‴: r″'nün merkezi farkı
    const h = 1e-4 * Math.max(1, Math.abs(t));
    const plus = jet(f, t + h, out).a;
    const minus = jet(f, t - h, out).a;
    const j = scale(sub(plus, minus), 1 / (2 * h));
    torsion = dot(va, j) / vaNorm ** 2;
    const radius = 1 / curvature;
    osculating = {
      center: [r[0] + N[0] * radius, r[1] + N[1] * radius, r[2] + N[2] * radius],
      radius,
    };
  }

  return {
    kind: 'curve',
    t,
    point: r,
    velocity: v,
    acceleration: a,
    speed,
    T,
    N,
    B,
    curvature,
    torsion,
    osculating,
    tangential: speed > 0 ? dot(v, a) / speed : 0,
    normal: speed > 0 ? vaNorm / speed : 0,
    arcLength: withArc ? arcLength(f, start, t) : NaN,
  };
}

/** 5 noktalı Gauss–Legendre düğümleri ve ağırlıkları [−1, 1]'de. */
const GL_X = [0, -0.5384693101056831, 0.5384693101056831, -0.906179845938664, 0.906179845938664];
const GL_W = [
  0.5688888888888889, 0.47862867049936647, 0.47862867049936647, 0.23692688505618908,
  0.23692688505618908,
];

/** ∫ |r′(s)| ds, a'dan b'ye (b < a ise negatif): 64 parçalı Gauss–Legendre. */
export function arcLength(f: CurveJet, a: number, b: number, pieces = 64): number {
  if (a === b) return 0;
  const out = new Float64Array(9);
  const h = (b - a) / pieces;
  let sum = 0;
  for (let i = 0; i < pieces; i++) {
    const mid = a + (i + 0.5) * h;
    for (let k = 0; k < GL_X.length; k++) {
      f(mid + (GL_X[k]! * h) / 2, out);
      const s = Math.hypot(out[1]!, out[4]!, out[7]!);
      if (Number.isFinite(s)) sum += GL_W[k]! * s;
    }
  }
  return (sum * h) / 2;
}
