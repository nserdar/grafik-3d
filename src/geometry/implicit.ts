import type { Bounds } from '../core/bounds.ts';
import { linspace } from './grid.ts';
import { EDGE_TABLE, TRI_TABLE } from './mcTables.ts';
import type { MeshData } from './mesh.ts';

/** Kenar → (uç köşe a, uç köşe b); köşe numaraları mcTables.ts'teki gibi. */
const EDGE_CORNERS = [
  [0, 1],
  [1, 2],
  [3, 2],
  [0, 3],
  [4, 5],
  [5, 6],
  [7, 6],
  [4, 7],
  [0, 4],
  [1, 5],
  [2, 6],
  [3, 7],
] as const;

/** Kenar başına kök iyileştirme adımı. */
const ROOT_STEPS = 5;

/** Köşe → hücre içindeki (dx, dy, dz) ofseti. */
const CORNER_OFFSETS = [
  [0, 0, 0],
  [1, 0, 0],
  [1, 1, 0],
  [0, 1, 0],
  [0, 0, 1],
  [1, 0, 1],
  [1, 1, 1],
  [0, 1, 1],
] as const;

/**
 * f(x, y, z) = 0 yüzeyini n × n × n düğümlü ızgarada marching cubes ile üretir.
 *
 * - Komşu hücreler kenar üzerindeki noktayı paylaşır (kenar kimliği: alt uç düğüm × 3 + eksen).
 * - Normaller ∇f'dendir: tepe noktasında merkezi farkla, fonksiyon yeniden değerlendirilerek.
 *   ∇f tanımsızsa komşu üçgenlerin normali kullanılır.
 * - Üçgen sarımı ∇f yönüne göre düzeltilir; tablonun içi/dışı kuralına bağlı kalınmaz.
 * - Kesişim noktası kenar üzerinde birkaç adım regula falsi ile iyileştirilir. İşaret
 *   değişimi kök değil süreksizlikse (1/x - 1'in x = 0 kutbu gibi) |f| küçülmez; atlanır.
 */
/** (x, y, z) noktasında ∇f'yi out[1..3]'e yazar (dual.ts düzeni: out[0] = f). */
export type GradientFn = (x: number, y: number, z: number, out: Float64Array) => number;

