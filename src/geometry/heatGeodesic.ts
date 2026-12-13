/**
 * Ağ üzerinde jeodezik uzaklık — ısı yöntemi (Crane, Weischedel, Wardetzky 2013):
 *   1. (A + t L) u = δ_kaynak, t = m h² (h ortalama kenar uzunluğu): kısa süreli ısı akışı
 *   2. X = −∇u / |∇u| (üçgen başına birim alan)
 *   3. L φ = −∇·X (Poisson) ve φ'yi kaynakta 0 olacak şekilde kaydır
 * L kotanjant Laplasyeni (pozitif yarı tanımlı işaret), A kütle matrisi (köşe başına alanın 1/3'ü).
 * Ayrık köşeli ağlar (marching cubes) önce kaynaklanır. Sistemler Jacobi önkoşullu eşlenik
 * gradyanla çözülür; Poisson tekil olduğundan küçük bir εA eklenir. Kaynağın bileşenine
 * ulaşmayan köşeler NaN. Sınırda Neumann koşulu (yöntemin basit biçimi; sınıra yakın uzaklık
 * hafifçe bükülebilir). Sınırlı ağda kaynak sınırda değilse Neumann ve Dirichlet ısı
 * çözümlerinin ortalaması alınır.
 */
import { niceStep } from '../core/ticks.ts';
import { extent, weld } from '../export/meshOps.ts';
import { viridis } from './field.ts';
import { pointMesh } from './markers.ts';
import type { MeshData } from './mesh.ts';
import { srgbToLinear, UNDEFINED_GRAY } from './sliceMap.ts';

type V3 = [number, number, number];

export interface HeatDistance {
  /** Özgün köşe başına uzaklık (ulaşılmayan: NaN). */
  distance: Float64Array;
  max: number;
  /** Kaynağa en yakın köşe (kaynaklanmış ağda). */
  source: V3;
  /** CG yinelemeleri (ısı, Poisson). */
  iterations: [number, number];
}

/** Simetrik seyrek matris (CSR, köşegen ayrı). */
interface Sparse {
  diag: Float64Array;
  start: Uint32Array;
  col: Uint32Array;
  val: Float64Array;
}

function multiplyInto(M: Sparse, x: Float64Array, out: Float64Array) {
  const n = M.diag.length;
  for (let i = 0; i < n; i++) {
    let s = M.diag[i]! * x[i]!;
    for (let k = M.start[i]!; k < M.start[i + 1]!; k++) s += M.val[k]! * x[M.col[k]!]!;
    out[i] = s;
  }
}

/** Jacobi önkoşullu CG; dönen: yineleme sayısı. */
export function conjugateGradient(
  M: Sparse,
  b: Float64Array,
  x: Float64Array,
  tolerance = 1e-10,
  maxIterations = 5000,
): number {
  const n = b.length;
  const r = new Float64Array(n);
  const z = new Float64Array(n);
  const p = new Float64Array(n);
  const q = new Float64Array(n);
  multiplyInto(M, x, q);
  let bnorm = 0;
  for (let i = 0; i < n; i++) {
    r[i] = b[i]! - q[i]!;
    bnorm += b[i]! * b[i]!;
  }
  bnorm = Math.sqrt(bnorm) || 1;
  let rz = 0;
  for (let i = 0; i < n; i++) {
    z[i] = r[i]! / M.diag[i]!;
    p[i] = z[i]!;
    rz += r[i]! * z[i]!;
  }
  let it = 0;
  for (; it < maxIterations; it++) {
    let rn = 0;
    for (let i = 0; i < n; i++) rn += r[i]! * r[i]!;
    if (Math.sqrt(rn) <= tolerance * bnorm) break;
    multiplyInto(M, p, q);
    let pq = 0;
    for (let i = 0; i < n; i++) pq += p[i]! * q[i]!;
    if (!(Math.abs(pq) > 0)) break;
    const alpha = rz / pq;
    let next = 0;
    for (let i = 0; i < n; i++) {
      x[i]! += alpha * p[i]!;
      r[i]! -= alpha * q[i]!;
      z[i] = r[i]! / M.diag[i]!;
      next += r[i]! * z[i]!;
    }
    const beta = next / rz;
    rz = next;
    for (let i = 0; i < n; i++) p[i] = z[i]! + beta * p[i]!;
  }
  return it;
}

/** exp(−DECAY) ≈ 1e-9: CG göreli toleransı (1e-12) bunun epey altında. */
const DECAY = 20;

