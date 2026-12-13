/**
 * Jeodezikler: parametreli yüzeyde (u, v) düzleminde jeodezik denklemi
 *   ü^k + Γ^k_ij u̇^i u̇^j = 0
 * Dormand–Prince RK45 (uyarlamalı adım) ile çözülür. Christoffel sembolleri r'nin birinci ve
 * ikinci türevlerinden (dual sayılarla kesin): [E F; F G] [Γ¹_ij; Γ²_ij] = [r_ij·r_u; r_ij·r_v].
 *
 * Kesin çözümde hız |r′| sabittir: sayısal hız sapması doğruluk göstergesidir. Dönel yüzeyde
 * (z ekseni etrafında) Clairaut integrali L_z = (r × T)_z = ρ cos ψ jeodezik boyunca sabittir.
 */
export type Vec3 = [number, number, number];

/** r ve türevleri: [r, r_u, r_v, r_uu, r_uv, r_vv]. */
export type SurfaceJet = (u: number, v: number) => Vec3[] | null;

const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const lin = (a: number, x: Vec3, b: number, y: Vec3): Vec3 => [
  a * x[0] + b * y[0],
  a * x[1] + b * y[1],
  a * x[2] + b * y[2],
];

/** Metrik ve Christoffel sembolleri: Γ[k][ij], ij ∈ {uu, uv, vv}. */
export function christoffel(
  j: Vec3[],
): { E: number; F: number; G: number; G1: Vec3; G2: Vec3 } | null {
  const [, ru, rv, ruu, ruv, rvv] = j as [Vec3, Vec3, Vec3, Vec3, Vec3, Vec3];
  const E = dot(ru, ru);
  const F = dot(ru, rv);
  const G = dot(rv, rv);
  const det = E * G - F * F;
  if (!(det > 1e-14 * (E * G || 1))) return null;
  const solve = (r: Vec3): [number, number] => {
    const a = dot(r, ru);
    const b = dot(r, rv);
    return [(G * a - F * b) / det, (E * b - F * a) / det];
  };
  const [g1uu, g2uu] = solve(ruu);
  const [g1uv, g2uv] = solve(ruv);
  const [g1vv, g2vv] = solve(rvv);
  return { E, F, G, G1: [g1uu, g1uv, g1vv], G2: [g2uu, g2uv, g2vv] };
}

/** Durum (u, v, u′, v′) için türev. */
function rhs(jet: SurfaceJet, s: number[]): number[] | null {
  const j = jet(s[0]!, s[1]!);
  if (!j) return null;
  const c = christoffel(j);
  if (!c) return null;
  const [du, dv] = [s[2]!, s[3]!];
  const q = [du * du, 2 * du * dv, dv * dv];
  return [
    du,
    dv,
    -(c.G1[0] * q[0]! + c.G1[1] * q[1]! + c.G1[2] * q[2]!),
    -(c.G2[0] * q[0]! + c.G2[1] * q[1]! + c.G2[2] * q[2]!),
  ];
}

/** (u′, v′) yönünde birim hızlı teğet: |r_u u′ + r_v v′| = 1. */
export function unitDirection(
  jet: SurfaceJet,
  u: number,
  v: number,
  du: number,
  dv: number,
): [number, number] | null {
  const j = jet(u, v);
  if (!j) return null;
  const w = lin(du, j[1]!, dv, j[2]!);
  const n = Math.hypot(...w);
  return n > 0 ? [du / n, dv / n] : null;
}

/**
 * Teğet düzlemde r_u'dan φ açısındaki birim yön (metrikte açı, parametre düzleminde değil):
 * e₁ = r_u/|r_u|, e₂ = Gram–Schmidt ile r_v'den; w = cos φ e₁ + sin φ e₂ → (u′, v′).
 */