export function implicitSurface(
  f: (x: number, y: number, z: number) => number,
  bounds: Bounds,
  n: number,
  gradient?: GradientFn,
): MeshData {
  const xs = linspace(bounds.x[0], bounds.x[1], n);
  const ys = linspace(bounds.y[0], bounds.y[1], n);
  const zs = linspace(bounds.z[0], bounds.z[1], n);
  const node = (i: number, j: number, k: number) => i + n * (j + n * k);

  const values = new Float64Array(n * n * n);
  for (let k = 0; k < n; k++) {
    for (let j = 0; j < n; j++) {
      for (let i = 0; i < n; i++) values[node(i, j, k)] = f(xs[i]!, ys[j]!, zs[k]!);
    }
  }

  const pos: number[] = [];
  /** Kenar kimliği → tepe indeksi; -1 bilinmiyor, -2 reddedildi. */
  const edgeVertex = new Int32Array(3 * n * n * n).fill(-1);

  const vertexOnEdge = (a: number, b: number, axis: number): number => {
    const id = 3 * a + axis;
    const known = edgeVertex[id]!;
    if (known !== -1) return known;
    const va = values[a]!;
    const vb = values[b]!;
    const ai = a % n;
    const aj = Math.floor(a / n) % n;
    const ak = Math.floor(a / (n * n));
    const at = (t: number): [number, number, number] => [
      axis === 0 ? xs[ai]! + t * (xs[ai + 1]! - xs[ai]!) : xs[ai]!,
      axis === 1 ? ys[aj]! + t * (ys[aj + 1]! - ys[aj]!) : ys[aj]!,
      axis === 2 ? zs[ak]! + t * (zs[ak + 1]! - zs[ak]!) : zs[ak]!,
    ];

    // Kenar üzerinde kökü Illinois (regula falsi) ile iyileştir. Gerçek kökte |f| küçülür;
    // kutupta (1/x gibi) büyür — o zaman burada yüzey yoktur.
    let lo = 0;
    let flo = va;
    let hi = 1;
    let fhi = vb;
    let t = va / (va - vb);
    let ft = NaN;
    let side = 0;
    for (let s = 0; s < ROOT_STEPS; s++) {
      t = lo + ((hi - lo) * flo) / (flo - fhi);
      ft = f(...at(t));
      if (!Number.isFinite(ft) || ft === 0) break;
      if (ft < 0 === flo < 0) {
        lo = t;
        flo = ft;
        if (side === -1) fhi /= 2;
        side = -1;
      } else {
        hi = t;
        fhi = ft;
        if (side === 1) flo /= 2;
        side = 1;
      }
    }

    let idx = -2;
    if (Number.isFinite(ft) && Math.abs(ft) <= Math.max(Math.abs(va), Math.abs(vb))) {
      idx = pos.length / 3;
      pos.push(...at(t));
    }
    edgeVertex[id] = idx;
    return idx;
  };

  const indices: number[] = [];
  const corner = new Int32Array(8);
  const edgeIdx = new Int32Array(12);
  for (let k = 0; k < n - 1; k++) {
    for (let j = 0; j < n - 1; j++) {
      for (let i = 0; i < n - 1; i++) {
        let cube = 0;
        let defined = true;
        for (let c = 0; c < 8; c++) {
          const [dx, dy, dz] = CORNER_OFFSETS[c]!;
          const q = node(i + dx, j + dy, k + dz);
          corner[c] = q;
          const v = values[q]!;
          if (!Number.isFinite(v)) {
            defined = false;
            break;
          }
          if (v < 0) cube |= 1 << c;
        }
        if (!defined) continue;
        const edges = EDGE_TABLE[cube]!;
        if (edges === 0) continue;

        for (let e = 0; e < 12; e++) {
          if (!(edges & (1 << e))) continue;
          const [ca, cb] = EDGE_CORNERS[e]!;
          // Kenarın alt ucu her zaman ca ya da cb'den küçük indeksli olandır.
          const a = Math.min(corner[ca]!, corner[cb]!);
          const b = Math.max(corner[ca]!, corner[cb]!);
          const diff = b - a;
          const axis = diff === 1 ? 0 : diff === n ? 1 : 2;
          edgeIdx[e] = vertexOnEdge(a, b, axis);
        }

        const row = cube * 16;
        for (let t = 0; TRI_TABLE[row + t] !== -1; t += 3) {
          const v0 = edgeIdx[TRI_TABLE[row + t]!]!;
          const v1 = edgeIdx[TRI_TABLE[row + t + 1]!]!;
          const v2 = edgeIdx[TRI_TABLE[row + t + 2]!]!;
          if (v0 < 0 || v1 < 0 || v2 < 0 || v0 === v1 || v1 === v2 || v0 === v2) continue;
          indices.push(v0, v1, v2);
        }
      }
    }
  }

  const normals = gradientNormals(f, pos, bounds, n, gradient);
  orientAndFill(pos, normals, indices);

  return {
    positions: Float32Array.from(pos),
    normals,
    indices: Uint32Array.from(indices),
  };
}

/** Her tepe noktasında ∇f / |∇f| (merkezi fark). Tanımsızsa 0 bırakılır. */
/**
 * Her tepe noktasında ∇f / |∇f|. Otomatik türev verilmişse kesin gradyan (tek değerlendirme);
 * sonuç sonlu değilse ya da AD yoksa merkezi fark (6 değerlendirme). Tanımsızsa 0 bırakılır.
 */
function gradientNormals(
  f: (x: number, y: number, z: number) => number,
  pos: number[],
  bounds: Bounds,
  n: number,
  gradient?: GradientFn,
): Float32Array {
  const g = new Float64Array(4);
  const cell =
    Math.min(bounds.x[1] - bounds.x[0], bounds.y[1] - bounds.y[0], bounds.z[1] - bounds.z[0]) /
    (n - 1);
  const h = cell * 1e-3;
  const out = new Float32Array(pos.length);
  for (let v = 0; v < pos.length; v += 3) {
    const x = pos[v]!;
    const y = pos[v + 1]!;
    const z = pos[v + 2]!;
    let gx = NaN;
    let gy = NaN;
    let gz = NaN;
    if (gradient) {
      gradient(x, y, z, g);
      [gx, gy, gz] = [g[1]!, g[2]!, g[3]!];
    }
    if (!(Number.isFinite(gx) && Number.isFinite(gy) && Number.isFinite(gz))) {
      gx = f(x + h, y, z) - f(x - h, y, z);
      gy = f(x, y + h, z) - f(x, y - h, z);
      gz = f(x, y, z + h) - f(x, y, z - h);
    }
    const len = Math.hypot(gx, gy, gz);
    if (len > 0 && Number.isFinite(len)) {
      out[v] = gx / len;
      out[v + 1] = gy / len;
      out[v + 2] = gz / len;
    }
  }
  return out;
}

