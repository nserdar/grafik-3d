/**
 * Parametrik yüzey r(u, v) için quadtree uyarlamalı ağ.
 *
 * - Kaba ızgara (BASE × BASE hücre) en fazla MAX_DEPTH kez dörde bölünür: hücre merkezi ve
 *   kenar ortalarında r, köşelerin çift doğrusal ara değerinden TOLERANCE × kutu boyu kadar
 *   uzaksa. Kısmen tanımlı hücreler en ince düzeye iner; tanım sınırı ikiye bölmeyle bulunur.
 * - Çatlaksız üçgenleme: yaprak hücreler kafes (BASE · 2^MAX_DEPTH) üzerindedir; büyük yaprak
 *   merkezinden kenarındaki bütün kullanılan kafes noktalarına yelpaze olarak üçgenlenir.
 * - Dikiş: u (ya da v) yönünde kapanan yüzeyde (tor, küre boylamı) ilk ve son sütunun
 *   kullanılan kafes noktaları birleştirilir; iki yaka aynı noktalarla üçgenlenir, çatlak kalmaz.
 *   Tepe noktaları (u, v) değerleri ayrı kalsın diye kopyadır; konumları aynıdır.
 * - Normal r_u × r_v (merkezi fark); kutupta (tek noktaya büzülen satır) sıfır olduğundan aynı
 *   konumdaki bütün tepe noktalarına komşu üçgenlerin alan ağırlıklı ortalaması verilir.
 */
import type { Bounds } from '../core/bounds.ts';
import type { Point3 } from './curve.ts';
import type { MeshData } from './mesh.ts';

const BASE = 32;
const MAX_DEPTH = 3;
const TOLERANCE = 5e-4;
const BOUNDARY_STEPS = 12;
const SEAM_TOLERANCE = 1e-6;

export interface AdaptiveParametricInfo {
  leaves: number;
  lattice: number;
  evaluations: number;
  wrapU: boolean;
  wrapV: boolean;
}

