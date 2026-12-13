import type { SurfaceJet, Vec3 } from './geodesic.ts';

/**
 * Eğrilik çizgileri ve asimptotik eğriler: yüzeyin (u, v) düzleminde yönsüz doğru alanlarının
 * integral eğrileri.
 *
 * - Asal yönler: (II − κ I) w = 0, κ₁ ≥ κ₂ (şekil işlecinin özvektörleri). Göbek noktalarında
 *   (κ₁ = κ₂) tanımsız; çizgi orada durur.
 * - Asimptotik yönler: II(w, w) = L a² + 2M ab + N b² = 0, yalnızca K < 0 (M² − LN > 0) iken;
 *   parabolik çizgide (K = 0) iki aile birleşir, çizgi orada durur.
 *
 * Yön alanı işaretsizdir: her adımda bir önceki yönle aynı tarafa çevrilir. Yay uzunluğuyla
 * RK4; çizgiler birbirine yaklaşınca durur (kaba (u, v) ızgarasında doluluk), böylece aile
 * kabaca eşit aralıklı olur.
 */
export type LineFamily = 'k1' | 'k2' | 'a1' | 'a2';

const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: Vec3, b: Vec3): Vec3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];

export interface Forms {
  E: number;
  F: number;
  G: number;
  L: number;
  M: number;
  N: number;
}

/** Birinci ve ikinci temel form (normal r_u × r_v yönünde). */
export function forms(j: Vec3[]): Forms | null {
  const [, ru, rv, ruu, ruv, rvv] = j as [Vec3, Vec3, Vec3, Vec3, Vec3, Vec3];
  const n = cross(ru, rv);
  const len = Math.hypot(...n);
  if (!(len > 1e-12)) return null;
  const nn: Vec3 = [n[0] / len, n[1] / len, n[2] / len];
  return {
    E: dot(ru, ru),
    F: dot(ru, rv),
    G: dot(rv, rv),
    L: dot(ruu, nn),
    M: dot(ruv, nn),
    N: dot(rvv, nn),
  };
}

/** Göbek ve parabolik eşikleri (eğrilik ölçeğine göre). */
const UMBILIC = 1e-4;
const PARABOLIC = 1e-4;

/**
 * Ailenin (u, v) yönü (birim hızlı değil); tanımsızsa null. a1/a2: K < 0 bölgesindeki iki
 * asimptotik aile.
 */
export function familyDirection(f: Forms, family: LineFamily): [number, number] | null {
  const { E, F, G, L, M, N } = f;
  const det = E * G - F * F;
  if (!(det > 0)) return null;
  const scale = Math.max(Math.hypot(L, M, N) / Math.sqrt(Math.max(E, G)), 1e-12);
  if (family === 'k1' || family === 'k2') {
    // κ: det(II − κI) = 0 → det·κ² − (EN − 2FM + GL) κ + (LN − M²) = 0
    const H2 = (E * N - 2 * F * M + G * L) / det; // 2H
    const K = (L * N - M * M) / det;
    const disc = Math.max(0, (H2 * H2) / 4 - K);
    if (Math.sqrt(disc) < UMBILIC * scale) return null;
    const k = H2 / 2 + (family === 'k1' ? 1 : -1) * Math.sqrt(disc);
    // (II − κI) w = 0: iki satırdan normu büyük olanın dik vektörü
    const a = L - k * E;
    const b = M - k * F;
    const c = N - k * G;
    const w1: [number, number] = [-b, a];
    const w2: [number, number] = [c, -b];
    return Math.hypot(...w1) >= Math.hypot(...w2) ? w1 : w2;
  }
  const D = M * M - L * N;
  if (D <= 0) return null;
  const sq = Math.sqrt(D);
  if (sq < PARABOLIC * scale * Math.sqrt(Math.max(E, G))) return null;
  const s = family === 'a1' ? 1 : -1;
  // İki eşdeğer gösterim; aynı kök için normu büyük olanı
  const w1: [number, number] = [-M + s * sq, L];
  const w2: [number, number] = [N, -M - s * sq];
  return Math.hypot(...w1) >= Math.hypot(...w2) ? w1 : w2;
}

export interface LineOptions {
  /** Yay uzunluğu adımı. */
  step: number;
  /** Tek yöndeki en büyük adım sayısı. */
  maxSteps: number;
  inDomain: (u: number, v: number) => boolean;
  inBox: (p: Vec3) => boolean;
  /** Periyodik parametreler [u, v] (yoksa 0). */
  periods?: [number, number];
}

/** (u, v) noktasında ailenin birim hızlı yönü, `prev` ile aynı tarafa çevrilmiş. */
function unitAlong(
  jet: SurfaceJet,
  u: number,
  v: number,
  family: LineFamily,
  prev: Vec3 | null,
): { duv: [number, number]; t: Vec3 } | null {
  const j = jet(u, v);
  if (!j) return null;
  const f = forms(j);
  if (!f) return null;
  const w = familyDirection(f, family);
  if (!w) return null;
  const t: Vec3 = [
    w[0] * j[1]![0] + w[1] * j[2]![0],
    w[0] * j[1]![1] + w[1] * j[2]![1],
    w[0] * j[1]![2] + w[1] * j[2]![2],
  ];
  const len = Math.hypot(...t);
  if (!(len > 0)) return null;
  const sign = prev && dot(prev, t) < 0 ? -1 : 1;
  const k = sign / len;
  return { duv: [w[0] * k, w[1] * k], t: [t[0] * k, t[1] * k, t[2] * k] };
}

