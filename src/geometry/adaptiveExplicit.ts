/**
 * Açık yüzey (axis = f(a, b)) için quadtree uyarlamalı ağ ve süreksizlik kırma.
 *
 * - Kaba ızgara (BASE × BASE hücre) hata ölçütüyle en fazla MAX_DEPTH kez dörde bölünür:
 *   hücre merkezinde ve kenar ortalarında f, köşelerin çift doğrusal ara değerinden
 *   TOLERANCE × (eksen aralığı) kadar saparsa. Kısmen tanımlı hücreler en ince düzeye iner.
 * - Çatlaksız üçgenleme: yaprak hücreler kafes (BASE · 2^MAX_DEPTH) üzerindedir; büyük
 *   yaprak, merkezinden kenarındaki bütün kullanılan kafes noktalarına yelpaze olarak
 *   üçgenlenir (komşunun asılı köşeleri dahil), T-birleşimi kalmaz.
 * - Süreksizlik: en ince hücrenin bir kenarında |Δf| büyükse kenar ikiye bölmeyle daraltılır;
 *   sıçrama aralık 2⁻¹⁰'a inince de yarısından büyük kalıyorsa kenar süreksizdir ve hücre
 *   çizilmez (tan x, 1/x, taban fonksiyonu gibi yerlerde dik "perde" oluşmaz). Sürekli dik
 *   fonksiyonda sıçrama her bölmede yarıya iner, kırılmaz.
 * - Tanım kümesinin kenarı (sqrt(16 − x² − y²)) en ince hücrelerde ikiye bölmeyle bulunur.
 * - Kafes noktalarında normal f'nin merkezi farkından (kaba yaprakta da düzgün gölge);
 *   tanım sınırı ve türevi tanımsız noktalarda üçgenlerin alan ağırlıklı ortalaması.
 *   Sarım eksenin + yönüne bakar.
 */
import type { Axis } from '../core/classify.ts';
import type { Bounds } from '../core/bounds.ts';
import { EXPLICIT_INPUTS } from './explicit.ts';
import type { MeshData } from './mesh.ts';

const BASE = 32;
const MAX_DEPTH = 3;
/** Çift doğrusal ara değerden izin verilen sapma (eksen aralığına oranla). */
const TOLERANCE = 5e-4;
/** En ince hücre kenarında süreksizlik adayı sayılan sıçrama (eksen aralığına oranla). */
const JUMP = 0.02;
const JUMP_STEPS = 10;
const BOUNDARY_STEPS = 12;

export interface AdaptiveExplicitInfo {
  leaves: number;
  /** Eşdeğer düzgün ızgara (kenar başına hücre). */
  lattice: number;
  /** Süreksiz diye çizilmeyen en ince hücre sayısı. */
  broken: number;
  evaluations: number;
}