export function adaptiveParametric(
  f: (u: number, v: number) => Point3,
  uRange: readonly [number, number],
  vRange: readonly [number, number],
  bounds: Bounds,
  options: { base?: number; depth?: number } = {},
): MeshData & { adaptive: AdaptiveParametricInfo } {
  const base = options.base ?? BASE;
  const depth = options.depth ?? MAX_DEPTH;
  const L = base << depth;
  const M = L + 1;
  const [u0, u1] = uRange;
  const [v0, v1] = vRange;
  const du = (u1 - u0) / L;
  const dv = (v1 - v0) / L;
  const axes = ['x', 'y', 'z'] as const;
  const span = Math.max(...axes.map((a) => bounds[a][1] - bounds[a][0]));
  const tol = TOLERANCE * span;
  let evaluations = 0;

  /** Tanımsız ya da kutunun bir kutu boyundan fazla dışında ise null. */
  const sample = (u: number, v: number): Point3 | null => {
    evaluations++;
    const p = f(u, v);
    for (let c = 0; c < 3; c++) {
      const x = p[c]!;
      const [lo, hi] = bounds[axes[c]!];
      if (!Number.isFinite(x) || x < lo - (hi - lo) || x > hi + (hi - lo)) return null;
    }
    return p;
  };
  const pts = new Float64Array(3 * M * M).fill(NaN);
  const known = new Uint8Array(M * M);
  /** Kafes noktası; tanımsızsa NaN. Döndürülen k: pts içindeki indeks. */
  const node = (i: number, j: number) => {
    const k = i + j * M;
    if (!known[k]) {
      known[k] = 1;
      const p = sample(u0 + i * du, v0 + j * dv);
      if (p) pts.set(p, 3 * k);
    }
    return k;
  };
  const ok = (k: number) => !Number.isNaN(pts[3 * k]!);
  const dist = (k: number, e: readonly number[]) =>
    Math.hypot(pts[3 * k]! - e[0]!, pts[3 * k + 1]! - e[1]!, pts[3 * k + 2]! - e[2]!);
  const avg = (ks: number[]) =>
    [0, 1, 2].map((c) => ks.reduce((s, k) => s + pts[3 * k + c]!, 0) / ks.length);

  const leaves: [number, number, number][] = [];
  const refine = (i: number, j: number, s: number) => {
    const c = [node(i, j), node(i + s, j), node(i, j + s), node(i + s, j + s)];
    if (s === 1) {
      leaves.push([i, j, s]);
      return;
    }
    const h = s / 2;
    const tests: [number, number[]][] = [
      [node(i + h, j + h), c],
      [node(i + h, j), [c[0]!, c[1]!]],
      [node(i + h, j + s), [c[2]!, c[3]!]],
      [node(i, j + h), [c[0]!, c[2]!]],
      [node(i + s, j + h), [c[1]!, c[3]!]],
    ];
    let split = false;
    for (const [m, from] of tests) {
      if (!ok(m) || !from.every(ok) || dist(m, avg(from)) > tol) {
        split = true;
        break;
      }
    }
    if (!split) {
      leaves.push([i, j, s]);
      return;
    }
    refine(i, j, h);
    refine(i + h, j, h);
    refine(i, j + h, h);
    refine(i + h, j + h, h);
  };
  const s0 = 1 << depth;
  for (let j = 0; j < base; j++) for (let i = 0; i < base; i++) refine(i * s0, j * s0, s0);

  // Kapanma: kaba düğümlerde ilk ve son sütun (satır) çakışıyor mu
  const seamTol = SEAM_TOLERANCE * span;
  const same = (a: number, b: number) =>
    ok(a) && ok(b)
      ? dist(a, [pts[3 * b]!, pts[3 * b + 1]!, pts[3 * b + 2]!]) <= seamTol
      : !ok(a) && !ok(b);
  let wrapU = true;
  for (let j = 0; j <= L && wrapU; j += s0) wrapU = same(node(0, j), node(L, j));
  let wrapV = true;
  for (let i = 0; i <= L && wrapV; i += s0) wrapV = same(node(i, 0), node(i, L));

  const used = new Uint8Array(M * M);
  for (const [i, j, s] of leaves) {
    used[i + j * M] = 1;
    used[i + s + j * M] = 1;
    used[i + (j + s) * M] = 1;
    used[i + s + (j + s) * M] = 1;
  }
  // Dikişin iki yakası aynı noktaları kullansın
  if (wrapU)
    for (let j = 0; j <= L; j++) {
      const m = used[j * M]! | used[L + j * M]!;
      used[j * M] = m;
      used[L + j * M] = m;
    }
  if (wrapV)
    for (let i = 0; i <= L; i++) {
      const m = used[i]! | used[i + L * M]!;
      used[i] = m;
      used[i + L * M] = m;
    }

  const pos: number[] = [];
  const uv: number[] = [];
  const vertexOf = new Int32Array(M * M).fill(-1);
  const lattice = (i: number, j: number): number => {
    const k = node(i, j);
    let v = vertexOf[k]!;
    if (v < 0) {
      v = pos.length / 3;
      pos.push(pts[3 * k]!, pts[3 * k + 1]!, pts[3 * k + 2]!);
      uv.push(i / L, j / L);
      vertexOf[k] = v;
    }
    return v;
  };

  const boundaryPoints = new Map<number, number>();
  /** Tanımlı p ile tanımsız q arasında tanım sınırına en yakın tanımlı nokta. */
  const boundaryPoint = (p: [number, number], q: [number, number]): number => {
    const key = (p[0] + p[1] * M) * M * M + (q[0] + q[1] * M);
    const hit = boundaryPoints.get(key);
    if (hit !== undefined) return hit;
    const kp = node(...p);
    let last: readonly number[] = [pts[3 * kp]!, pts[3 * kp + 1]!, pts[3 * kp + 2]!];
    let tIn = 0;
    let tOut = 1;
    for (let s = 0; s < BOUNDARY_STEPS; s++) {
      const t = (tIn + tOut) / 2;
      const r = sample(u0 + (p[0] + t * (q[0] - p[0])) * du, v0 + (p[1] + t * (q[1] - p[1])) * dv);
      if (r) {
        tIn = t;
        last = r;
      } else tOut = t;
    }
    const idx = pos.length / 3;
    pos.push(last[0]!, last[1]!, last[2]!);
    uv.push((p[0] + tIn * (q[0] - p[0])) / L, (p[1] + tIn * (q[1] - p[1])) / L);
    boundaryPoints.set(key, idx);
    return idx;
  };

  const indices: number[] = [];
  const ring: [number, number][] = [];
  for (const [i, j, s] of leaves) {
    if (s > 1) {
      ring.length = 0;
      for (let t = 0; t < s; t++) if (t === 0 || used[i + t + j * M]) ring.push([i + t, j]);
      for (let t = 0; t < s; t++)
        if (t === 0 || used[i + s + (j + t) * M]) ring.push([i + s, j + t]);
      for (let t = 0; t < s; t++)
        if (t === 0 || used[i + s - t + (j + s) * M]) ring.push([i + s - t, j + s]);
      for (let t = 0; t < s; t++)
        if (t === 0 || used[i + (j + s - t) * M]) ring.push([i, j + s - t]);
      const center = lattice(i + s / 2, j + s / 2);
      const verts = ring.filter(([x, y]) => ok(node(x, y))).map(([x, y]) => lattice(x, y));
      for (let t = 0; t < verts.length; t++)
        indices.push(center, verts[t]!, verts[(t + 1) % verts.length]!);
      continue;
    }
    const corners: [number, number][] = [
      [i, j],
      [i + 1, j],
      [i + 1, j + 1],
      [i, j + 1],
    ];
    const valid = corners.map(([x, y]) => ok(node(x, y)));
    const poly: number[] = [];
    for (let r = 0; r < 4; r++) {
      const q = (r + 1) % 4;
      if (valid[r]) poly.push(lattice(...corners[r]!));
      if (valid[r] !== valid[q])
        poly.push(
          valid[r]
            ? boundaryPoint(corners[r]!, corners[q]!)
            : boundaryPoint(corners[q]!, corners[r]!),
        );
    }
    for (let t = 1; t + 1 < poly.length; t++) indices.push(poly[0]!, poly[t]!, poly[t + 1]!);
  }

  // Yüz normallerinin alan ağırlıklı toplamı (sınır ve kutup noktaları için)
  const faceSum = new Float64Array(pos.length);
  for (let t = 0; t < indices.length; t += 3) {
    const [a, b, c] = [indices[t]!, indices[t + 1]!, indices[t + 2]!];
    const e1 = [0, 1, 2].map((k) => pos[3 * b + k]! - pos[3 * a + k]!);
    const e2 = [0, 1, 2].map((k) => pos[3 * c + k]! - pos[3 * a + k]!);
    const n = [
      e1[1]! * e2[2]! - e1[2]! * e2[1]!,
      e1[2]! * e2[0]! - e1[0]! * e2[2]!,
      e1[0]! * e2[1]! - e1[1]! * e2[0]!,
    ];
    for (const v of [a, b, c])
      for (let k = 0; k < 3; k++) faceSum[3 * v + k] = faceSum[3 * v + k]! + n[k]!;
  }
  // Aynı konumdaki tepe noktaları (dikiş, kutup) toplamı paylaşır
  const groups = new Map<string, number[]>();
  const q = 1e-7 * span;
  for (let v = 0; v < pos.length / 3; v++) {
    const key = `${Math.round(pos[3 * v]! / q)},${Math.round(pos[3 * v + 1]! / q)},${Math.round(pos[3 * v + 2]! / q)}`;
    const g = groups.get(key);
    if (g) g.push(v);
    else groups.set(key, [v]);
  }
  const shared = new Float64Array(pos.length);
  for (const g of groups.values()) {
    const s = [0, 1, 2].map((k) => g.reduce((acc, v) => acc + faceSum[3 * v + k]!, 0));
    for (const v of g) for (let k = 0; k < 3; k++) shared[3 * v + k] = s[k]!;
  }

  const normals = new Float32Array(pos.length);
  const hu = 0.25 * du;
  const hv = 0.25 * dv;
  for (let v = 0; v < pos.length / 3; v++) {
    let n: number[];
    const u = u0 + uv[2 * v]! * (u1 - u0);
    const w = v0 + uv[2 * v + 1]! * (v1 - v0);
    const a = f(u + hu, w);
    const b = f(u - hu, w);
    const c = f(u, w + hv);
    const d = f(u, w - hv);
    evaluations += 4;
    const ru = [0, 1, 2].map((k) => a[k]! - b[k]!);
    const rv = [0, 1, 2].map((k) => c[k]! - d[k]!);
    const cr = [
      ru[1]! * rv[2]! - ru[2]! * rv[1]!,
      ru[2]! * rv[0]! - ru[0]! * rv[2]!,
      ru[0]! * rv[1]! - ru[1]! * rv[0]!,
    ];
    const len = Math.hypot(cr[0]!, cr[1]!, cr[2]!);
    const scale = Math.hypot(...ru) * Math.hypot(...rv);
    // Kutupta (r_u ya da r_v ≈ 0) ve tanım sınırında komşu üçgenlerin ortalaması
    if (Number.isFinite(len) && len > 1e-6 * scale && scale > 1e-12 * span * span) n = cr;
    else n = [shared[3 * v]!, shared[3 * v + 1]!, shared[3 * v + 2]!];
    const l = Math.hypot(n[0]!, n[1]!, n[2]!);
    if (l > 0) for (let k = 0; k < 3; k++) normals[3 * v + k] = n[k]! / l;
  }

  return {
    positions: Float32Array.from(pos),
    normals,
    indices: Uint32Array.from(indices),
    params: Float32Array.from(uv),
    adaptive: { leaves: leaves.length, lattice: L, evaluations, wrapU, wrapV },
  };
}