const wrap = (x: number, lo: number, p: number) => lo + ((((x - lo) % p) + p) % p);

/**
 * (u₀, v₀)'dan başlayıp `dir` yönünde (+1/−1) ilerleyen çizgi; her kabul edilen adımda `visit`
 * çağrılır, false dönerse çizgi durur (başka çizgiye yaklaştı). Nokta ve (u, v) listesi döner.
 */
export function traceLine(
  jet: SurfaceJet,
  u0: number,
  v0: number,
  family: LineFamily,
  dir: 1 | -1,
  o: LineOptions,
  visit: (u: number, v: number, i: number) => boolean = () => true,
): { points: Vec3[]; uv: [number, number][] } {
  const start = unitAlong(jet, u0, v0, family, null);
  const p0 = jet(u0, v0)?.[0];
  if (!start || !p0) return { points: [], uv: [] };
  let prev: Vec3 = [start.t[0] * dir, start.t[1] * dir, start.t[2] * dir];
  let u = u0;
  let v = v0;
  const points: Vec3[] = [p0];
  const uv: [number, number][] = [[u0, v0]];
  const h = o.step;
  const [pu, pv] = o.periods ?? [0, 0];
  for (let i = 1; i <= o.maxSteps; i++) {
    const k1 = unitAlong(jet, u, v, family, prev);
    if (!k1) break;
    const k2 = unitAlong(jet, u + (h / 2) * k1.duv[0], v + (h / 2) * k1.duv[1], family, k1.t);
    if (!k2) break;
    const k3 = unitAlong(jet, u + (h / 2) * k2.duv[0], v + (h / 2) * k2.duv[1], family, k1.t);
    if (!k3) break;
    const k4 = unitAlong(jet, u + h * k3.duv[0], v + h * k3.duv[1], family, k1.t);
    if (!k4) break;
    let nu = u + (h / 6) * (k1.duv[0] + 2 * k2.duv[0] + 2 * k3.duv[0] + k4.duv[0]);
    let nv = v + (h / 6) * (k1.duv[1] + 2 * k2.duv[1] + 2 * k3.duv[1] + k4.duv[1]);
    if (pu > 0) nu = wrap(nu, u0 - pu / 2, pu);
    if (pv > 0) nv = wrap(nv, v0 - pv / 2, pv);
    const p = jet(nu, nv)?.[0];
    if (!p || !o.inDomain(nu, nv) || !o.inBox(p)) break;
    if (!visit(nu, nv, i)) break;
    u = nu;
    v = nv;
    prev = k1.t;
    points.push(p);
    uv.push([u, v]);
  }
  return { points, uv };
}

export interface FieldLinesOptions extends LineOptions {
  /** (u, v) tanım bölgesi (tohum ızgarası ve doluluk ızgarası için). */
  u: readonly [number, number];
  v: readonly [number, number];
  /** Tohum ızgarası (seeds × seeds). */
  seeds: number;
  /** Doluluk ızgarası: çizgiler arası en küçük aralık ~ 1/cells. */
  cells: number;
}

/**
 * Bir ailenin çizgileri: tohum ızgarasındaki boş hücrelerden iki yöne izlenir; başka bir
 * çizginin hücresine girince (ya da kendi eski hücresine dönünce: kapalı eğri) durur.
 */
export function familyLines(jet: SurfaceJet, family: LineFamily, o: FieldLinesOptions): Vec3[][] {
  const n = o.cells;
  const owner = new Int32Array(n * n).fill(-1);
  const age = new Int32Array(n * n);
  const cell = (u: number, v: number) => {
    const i = Math.min(n - 1, Math.max(0, Math.floor(((u - o.u[0]) / (o.u[1] - o.u[0])) * n)));
    const k = Math.min(n - 1, Math.max(0, Math.floor(((v - o.v[0]) / (o.v[1] - o.v[0])) * n)));
    return i * n + k;
  };
  const lines: Vec3[][] = [];
  let id = 0;
  for (let a = 0; a < o.seeds; a++) {
    for (let b = 0; b < o.seeds; b++) {
      const u0 = o.u[0] + ((a + 0.5) / o.seeds) * (o.u[1] - o.u[0]);
      const v0 = o.v[0] + ((b + 0.5) / o.seeds) * (o.v[1] - o.v[0]);
      if (owner[cell(u0, v0)] !== -1) continue;
      const me = id++;
      // Kendi çizgisinde: son birkaç adımın hücreleri serbest (aynı hücrede ilerleme)
      let stepCount = 0;
      const visit = (u: number, v: number) => {
        stepCount++;
        const c = cell(u, v);
        if (owner[c] === -1) {
          owner[c] = me;
          age[c] = stepCount;
          return true;
        }
        return owner[c] === me && stepCount - age[c]! < 12;
      };
      owner[cell(u0, v0)] = me;
      age[cell(u0, v0)] = 0;
      const fwd = traceLine(jet, u0, v0, family, 1, o, visit);
      stepCount = 1_000_000; // geri yönde ileri yönün hücreleri yasak (başlangıç hücresi hariç)
      age[cell(u0, v0)] = stepCount;
      const back = traceLine(jet, u0, v0, family, -1, o, visit);
      const pts = [...back.points.slice(1).reverse(), ...fwd.points];
      if (pts.length > 2) lines.push(pts);
    }
  }
  return lines;
}