function edgeDistances(P: Float64Array, start: Uint32Array, col: Uint32Array, src: number) {
  const n = start.length - 1;
  const dist = new Float64Array(n).fill(Infinity);
  dist[src] = 0;
  // İkili yığın
  const heap: [number, number][] = [[0, src]];
  const push = (e: [number, number]) => {
    heap.push(e);
    let i = heap.length - 1;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (heap[p]![0] <= heap[i]![0]) break;
      [heap[p], heap[i]] = [heap[i]!, heap[p]!];
      i = p;
    }
  };
  const pop = () => {
    const top = heap[0]!;
    const last = heap.pop()!;
    if (heap.length) {
      heap[0] = last;
      let i = 0;
      for (;;) {
        const l = 2 * i + 1;
        const r = l + 1;
        let m = i;
        if (l < heap.length && heap[l]![0] < heap[m]![0]) m = l;
        if (r < heap.length && heap[r]![0] < heap[m]![0]) m = r;
        if (m === i) break;
        [heap[m], heap[i]] = [heap[i]!, heap[m]!];
        i = m;
      }
    }
    return top;
  };
  while (heap.length) {
    const [d, i] = pop();
    if (d > dist[i]!) continue;
    for (let k = start[i]!; k < start[i + 1]!; k++) {
      const j = col[k]!;
      const nd =
        d +
        Math.hypot(
          P[3 * j]! - P[3 * i]!,
          P[3 * j + 1]! - P[3 * i + 1]!,
          P[3 * j + 2]! - P[3 * i + 2]!,
        );
      if (nd < dist[j]!) {
        dist[j] = nd;
        push([nd, j]);
      }
    }
  }
  return dist;
}