/**
 * Üçgen sarımını tepe normalleriyle uyumlu yapar ve normali olmayan tepeleri
 * komşu üçgenlerin (alan ağırlıklı) normaliyle doldurur.
 */
function orientAndFill(pos: number[], normals: Float32Array, indices: number[]) {
  const fallback = new Float64Array(normals.length);
  for (let t = 0; t < indices.length; t += 3) {
    const a = indices[t]!;
    const b = indices[t + 1]!;
    const c = indices[t + 2]!;
    const ux = pos[3 * b]! - pos[3 * a]!;
    const uy = pos[3 * b + 1]! - pos[3 * a + 1]!;
    const uz = pos[3 * b + 2]! - pos[3 * a + 2]!;
    const vx = pos[3 * c]! - pos[3 * a]!;
    const vy = pos[3 * c + 1]! - pos[3 * a + 1]!;
    const vz = pos[3 * c + 2]! - pos[3 * a + 2]!;
    let nx = uy * vz - uz * vy;
    let ny = uz * vx - ux * vz;
    let nz = ux * vy - uy * vx;

    let dot = 0;
    for (const v of [a, b, c]) {
      dot += nx * normals[3 * v]! + ny * normals[3 * v + 1]! + nz * normals[3 * v + 2]!;
    }
    if (dot < 0) {
      indices[t + 1] = c;
      indices[t + 2] = b;
      nx = -nx;
      ny = -ny;
      nz = -nz;
    }
    for (const v of [a, b, c]) {
      fallback[3 * v] = fallback[3 * v]! + nx;
      fallback[3 * v + 1] = fallback[3 * v + 1]! + ny;
      fallback[3 * v + 2] = fallback[3 * v + 2]! + nz;
    }
  }
  for (let v = 0; v < normals.length; v += 3) {
    if (normals[v] !== 0 || normals[v + 1] !== 0 || normals[v + 2] !== 0) continue;
    const len = Math.hypot(fallback[v]!, fallback[v + 1]!, fallback[v + 2]!);
    if (len === 0) continue;
    normals[v] = fallback[v]! / len;
    normals[v + 1] = fallback[v + 1]! / len;
    normals[v + 2] = fallback[v + 2]! / len;
  }
}

/** Kenar üzerinde kökü Illinois ile iyileştirir; kutupsa (|f| küçülmüyorsa) null. */
function edgeRoot(
  f: (x: number, y: number, z: number) => number,
  p: readonly [number, number, number],
  q: readonly [number, number, number],
  va: number,
  vb: number,
): [number, number, number] | null {
  const at = (t: number): [number, number, number] => [
    p[0] + t * (q[0] - p[0]),
    p[1] + t * (q[1] - p[1]),
    p[2] + t * (q[2] - p[2]),
  ];
  let lo = 0;
  let flo = va;
  let hi = 1;
  let fhi = vb;
  let t = va / (va - vb);
  let ft = NaN;
  let side = 0;
  for (let s = 0; s < ROOT_STEPS; s++) {
    t = lo + ((hi - lo) * flo) / (flo - fhi);
    ft = f(...at(t));
    if (!Number.isFinite(ft) || ft === 0) break;
    if (ft < 0 === flo < 0) {
      lo = t;
      flo = ft;
      if (side === -1) fhi /= 2;
      side = -1;
    } else {
      hi = t;
      fhi = ft;
      if (side === 1) flo /= 2;
      side = 1;
    }
  }
  return Number.isFinite(ft) && Math.abs(ft) <= Math.max(Math.abs(va), Math.abs(vb)) ? at(t) : null;
}

/** Uyarlamalı örtük yüzeyin özeti. */
export interface AdaptiveInfo {
  /** Etkin ızgara (kenar başına düğüm), ör. 257. */
  effective: number;
  /** İncelen kaba hücre sayısı / toplam. */
  active: number;
  total: number;
  /** f değerlendirme sayısı (kök iyileştirme ve normaller hariç). */
  evaluations: number;
}

/** Lipschitz tahmininin güvenlik çarpanı (yerel en büyük eğimin katı). */
const LIPSCHITZ_SAFETY = 1.5;