export function tangentAngleDirection(
  jet: SurfaceJet,
  u: number,
  v: number,
  phi: number,
): [number, number] | null {
  const j = jet(u, v);
  if (!j) return null;
  const c = christoffel(j);
  if (!c) return null;
  const ru = j[1]!;
  const rv = j[2]!;
  const e1 = lin(1 / Math.sqrt(c.E), ru, 0, ru);
  const p = lin(1, rv, -dot(rv, e1), e1);
  const e2 = lin(1 / Math.hypot(...p), p, 0, p);
  const w = lin(Math.cos(phi), e1, Math.sin(phi), e2);
  // [E F; F G](a, b) = (w·r_u, w·r_v)
  const a0 = dot(w, ru);
  const b0 = dot(w, rv);
  const det = c.E * c.G - c.F * c.F;
  return [(c.G * a0 - c.F * b0) / det, (c.E * b0 - c.F * a0) / det];
}

export interface GeodesicOptions {
  /** Hedef yay uzunluğu. */
  length: number;
  /** (u, v) tanım bölgesinde mi (dışarı çıkınca durur)? */
  inDomain: (u: number, v: number) => boolean;
  /** Nokta çizim kutusunda mı (dışarı çıkınca durur)? */
  inBox: (p: Vec3) => boolean;
  /** Periyodik parametreler: [u periyodu, v periyodu] (yoksa 0). */
  periods?: [number, number];
  tolerance?: number;
  maxSteps?: number;
}

export interface Geodesic {
  points: Vec3[];
  uv: [number, number][];
  /** Ulaşılan yay uzunluğu (≤ length). */
  arc: number;
  /** En büyük göreli hız sapması max |‖r′‖ − 1|. */
  drift: number;
  /** Clairaut L_z = (r × T)_z başta ve sonda. */
  clairaut: [number, number];
  /** Neden durdu: uzunluk tamam, bölge/kutu dışı, tekillik. */
  stop: 'length' | 'domain' | 'singular';
}

// Dormand–Prince 5(4) katsayıları
const A = [
  [],
  [1 / 5],
  [3 / 40, 9 / 40],
  [44 / 45, -56 / 15, 32 / 9],
  [19372 / 6561, -25360 / 2187, 64448 / 6561, -212 / 729],
  [9017 / 3168, -355 / 33, 46732 / 5247, 49 / 176, -5103 / 18656],
  [35 / 384, 0, 500 / 1113, 125 / 192, -2187 / 6784, 11 / 84],
];
const B5 = [35 / 384, 0, 500 / 1113, 125 / 192, -2187 / 6784, 11 / 84, 0];
const B4 = [5179 / 57600, 0, 7571 / 16695, 393 / 640, -92097 / 339200, 187 / 2100, 1 / 40];

const position = (jet: SurfaceJet, u: number, v: number) => jet(u, v)?.[0] ?? null;
const speedAt = (jet: SurfaceJet, s: number[]) => {
  const j = jet(s[0]!, s[1]!);
  return j ? Math.hypot(...lin(s[2]!, j[1]!, s[3]!, j[2]!)) : NaN;
};
const clairautAt = (jet: SurfaceJet, s: number[]) => {
  const j = jet(s[0]!, s[1]!);
  if (!j) return NaN;
  const r = j[0]!;
  const t = lin(s[2]!, j[1]!, s[3]!, j[2]!);
  const n = Math.hypot(...t);
  return (r[0] * t[1] - r[1] * t[0]) / n;
};

/**
 * (u₀, v₀)'dan (u′, v′) yönünde jeodezik atışı: yön birim hıza ölçeklenir, böylece parametre
 * yay uzunluğudur. Uyarlamalı adım; nokta listesi her kabul edilen adımda.
 */