export function adaptiveExplicit(
  f: (a: number, b: number) => number,
  axis: Axis,
  bounds: Bounds,
  options: { base?: number; depth?: number } = {},
): MeshData & { adaptive: AdaptiveExplicitInfo } {
  const base = options.base ?? BASE;
  const depth = options.depth ?? MAX_DEPTH;
  const L = base << depth;
  const M = L + 1;
  const [ia, ib] = EXPLICIT_INPUTS[axis];
  const [a0, a1] = bounds[ia];
  const [b0, b1] = bounds[ib];
  const [lo, hi] = bounds[axis];
  const margin = hi - lo;
  const da = (a1 - a0) / L;
  const db = (b1 - b0) / L;
  const tol = TOLERANCE * (hi - lo);
  const jumpTol = JUMP * (hi - lo);
  const offset = { x: 0, y: 1, z: 2 } as const;
  let evaluations = 0;

  const sample = (a: number, b: number) => {
    evaluations++;
    const w = f(a, b);
    return Number.isFinite(w) ? Math.min(hi + margin, Math.max(lo - margin, w)) : NaN;
  };
  const values = new Float64Array(M * M);
  const known = new Uint8Array(M * M);
  const w = (i: number, j: number) => {
    const k = i + j * M;
    if (!known[k]) {
      values[k] = sample(a0 + i * da, b0 + j * db);
      known[k] = 1;
    }
    return values[k]!;
  };

  // Yapraklar: (i, j, boy) kafes biriminde
  const leaves: [number, number, number][] = [];
  const refine = (i: number, j: number, s: number) => {
    const c = [w(i, j), w(i + s, j), w(i, j + s), w(i + s, j + s)];
    if (s === 1) {
      leaves.push([i, j, s]);
      return;
    }
    const h = s / 2;
    const mid = [w(i + h, j + h), w(i + h, j), w(i + h, j + s), w(i, j + h), w(i + s, j + h)];
    const expect = [
      (c[0]! + c[1]! + c[2]! + c[3]!) / 4,
      (c[0]! + c[1]!) / 2,
      (c[2]! + c[3]!) / 2,
      (c[0]! + c[2]!) / 2,
      (c[1]! + c[3]!) / 2,
    ];
    let split = false;
    for (let q = 0; q < 5 && !split; q++) {
      const v = mid[q]!;
      const e = expect[q]!;
      // Tanımsız nokta ya da sapma: böl
      if (!Number.isFinite(v) || !Number.isFinite(e) || Math.abs(v - e) > tol) split = true;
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

  // Kullanılan kafes noktaları: yaprak köşeleri
  const used = new Uint8Array(M * M);
  for (const [i, j, s] of leaves) {
    used[i + j * M] = 1;
    used[i + s + j * M] = 1;
    used[i + (j + s) * M] = 1;
    used[i + s + (j + s) * M] = 1;
  }

  const pos: number[] = [];
  const vertexOf = new Int32Array(M * M).fill(-1);
  const toXyz = (a: number, b: number, value: number) => {
    const p = [0, 0, 0];
    p[offset[ia]] = a;
    p[offset[ib]] = b;
    p[offset[axis]] = value;
    return p;
  };
  const lattice = (i: number, j: number): number => {
    const k = i + j * M;
    let v = vertexOf[k]!;
    if (v < 0) {
      v = pos.length / 3;
      pos.push(...toXyz(a0 + i * da, b0 + j * db, w(i, j)));
      vertexOf[k] = v;
    }
    return v;
  };
  const free = (a: number, b: number, value: number) => {
    pos.push(...toXyz(a, b, value));
    return pos.length / 3 - 1;
  };

  /** Kenar (p → q, kafes) süreksiz mi: sıçrama daraltıldıkça yarıya inmiyorsa evet. */
  const brokenEdge = new Map<number, boolean>();
  const isBroken = (p: [number, number], q: [number, number]): boolean => {
    const kp = p[0] + p[1] * M;
    const kq = q[0] + q[1] * M;
    const key = Math.min(kp, kq) * M * M + Math.max(kp, kq);
    const hit = brokenEdge.get(key);
    if (hit !== undefined) return hit;
    let ta = 0;
    let tb = 1;
    let fa = w(...p);
    let fb = w(...q);
    const jump0 = Math.abs(fb - fa);
    let broken = false;
    if (jump0 > jumpTol) {
      const pa = [a0 + p[0] * da, b0 + p[1] * db];
      const pb = [a0 + q[0] * da, b0 + q[1] * db];
      broken = true;
      for (let s = 0; s < JUMP_STEPS; s++) {
        const t = (ta + tb) / 2;
        const fm = sample(pa[0]! + t * (pb[0]! - pa[0]!), pa[1]! + t * (pb[1]! - pa[1]!));
        if (!Number.isFinite(fm)) break;
        if (Math.abs(fm - fa) >= Math.abs(fb - fm)) {
          tb = t;
          fb = fm;
        } else {
          ta = t;
          fa = fm;
        }
        if (Math.abs(fb - fa) < 0.5 * jump0) {
          broken = false;
          break;
        }
      }
    }
    brokenEdge.set(key, broken);
    return broken;
  };

  /** Tanımlı p ile tanımsız q arasındaki kenarda tanım sınırına en yakın tanımlı nokta. */
  const boundaryPoints = new Map<number, number>();
  const boundaryPoint = (p: [number, number], q: [number, number]): number => {
    const key = (p[0] + p[1] * M) * M * M + (q[0] + q[1] * M);
    const hit = boundaryPoints.get(key);
    if (hit !== undefined) return hit;
    const pa = [a0 + p[0] * da, b0 + p[1] * db] as const;
    const pb = [a0 + q[0] * da, b0 + q[1] * db] as const;
    let tIn = 0;
    let tOut = 1;
    let value = w(...p);
    for (let s = 0; s < BOUNDARY_STEPS; s++) {
      const t = (tIn + tOut) / 2;
      const v = sample(pa[0] + t * (pb[0] - pa[0]), pa[1] + t * (pb[1] - pa[1]));
      if (Number.isNaN(v)) tOut = t;
      else {
        tIn = t;
        value = v;
      }
    }
    const idx = free(pa[0] + tIn * (pb[0] - pa[0]), pa[1] + tIn * (pb[1] - pa[1]), value);
    boundaryPoints.set(key, idx);
    return idx;
  };

  const indices: number[] = [];
  let broken = 0;
  const ring: [number, number][] = [];
  for (const [i, j, s] of leaves) {
    // Kenar noktaları saat yönünün tersine: alt, sağ, üst, sol
    ring.length = 0;
    for (let t = 0; t < s; t++) if (t === 0 || used[i + t + j * M]) ring.push([i + t, j]);
    for (let t = 0; t < s; t++) if (t === 0 || used[i + s + (j + t) * M]) ring.push([i + s, j + t]);
    for (let t = 0; t < s; t++)
      if (t === 0 || used[i + s - t + (j + s) * M]) ring.push([i + s - t, j + s]);
    for (let t = 0; t < s; t++) if (t === 0 || used[i + (j + s - t) * M]) ring.push([i, j + s - t]);

    if (s > 1) {
      // Bütün köşe ve merkez tanımlı (kısmen tanımlı hücre en ince düzeye inmişti)
      const h = s / 2;
      const center = lattice(i + h, j + h);
      const verts = ring
        .filter(([x, y]) => Number.isFinite(w(x, y)))
        .map(([x, y]) => lattice(x, y));
      for (let t = 0; t < verts.length; t++)
        indices.push(center, verts[t]!, verts[(t + 1) % verts.length]!);
      continue;
    }

    // En ince hücre: süreksiz kenar varsa çizme; kısmen tanımlıysa tanım sınırıyla çokgen
    const corners: [number, number][] = [
      [i, j],
      [i + 1, j],
      [i + 1, j + 1],
      [i, j + 1],
    ];
    const valid = corners.map(([x, y]) => Number.isFinite(w(x, y)));
    let jump = false;
    for (let r = 0; r < 4 && !jump; r++) {
      const q = (r + 1) % 4;
      if (valid[r] && valid[q] && isBroken(corners[r]!, corners[q]!)) jump = true;
    }
    if (jump) {
      broken++;
      continue;
    }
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

  // Normaller: alan ağırlıklı yüz normallerinin toplamı (sarım + eksen yönünde)
  const nrm = new Float64Array(pos.length);
  for (let t = 0; t < indices.length; t += 3) {
    const [p, q, r] = [indices[t]!, indices[t + 1]!, indices[t + 2]!];
    const ux = pos[3 * q]! - pos[3 * p]!;
    const uy = pos[3 * q + 1]! - pos[3 * p + 1]!;
    const uz = pos[3 * q + 2]! - pos[3 * p + 2]!;
    const vx = pos[3 * r]! - pos[3 * p]!;
    const vy = pos[3 * r + 1]! - pos[3 * p + 1]!;
    const vz = pos[3 * r + 2]! - pos[3 * p + 2]!;
    const n = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
    for (const k of [p, q, r]) for (let c = 0; c < 3; c++) nrm[3 * k + c] = nrm[3 * k + c]! + n[c]!;
  }
  const normals = new Float32Array(pos.length);
  for (let k = 0; k < pos.length; k += 3) {
    const l = Math.hypot(nrm[k]!, nrm[k + 1]!, nrm[k + 2]!);
    if (l > 0) for (let c = 0; c < 3; c++) normals[k + c] = nrm[k + c]! / l;
    else normals[k + offset[axis]] = 1;
  }
  // Kafes noktaları: n ∝ (−∂f/∂a, −∂f/∂b, 1) (eksen düzeninde); kırpılmışsa dokunma
  const ha = 0.25 * da;
  const hb = 0.25 * db;
  for (let k = 0; k < M * M; k++) {
    const v = vertexOf[k]!;
    if (v < 0) continue;
    const a = pos[3 * v + offset[ia]]!;
    const b = pos[3 * v + offset[ib]]!;
    const value = pos[3 * v + offset[axis]]!;
    if (value <= lo - margin || value >= hi + margin) continue;
    const fa = (f(a + ha, b) - f(a - ha, b)) / (2 * ha);
    const fb = (f(a, b + hb) - f(a, b - hb)) / (2 * hb);
    evaluations += 4;
    const l = Math.hypot(fa, fb, 1);
    if (!Number.isFinite(l)) continue;
    normals[3 * v + offset[ia]] = -fa / l;
    normals[3 * v + offset[ib]] = -fb / l;
    normals[3 * v + offset[axis]] = 1 / l;
  }
  return {
    positions: Float32Array.from(pos),
    normals,
    indices: Uint32Array.from(indices),
    adaptive: { leaves: leaves.length, lattice: L, broken, evaluations },
  };
}