export function heatDistance(
  positions: Float32Array,
  indices: Uint32Array,
  from: V3,
  m = 1,
): HeatDistance | null {
  if (indices.length < 3) return null;
  const { min, max } = extent(positions);
  const diag = Math.hypot(max[0] - min[0], max[1] - min[1], max[2] - min[2]);
  const welded = weld(positions, Math.max(diag * 1e-6, 1e-9));
  const P = welded.vertices;
  const map = welded.indices;
  const n = P.length / 3;

  // Üçgenler (yozlaşanlar atlanır), köşe kotanjantları
  const tris: number[] = [];
  const cots: number[] = [];
  const areas: number[] = [];
  const area = new Float64Array(n);
  let edgeSum = 0;
  let edgeCount = 0;
  const vec = (a: number, b: number): V3 => [
    P[3 * b]! - P[3 * a]!,
    P[3 * b + 1]! - P[3 * a + 1]!,
    P[3 * b + 2]! - P[3 * a + 2]!,
  ];
  for (let t = 0; t < indices.length; t += 3) {
    const v = [map[indices[t]!]!, map[indices[t + 1]!]!, map[indices[t + 2]!]!];
    if (v[0] === v[1] || v[1] === v[2] || v[0] === v[2]) continue;
    const e1 = vec(v[0]!, v[1]!);
    const e2 = vec(v[0]!, v[2]!);
    const c: V3 = [
      e1[1] * e2[2] - e1[2] * e2[1],
      e1[2] * e2[0] - e1[0] * e2[2],
      e1[0] * e2[1] - e1[1] * e2[0],
    ];
    const A2 = Math.hypot(...c);
    if (A2 < 1e-14 * diag * diag) continue;
    tris.push(v[0]!, v[1]!, v[2]!);
    areas.push(A2 / 2);
    for (let k = 0; k < 3; k++) {
      const i = v[k]!;
      const j = v[(k + 1) % 3]!;
      const l = v[(k + 2) % 3]!;
      const a = vec(i, j);
      const b = vec(i, l);
      // köşe i'deki açının kotanjantı: (a·b)/|a×b|
      cots.push((a[0] * b[0] + a[1] * b[1] + a[2] * b[2]) / A2);
      area[i]! += A2 / 6;
      edgeSum += Math.hypot(...a);
      edgeCount++;
    }
  }
  if (tris.length === 0) return null;

  // Kotanjant ağırlıkları: w_jl += cot(i)/2 (i'nin karşısındaki kenar)
  const weights = new Map<number, number>();
  const edgeFaces = new Map<number, number>();
  const addW = (a: number, b: number, w: number) => {
    const key = a < b ? a * n + b : b * n + a;
    weights.set(key, (weights.get(key) ?? 0) + w);
    edgeFaces.set(key, (edgeFaces.get(key) ?? 0) + 1);
  };
  for (let f = 0; f < tris.length / 3; f++)
    for (let k = 0; k < 3; k++)
      addW(tris[3 * f + ((k + 1) % 3)]!, tris[3 * f + ((k + 2) % 3)]!, cots[3 * f + k]! / 2);

  // CSR komşuluk
  const degree = new Uint32Array(n + 1);
  for (const key of weights.keys()) {
    degree[Math.floor(key / n)]!++;
    degree[key % n]!++;
  }
  const start = new Uint32Array(n + 1);
  for (let i = 0; i < n; i++) start[i + 1] = start[i]! + degree[i]!;
  const fill = start.slice(0, n);
  const col = new Uint32Array(start[n]!);
  const wv = new Float64Array(start[n]!);
  const Ldiag = new Float64Array(n);
  for (const [key, w] of weights) {
    const a = Math.floor(key / n);
    const b = key % n;
    col[fill[a]!] = b;
    wv[fill[a]!++] = w;
    col[fill[b]!] = a;
    wv[fill[b]!++] = w;
    Ldiag[a]! += w;
    Ldiag[b]! += w;
  }

  // Kaynak: en yakın köşe
  let src = 0;
  let best = Infinity;
  for (let i = 0; i < n; i++) {
    const d =
      (P[3 * i]! - from[0]) ** 2 + (P[3 * i + 1]! - from[1]) ** 2 + (P[3 * i + 2]! - from[2]) ** 2;
    if (d < best && area[i]! > 0) {
      best = d;
      src = i;
    }
  }

  // Bileşen: kaynaktan erişilebilen köşeler
  const reach = new Uint8Array(n);
  const queue = [src];
  reach[src] = 1;
  while (queue.length) {
    const i = queue.pop()!;
    for (let k = start[i]!; k < start[i + 1]!; k++) {
      const j = col[k]!;
      if (!reach[j]) {
        reach[j] = 1;
        queue.push(j);
      }
    }
  }

  // Kenar yolu uzaklığı (Dijkstra): en uzak noktada u ~ exp(−D²/4t) çözücü hassasiyetinin altına
  // düşmesin diye t ≥ D²/(4·DECAY); düşerse uzakta ∇u yönü gürültü olur (doğrudan Cholesky yerine CG)
  const graph = edgeDistances(P, start, col, src);
  let D = 0;
  for (let i = 0; i < n; i++)
    if (reach[i] && Number.isFinite(graph[i]!)) D = Math.max(D, graph[i]!);
  const h = edgeSum / edgeCount;
  const t = Math.max(m * h * h, (D * D) / (4 * DECAY));
  // Kullanılmayan köşeler (alan 0): köşegen 1, sağ taraf 0
  const safe = (x: number) => (x > 0 ? x : 1);
  const heat: Sparse = {
    diag: Ldiag.map((d, i) => safe(area[i]! + t * d)),
    start,
    col,
    val: wv.map((w) => -t * w),
  };
  const rhs = new Float64Array(n);
  rhs[src] = 1;
  const u = new Float64Array(n);
  let it1 = conjugateGradient(heat, rhs, u, 1e-12);
  // Sınır varsa: Neumann ve Dirichlet (sınırda u = 0) çözümlerinin ortalaması (Crane vd. §3.4)
  const boundary = new Uint8Array(n);
  for (const [key, count] of edgeFaces) {
    if (count !== 1) continue;
    boundary[Math.floor(key / n)] = 1;
    boundary[key % n] = 1;
  }
  if (!boundary[src] && boundary.some(Boolean)) {
    const keep = (i: number) => !boundary[i];
    const dirichlet: Sparse = {
      diag: heat.diag,
      start,
      col,
      val: Float64Array.from(heat.val),
    };
    for (let i = 0; i < n; i++)
      for (let k = start[i]!; k < start[i + 1]!; k++)
        if (!keep(i) || !keep(col[k]!)) dirichlet.val[k] = 0;
    const uD = new Float64Array(n);
    it1 += conjugateGradient(dirichlet, rhs, uD, 1e-12);
    for (let i = 0; i < n; i++) u[i] = 0.5 * (u[i]! + (keep(i) ? uD[i]! : 0));
  }

  // Birim gradyan alanı ve ıraksama: div_i = ½ Σ cot θ₁ (e₁·X) + cot θ₂ (e₂·X)
  const div = new Float64Array(n);
  for (let f = 0; f < tris.length / 3; f++) {
    const v = [tris[3 * f]!, tris[3 * f + 1]!, tris[3 * f + 2]!];
    const e1 = vec(v[0]!, v[1]!);
    const e2 = vec(v[0]!, v[2]!);
    const N: V3 = [
      e1[1] * e2[2] - e1[2] * e2[1],
      e1[2] * e2[0] - e1[0] * e2[2],
      e1[0] * e2[1] - e1[1] * e2[0],
    ];
    const A2 = Math.hypot(...N);
    const nrm: V3 = [N[0] / A2, N[1] / A2, N[2] / A2];
    // ∇u = (1/2A) Σ u_i (N × e_i), e_i: i'nin karşısındaki kenar (saat yönü tersine)
    const g: V3 = [0, 0, 0];
    for (let k = 0; k < 3; k++) {
      const e = vec(v[(k + 1) % 3]!, v[(k + 2) % 3]!);
      const c: V3 = [
        nrm[1] * e[2] - nrm[2] * e[1],
        nrm[2] * e[0] - nrm[0] * e[2],
        nrm[0] * e[1] - nrm[1] * e[0],
      ];
      const ui = u[v[k]!]!;
      g[0] += (ui * c[0]) / A2;
      g[1] += (ui * c[1]) / A2;
      g[2] += (ui * c[2]) / A2;
    }
    const gl = Math.hypot(...g);
    if (!(gl > 0)) continue;
    const X: V3 = [-g[0] / gl, -g[1] / gl, -g[2] / gl];
    for (let k = 0; k < 3; k++) {
      const i = v[k]!;
      const j = v[(k + 1) % 3]!;
      const l = v[(k + 2) % 3]!;
      const ej = vec(i, j);
      const el = vec(i, l);
      // cot(l köşesi) ij kenarının karşısında, cot(j köşesi) il kenarının karşısında
      const cotL = cots[3 * f + ((k + 2) % 3)]!;
      const cotJ = cots[3 * f + ((k + 1) % 3)]!;
      div[i]! +=
        0.5 *
        (cotL * (ej[0] * X[0] + ej[1] * X[1] + ej[2] * X[2]) +
          cotJ * (el[0] * X[0] + el[1] * X[1] + el[2] * X[2]));
    }
  }

  // L φ = div (işaret: L pozitif, ∇·X = −Lφ ile uyumlu olarak φ = uzaklık)
  const totalArea = areas.reduce((a, b) => a + b, 0);
  const eps = 1e-8 / (totalArea / n);
  const poisson: Sparse = {
    diag: Ldiag.map((d, i) => safe(d + eps * area[i]!)),
    start,
    col,
    val: wv.map((w) => -w),
  };
  // Bileşen dışı sağ taraf 0
  const b = div.map((d, i) => (reach[i] ? -d : 0));
  const phi = new Float64Array(n);
  const it2 = conjugateGradient(poisson, b, phi, 1e-10);
  const base = phi[src]!;
  let maxD = 0;
  const welDist = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    welDist[i] = reach[i] ? Math.max(0, phi[i]! - base) : NaN;
    if (reach[i]) maxD = Math.max(maxD, welDist[i]!);
  }
  const distance = new Float64Array(map.length);
  for (let i = 0; i < map.length; i++) distance[i] = welDist[map[i]!]!;
  return {
    distance,
    max: maxD,
    source: [P[3 * src]!, P[3 * src + 1]!, P[3 * src + 2]!],
    iterations: [it1, it2],
  };
}