export function shootGeodesic(
  jet: SurfaceJet,
  u0: number,
  v0: number,
  du: number,
  dv: number,
  o: GeodesicOptions,
): Geodesic | null {
  const dir = unitDirection(jet, u0, v0, du, dv);
  const p0 = position(jet, u0, v0);
  if (!dir || !p0) return null;
  const tol = o.tolerance ?? 1e-8;
  const maxSteps = o.maxSteps ?? 4000;
  const [pu, pv] = o.periods ?? [0, 0];
  let s = [u0, v0, dir[0], dir[1]];
  let arc = 0;
  let h = o.length / 100;
  const points: Vec3[] = [p0];
  const uv: [number, number][] = [[u0, v0]];
  let drift = 0;
  const c0 = clairautAt(jet, s);
  let stop: Geodesic['stop'] = 'length';

  // Çizim için en büyük adım: çok uzun adımlarda kırık çizgi köşeli görünür
  const hmax = o.length / 200;
  for (let n = 0; n < maxSteps && arc < o.length - 1e-12; n++) {
    h = Math.min(h, hmax, o.length - arc);
    const k: number[][] = [];
    let ok = true;
    for (let i = 0; i < 7; i++) {
      const si = s.map(
        (x, d) => x + h * A[i]!.reduce((acc: number, a, m) => acc + a * k[m]![d]!, 0),
      );
      const f = rhs(jet, si);
      if (!f || !f.every(Number.isFinite)) {
        ok = false;
        break;
      }
      k.push(f);
    }
    if (!ok) {
      if (h < 1e-10 * o.length) {
        stop = 'singular';
        break;
      }
      h /= 4;
      continue;
    }
    const y5 = s.map((x, d) => x + h * B5.reduce((acc, b, m) => acc + b * k[m]![d]!, 0));
    const y4 = s.map((x, d) => x + h * B4.reduce((acc, b, m) => acc + b * k[m]![d]!, 0));
    const err = Math.max(...y5.map((v, d) => Math.abs(v - y4[d]!) / (1 + Math.abs(v))));
    if (err > tol && h > 1e-10 * o.length) {
      h *= Math.max(0.2, 0.9 * (tol / err) ** 0.2);
      continue;
    }
    // Periyodik parametre: aralığa geri sar (kapalı yüzey: küre, tor)
    if (pu > 0) y5[0] = wrap(y5[0]!, u0 - pu / 2, pu);
    if (pv > 0) y5[1] = wrap(y5[1]!, v0 - pv / 2, pv);
    const p = position(jet, y5[0]!, y5[1]!);
    if (!p || !o.inDomain(y5[0]!, y5[1]!) || !o.inBox(p)) {
      stop = 'domain';
      break;
    }
    s = y5;
    arc += h;
    points.push(p);
    uv.push([s[0]!, s[1]!]);
    drift = Math.max(drift, Math.abs(speedAt(jet, s) - 1));
    h *= Math.min(4, 0.9 * (tol / Math.max(err, 1e-300)) ** 0.2);
  }
  return { points, uv, arc, drift, clairaut: [c0, clairautAt(jet, s)], stop };
}

const wrap = (x: number, lo: number, p: number) => lo + ((((x - lo) % p) + p) % p);

/**
 * Jeodezik çemberler: başlangıçtan `count` eşit metrik açıyla jeodezikler (yelpaze), her birinin
 * `radii` yay uzunluğundaki noktaları birleştirilir. Kısa kalan (kutudan çıkan) jeodezikte o
 * yarıçap için nokta yok (çember orada kesilir).
 */
export function geodesicCircles(
  jet: SurfaceJet,
  u0: number,
  v0: number,
  radii: readonly number[],
  count: number,
  o: Omit<GeodesicOptions, 'length'>,
): { spokes: Vec3[][]; circles: (Vec3 | null)[][] } {
  const R = Math.max(...radii);
  const spokes: Vec3[][] = [];
  const circles: (Vec3 | null)[][] = radii.map(() => []);
  for (let i = 0; i < count; i++) {
    const phi = (2 * Math.PI * i) / count;
    const d = tangentAngleDirection(jet, u0, v0, phi);
    const g = d && shootGeodesic(jet, u0, v0, d[0], d[1], { ...o, length: R });
    spokes.push(g?.points ?? []);
    radii.forEach((r, k) => circles[k]!.push(g ? pointAtArc(g, r) : null));
  }
  return { spokes, circles };
}

/**
 * Jeodezikte yay uzunluğu `r` olan nokta (ardışık noktalar arasında kirişle; periyodik
 * parametre sarılmasından etkilenmez); ulaşılmadıysa null.
 */