/**
 * Seyrek ince ızgarada marching cubes. Önce `coarse` düğümlü kaba ızgarada f örneklenir; bir
 * kaba hücre şu durumlarda incelir: köşelerde işaret değişimi, tanımsız köşe ya da
 * min |f| < L · (köşegen / 2), L = hücrenin ve komşularının kenar eğimlerinin en büyüğü ×
 * LIPSCHITZ_SAFETY (köşelerde işaret değişmeden içeride kalan ince parçaları yakalamak için).
 * İncelme katı s, değerlendirme bütçesine sığan en büyük değerdir (2–maxSub); etkin ızgara
 * (coarse − 1)·s + 1. Bloklar sınır düğümlerini ayrı ayrı hesaplar (deterministik, aynı
 * değer); kenar noktaları genel kenar kimliğiyle paylaşılır, ağ dikişsizdir.
 *
 * Kesin değil: Lipschitz tahmini örneklemden gelir; kaba hücreden çok daha ince ve
 * eğimi komşularda görünmeyen bir parça yine kaçabilir (aralık aritmetiği yok).
 */
export function implicitSurfaceAdaptive(
  f: (x: number, y: number, z: number) => number,
  bounds: Bounds,
  options: { coarse?: number; maxSub?: number; budget?: number } = {},
  gradient?: GradientFn,
): MeshData & { adaptive: AdaptiveInfo } {
  const nc = options.coarse ?? 33;
  const maxSub = options.maxSub ?? 8;
  const budget = options.budget ?? 2_000_000;
  const cells = nc - 1;
  const x0 = bounds.x[0];
  const y0 = bounds.y[0];
  const z0 = bounds.z[0];
  const hx = (bounds.x[1] - x0) / cells;
  const hy = (bounds.y[1] - y0) / cells;
  const hz = (bounds.z[1] - z0) / cells;
  const cnode = (i: number, j: number, k: number) => i + nc * (j + nc * k);
  const vc = new Float64Array(nc * nc * nc);
  for (let k = 0; k < nc; k++)
    for (let j = 0; j < nc; j++)
      for (let i = 0; i < nc; i++) vc[cnode(i, j, k)] = f(x0 + i * hx, y0 + j * hy, z0 + k * hz);

  // Hücre başına: işaret değişimi / tanımsız / en küçük |f| ve en büyük kenar eğimi
  const ccell = (i: number, j: number, k: number) => i + cells * (j + cells * k);
  const minAbs = new Float64Array(cells ** 3);
  const slope = new Float64Array(cells ** 3);
  const forced = new Uint8Array(cells ** 3);
  for (let k = 0; k < cells; k++)
    for (let j = 0; j < cells; j++)
      for (let i = 0; i < cells; i++) {
        let neg = false;
        let pos = false;
        let m = Infinity;
        let bad = false;
        const v: number[] = [];
        for (const [dx, dy, dz] of CORNER_OFFSETS) {
          const w = vc[cnode(i + dx, j + dy, k + dz)]!;
          v.push(w);
          if (!Number.isFinite(w)) bad = true;
          else {
            if (w < 0) neg = true;
            else pos = true;
            m = Math.min(m, Math.abs(w));
          }
        }
        let s = 0;
        if (!bad)
          for (const [a, b] of EDGE_CORNERS) {
            const d = CORNER_OFFSETS[a]!;
            const e = CORNER_OFFSETS[b]!;
            const h = e[0] !== d[0] ? hx : e[1] !== d[1] ? hy : hz;
            s = Math.max(s, Math.abs(v[b]! - v[a]!) / h);
          }
        const c = ccell(i, j, k);
        forced[c] = bad || (neg && pos) ? 1 : 0;
        minAbs[c] = m;
        slope[c] = s;
      }
  const halfDiag = 0.5 * Math.hypot(hx, hy, hz);
  const active: number[] = [];
  for (let k = 0; k < cells; k++)
    for (let j = 0; j < cells; j++)
      for (let i = 0; i < cells; i++) {
        const c = ccell(i, j, k);
        if (forced[c]) {
          active.push(c);
          continue;
        }
        let L = 0;
        for (let dk = -1; dk <= 1; dk++)
          for (let dj = -1; dj <= 1; dj++)
            for (let di = -1; di <= 1; di++) {
              const a = i + di;
              const b = j + dj;
              const d = k + dk;
              if (a < 0 || b < 0 || d < 0 || a >= cells || b >= cells || d >= cells) continue;
              L = Math.max(L, slope[ccell(a, b, d)]!);
            }
        if (minAbs[c]! < LIPSCHITZ_SAFETY * L * halfDiag) active.push(c);
      }

  // Bütçeye sığan en büyük incelme katı
  let sub = 2;
  for (let s = maxSub; s >= 2; s--) {
    if (active.length * (s + 1) ** 3 <= budget) {
      sub = s;
      break;
    }
  }
  const N = cells * sub + 1;
  const fx = hx / sub;
  const fy = hy / sub;
  const fz = hz / sub;
  const point = (i: number, j: number, k: number): [number, number, number] => [
    x0 + i * fx,
    y0 + j * fy,
    z0 + k * fz,
  ];
  const gnode = (i: number, j: number, k: number) => i + N * (j + N * k);

  const pos: number[] = [];
  const indices: number[] = [];
  /** Genel kenar kimliği (3 · alt düğüm + eksen) → tepe indeksi; -2 reddedildi. */
  const edgeVertex = new Map<number, number>();
  const m = sub + 1;
  const block = new Float64Array(m * m * m);
  const corner = new Int32Array(8);
  const cornerG = new Float64Array(8);
  const edgeIdx = new Int32Array(12);
  let evaluations = nc ** 3;

  for (const c of active) {
    const ci = c % cells;
    const cj = Math.floor(c / cells) % cells;
    const ck = Math.floor(c / (cells * cells));
    const I = ci * sub;
    const J = cj * sub;
    const K = ck * sub;
    for (let k = 0; k < m; k++)
      for (let j = 0; j < m; j++)
        for (let i = 0; i < m; i++) block[i + m * (j + m * k)] = f(...point(I + i, J + j, K + k));
    evaluations += m * m * m;
    for (let k = 0; k < sub; k++)
      for (let j = 0; j < sub; j++)
        for (let i = 0; i < sub; i++) {
          let cube = 0;
          let defined = true;
          for (let q = 0; q < 8; q++) {
            const [dx, dy, dz] = CORNER_OFFSETS[q]!;
            const w = block[i + dx + m * (j + dy + m * (k + dz))]!;
            if (!Number.isFinite(w)) {
              defined = false;
              break;
            }
            cornerG[q] = w;
            corner[q] = gnode(I + i + dx, J + j + dy, K + k + dz);
            if (w < 0) cube |= 1 << q;
          }
          if (!defined) continue;
          const edges = EDGE_TABLE[cube]!;
          if (edges === 0) continue;
          for (let e = 0; e < 12; e++) {
            if (!(edges & (1 << e))) continue;
            const [qa, qb] = EDGE_CORNERS[e]!;
            const lowFirst = corner[qa]! < corner[qb]!;
            const ga = lowFirst ? corner[qa]! : corner[qb]!;
            const gb = lowFirst ? corner[qb]! : corner[qa]!;
            const diff = gb - ga;
            const axis = diff === 1 ? 0 : diff === N ? 1 : 2;
            const id = 3 * ga + axis;
            let v = edgeVertex.get(id);
            if (v === undefined) {
              const va = lowFirst ? cornerG[qa]! : cornerG[qb]!;
              const vb = lowFirst ? cornerG[qb]! : cornerG[qa]!;
              const ai = ga % N;
              const aj = Math.floor(ga / N) % N;
              const ak = Math.floor(ga / (N * N));
              const p = point(ai, aj, ak);
              const q = point(
                ai + (axis === 0 ? 1 : 0),
                aj + (axis === 1 ? 1 : 0),
                ak + (axis === 2 ? 1 : 0),
              );
              const r = edgeRoot(f, p, q, va, vb);
              v = r ? pos.push(...r) / 3 - 1 : -2;
              edgeVertex.set(id, v);
            }
            edgeIdx[e] = v;
          }
          const row = cube * 16;
          for (let t = 0; TRI_TABLE[row + t] !== -1; t += 3) {
            const v0 = edgeIdx[TRI_TABLE[row + t]!]!;
            const v1 = edgeIdx[TRI_TABLE[row + t + 1]!]!;
            const v2 = edgeIdx[TRI_TABLE[row + t + 2]!]!;
            if (v0 < 0 || v1 < 0 || v2 < 0 || v0 === v1 || v1 === v2 || v0 === v2) continue;
            indices.push(v0, v1, v2);
          }
        }
  }

  const normals = gradientNormals(f, pos, bounds, N, gradient);
  orientAndFill(pos, normals, indices);
  return {
    positions: Float32Array.from(pos),
    normals,
    indices: Uint32Array.from(indices),
    adaptive: { effective: N, active: active.length, total: cells ** 3, evaluations },
  };
}