export interface DistanceInfo {
  max: number;
  /** Eş-uzaklık bantlarının aralığı */
  step: number;
  source: V3;
  iterations: [number, number];
}

/** Bant kalınlığı (aralığın kesri) ve koyulaştırma. */
const BAND = 0.06;
const DARKEN = 0.35;

/** Yüzeye uzaklık renkleri (viridis, eş-uzaklık bantları koyu) ve kaynak işareti. */
export function withDistanceColors(mesh: MeshData, from: V3): MeshData {
  const res = heatDistance(mesh.positions, mesh.indices, from);
  if (!res) return mesh;
  const step = niceStep(res.max, 10);
  const gray = srgbToLinear(UNDEFINED_GRAY);
  const colors = new Float32Array(res.distance.length * 3);
  res.distance.forEach((d, i) => {
    if (!Number.isFinite(d)) return colors.set([gray, gray, gray], 3 * i);
    const c = viridis(res.max > 0 ? d / res.max : 0);
    const f = d / step - Math.floor(d / step);
    const k = f < BAND || f > 1 - BAND ? DARKEN : 1;
    colors.set([c[0] * k, c[1] * k, c[2] * k], 3 * i);
  });
  const { min, max } = extent(mesh.positions);
  const r = 0.012 * Math.hypot(max[0] - min[0], max[1] - min[1], max[2] - min[2]);
  const marker: MeshData = { ...pointMesh(res.source, r), color: '#d55e00' };
  return {
    ...mesh,
    colors,
    extras: [...(mesh.extras ?? []), marker],
    distance: { max: res.max, step, source: res.source, iterations: res.iterations },
  };
}