function pointAtArc(g: Geodesic, r: number): Vec3 | null {
  if (r > g.arc + 1e-9) return null;
  let acc = 0;
  for (let i = 1; i < g.points.length; i++) {
    const a = g.points[i - 1]!;
    const b = g.points[i]!;
    const d = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    if (acc + d >= r || i === g.points.length - 1) {
      const t = d > 0 ? Math.min(1, (r - acc) / d) : 0;
      return lin(1 - t, a, t, b);
    }
    acc += d;
  }
  return g.points[0] ?? null;
}

export interface Connection {
  geodesic: Geodesic;
  /** Newton adımı sayısı (en iyi tahminde). */
  iterations: number;
  /** Uç noktanın B'ye (u, v) uzaklığı. */
  residual: number;
}

/** Periyodik parametrede farkı (−p/2, p/2] aralığına sarar. */
const wrapDiff = (d: number, p: number) => (p > 0 ? d - p * Math.round(d / p) : d);

/**
 * İki nokta arası jeodezik (sınır değer problemi), atış yöntemiyle: A'dan (u, v) düzleminde α
 * açısıyla çıkan, s uzunluklu jeodeziğin ucu B'ye denk gelene kadar (α, s) Newton ile düzeltilir
 * (Jacobian sonlu farkla, adım yarılayan çizgi araması). Birkaç başlangıç tahmini (düz çizgi
 * yönü ± sapma; periyodikte öbür yoldan) denenir, yakınsayanların en kısası döner. Jeodezik
 * tek değildir (kürede iki yay, torda birçok): en kısa bulunanı yerel bir minimumdur, küresel
 * en kısa olduğu garanti değildir.
 */
export function connectGeodesic(
  jet: SurfaceJet,
  a: readonly [number, number],
  b: readonly [number, number],
  o: Omit<GeodesicOptions, 'length'> & { grid?: GridDomain },
): Connection | null {
  const [pu, pv] = o.periods ?? [0, 0];
  const pA = position(jet, a[0], a[1]);
  const pB = position(jet, b[0], b[1]);
  if (!pA || !pB) return null;
  const chord = Math.hypot(pB[0] - pA[0], pB[1] - pA[1], pB[2] - pA[2]);
  if (chord === 0) return null;
  const tol = 1e-9 * Math.max(1, chord);
  const shootOpts = { ...o, tolerance: 1e-10, maxSteps: 20000 };

  const shot = (alpha: number, s: number) => {
    if (!(s > 0)) return null;
    const g = shootGeodesic(jet, a[0], a[1], Math.cos(alpha), Math.sin(alpha), {
      ...shootOpts,
      length: s,
    });
    if (!g || g.stop !== 'length') return null;
    const [eu, ev] = g.uv[g.uv.length - 1]!;
    return { g, r: [wrapDiff(eu - b[0], pu), wrapDiff(ev - b[1], pv)] as [number, number] };
  };
  const norm = (r: [number, number]) => Math.hypot(r[0], r[1]);

  // Düz (u, v) doğrusu boyunca 3B uzunluk: s için başlangıç tahmini
  const guessLength = (du: number, dv: number) => {
    let len = 0;
    let prev = pA;
    for (let i = 1; i <= 24; i++) {
      const p = position(jet, a[0] + (du * i) / 24, a[1] + (dv * i) / 24);
      if (!p) return chord;
      len += Math.hypot(p[0] - prev[0], p[1] - prev[1], p[2] - prev[2]);
      prev = p;
    }
    return len;
  };
  const du0 = wrapDiff(b[0] - a[0], pu);
  const dv0 = wrapDiff(b[1] - a[1], pv);
  // Önce ızgarada en kısa kesikli yol (rotayı seçer: torda hangi yandan dolanacağı), sonra
  // yedek olarak düz (u, v) doğrusu ve öbür periyodik yollar.
  const guesses: [number, number][] = [];
  const graph = o.grid ? gridPathGuess(jet, a, b, o.grid, o) : null;
  if (graph) guesses.push(graph);
  const routes: [number, number][] = [[du0, dv0]];
  if (pu > 0) routes.push([du0 - Math.sign(du0 || 1) * pu, dv0]);
  if (pv > 0) routes.push([du0, dv0 - Math.sign(dv0 || 1) * pv]);
  for (const [du, dv] of routes) {
    const alpha = Math.atan2(dv, du);
    const s = guessLength(du, dv);
    for (const off of [0, 0.25, -0.25, 0.6, -0.6]) guesses.push([alpha + off, s]);
  }

  let best: Connection | null = null;
  for (const [alpha0, s0] of guesses) {
    let alpha = alpha0;
    let s = s0;
    let cur = shot(alpha, s);
    if (!cur) continue;
    let it = 0;
    for (; it < 40 && norm(cur.r) > tol; it++) {
      const ha = 1e-6;
      const hs = 1e-6 * s;
      const fa = shot(alpha + ha, s);
      const fs = shot(alpha, s + hs);
      if (!fa || !fs) break;
      const J = [
        [(fa.r[0] - cur.r[0]) / ha, (fs.r[0] - cur.r[0]) / hs],
        [(fa.r[1] - cur.r[1]) / ha, (fs.r[1] - cur.r[1]) / hs],
      ];
      const det = J[0]![0]! * J[1]![1]! - J[0]![1]! * J[1]![0]!;
      if (!(Math.abs(det) > 1e-300)) break;
      const dA = (J[1]![1]! * cur.r[0] - J[0]![1]! * cur.r[1]) / det;
      const dS = (J[0]![0]! * cur.r[1] - J[1]![0]! * cur.r[0]) / det;
      // Adım yarılama: kalıntı azalmıyorsa (ya da jeodezik bölgeden çıkıyorsa) küçült
      let lambda = 1;
      let next = null;
      while (lambda > 1e-4) {
        const cand = shot(alpha - lambda * dA, s - lambda * dS);
        if (cand && norm(cand.r) < norm(cur.r)) {
          next = cand;
          break;
        }
        lambda /= 2;
      }
      if (!next) break;
      alpha -= lambda * dA;
      s -= lambda * dS;
      cur = next;
    }
    const residual = norm(cur.r);
    if (residual > 1e-6 * Math.max(1, chord)) continue;
    if (!best || cur.g.arc < best.geodesic.arc - 1e-9) {
      best = { geodesic: cur.g, iterations: it, residual };
    }
    // Izgara tahmini yakınsadıysa yedeklere gerek yok (rota zaten en kısa kesikli yoldan)
    if (graph && alpha0 === graph[0] && s0 === graph[1]) break;
  }
  return best;
}

/** Izgara tahmini için (u, v) tanım bölgesi. */
export interface GridDomain {
  u: readonly [number, number];
  v: readonly [number, number];
  /** Kenar başına düğüm. */
  n?: number;
}

/** 16 komşu (8 + at hamlesi): kesikli yolun açı yanlılığı ~%3'e iner. */
const NEIGHBORS: [number, number][] = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
  [1, 1],
  [1, -1],
  [-1, 1],
  [-1, -1],
  [2, 1],
  [2, -1],
  [-2, 1],
  [-2, -1],
  [1, 2],
  [1, -2],
  [-1, 2],
  [-1, -2],
];

/**
 * (u, v) ızgarasında yüzeydeki kiriş uzunluklarıyla Dijkstra: A'dan B'ye en kısa kesikli yol.
 * Dönen tahmin: yolun ilk parçalarından çıkış açısı α ve yol uzunluğu s. Periyodik
 * parametrelerde ızgara sarılır; tanımsız ya da kutu dışı düğümler kapalıdır.
 */
function gridPathGuess(
  jet: SurfaceJet,
  a: readonly [number, number],
  b: readonly [number, number],
  d: GridDomain,
  o: Omit<GeodesicOptions, 'length'>,
): [number, number] | null {
  const n = d.n ?? 48;
  const [pu, pv] = o.periods ?? [0, 0];
  // Periyodikte son düğüm ilkiyle aynı olduğundan n aralık, değilse n − 1
  const hu = (d.u[1] - d.u[0]) / (pu > 0 ? n : n - 1);
  const hv = (d.v[1] - d.v[0]) / (pv > 0 ? n : n - 1);
  const pos: (Vec3 | null)[] = new Array(n * n);
  for (let i = 0; i < n; i++) {
    for (let k = 0; k < n; k++) {
      const p = position(jet, d.u[0] + i * hu, d.v[0] + k * hv);
      pos[i * n + k] = p && o.inBox(p) ? p : null;
    }
  }
  const node = (u: number, v: number) => {
    let i = Math.round((u - d.u[0]) / hu);
    let k = Math.round((v - d.v[0]) / hv);
    i = pu > 0 ? ((i % n) + n) % n : Math.min(n - 1, Math.max(0, i));
    k = pv > 0 ? ((k % n) + n) % n : Math.min(n - 1, Math.max(0, k));
    return i * n + k;
  };
  const src = node(a[0], a[1]);
  const dst = node(b[0], b[1]);
  if (!pos[src] || !pos[dst] || src === dst) return null;
  const dist = new Float64Array(n * n).fill(Infinity);
  const prev = new Int32Array(n * n).fill(-1);
  const done = new Uint8Array(n * n);
  dist[src] = 0;
  // İkili yığın
  const heap: number[] = [src];
  const key = (x: number) => dist[x]!;
  const push = (x: number) => {
    heap.push(x);
    let c = heap.length - 1;
    while (c > 0) {
      const p = (c - 1) >> 1;
      if (key(heap[p]!) <= key(heap[c]!)) break;
      [heap[p], heap[c]] = [heap[c]!, heap[p]!];
      c = p;
    }
  };
  const pop = () => {
    const top = heap[0]!;
    const last = heap.pop()!;
    if (heap.length) {
      heap[0] = last;
      let c = 0;
      for (;;) {
        const l = 2 * c + 1;
        const r = l + 1;
        let m = c;
        if (l < heap.length && key(heap[l]!) < key(heap[m]!)) m = l;
        if (r < heap.length && key(heap[r]!) < key(heap[m]!)) m = r;
        if (m === c) break;
        [heap[m], heap[c]] = [heap[c]!, heap[m]!];
        c = m;
      }
    }
    return top;
  };
  while (heap.length) {
    const x = pop();
    if (done[x]) continue;
    done[x] = 1;
    if (x === dst) break;
    const i = Math.floor(x / n);
    const k = x % n;
    const px = pos[x]!;
    for (const [di, dk] of NEIGHBORS) {
      let ii = i + di;
      let kk = k + dk;
      if (pu > 0) ii = (ii + n) % n;
      else if (ii < 0 || ii >= n) continue;
      if (pv > 0) kk = (kk + n) % n;
      else if (kk < 0 || kk >= n) continue;
      const y = ii * n + kk;
      const py = pos[y];
      if (!py || done[y]) continue;
      // Uzun kenarda kiriş yüzeyi keser: orta noktadan iki parça
      const mid = position(jet, d.u[0] + (i + di / 2) * hu, d.v[0] + (k + dk / 2) * hv);
      if (!mid) continue;
      const w =
        Math.hypot(mid[0] - px[0], mid[1] - px[1], mid[2] - px[2]) +
        Math.hypot(py[0] - mid[0], py[1] - mid[1], py[2] - mid[2]);
      if (dist[x]! + w < dist[y]!) {
        dist[y] = dist[x]! + w;
        prev[y] = x;
        push(y);
      }
    }
  }
  if (!Number.isFinite(dist[dst]!)) return null;
  const path: number[] = [];
  for (let x = dst; x !== -1; x = prev[x]!) path.push(x);
  path.reverse();
  // Çıkış yönü: A'dan yolun birkaç düğüm ötesine (u, v) farkı (periyodik sarılmış)
  const ahead = path[Math.min(path.length - 1, 3)]!;
  const tu = d.u[0] + Math.floor(ahead / n) * hu;
  const tv = d.v[0] + (ahead % n) * hv;
  const du = wrapDiff(tu - a[0], pu);
  const dv = wrapDiff(tv - a[1], pv);
  if (du === 0 && dv === 0) return null;
  return [Math.atan2(dv, du), dist[dst]!];
}
