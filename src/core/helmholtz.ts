/**
 * Helmholtz ayrışımı (kutuda): F = G + S, G = −∇φ eğrisiz (∇ × G = 0), S ıraksamasız
 * (∇ · S = 0). φ, kutudaki ρ = ∇ · F kaynağının Newton potansiyeli:
 *   φ(r) = (1/4π) ∭ ρ(r′) / |r − r′| dV′,   G(r) = (1/4π) ∭ ρ(r′) (r − r′)/|r − r′|³ dV′
 * Kutu içinde ∇ · G = ρ = ∇ · F olduğundan S = F − G ıraksamasız. Kutuda ayrışım tek değildir
 * (hem eğrisiz hem ıraksamasız harmonik alanlar iki tarafa da yazılabilir); bu seçim "serbest
 * uzay" ayrışımıdır: kaynağı tamamen kutu içindeki alanda G, F'nin gradyan kısmının aynısıdır.
 *
 * Sayısal: ρ hücre merkezlerinde merkezi farkla (n³ hücre); φ, sıfır dolgulu (2n)³ ızgarada
 * FFT konvolüsyonuyla (Hockney: serbest uzay Green fonksiyonu 1/4π|r|, öz hücre terimi
 * küpte 1/r ortalaması); G = −∇φ ızgarada merkezi farkla, arada üç doğrusal ara değer.
 */
import type { FieldEval } from './flux.ts';

export interface Box {
  x: readonly [number, number];
  y: readonly [number, number];
  z: readonly [number, number];
}

export interface HelmholtzOptions {
  /** Kenar başına hücre (2'nin kuvveti olmalı değil; dolgu 2'nin kuvvetine yuvarlanır). */
  cells?: number;
}

export interface HelmholtzSplit {
  /** Eğrisiz parça G = −∇φ. */
  grad: FieldEval;
  /** Iraksamasız parça S = F − G. */
  solenoidal: FieldEval;
}

/** Birim küpte (merkezli) ∭ 1/r dV. */
const CUBE_SELF = 2.3800772;

export function helmholtzSplit(f: FieldEval, box: Box, o: HelmholtzOptions = {}): HelmholtzSplit {
  const n = o.cells ?? 32;
  const lo = [box.x[0], box.y[0], box.z[0]];
  const size = [box.x[1] - box.x[0], box.y[1] - box.y[0], box.z[1] - box.z[0]];
  const h = size.map((s) => s / n) as [number, number, number];
  const dV = h[0] * h[1] * h[2];
  const center = (axis: number, i: number) => lo[axis]! + (i + 0.5) * h[axis]!;

  // ρ = ∇ · F hücre merkezlerinde
  const d = 1e-3 * Math.min(...h);
  const out = new Float64Array(3);
  const comp = (x: number, y: number, z: number, k: number) => {
    f(x, y, z, out);
    return out[k]!;
  };
  let P = 1;
  while (P < 2 * n) P *= 2;
  const re = new Float64Array(P * P * P);
  const im = new Float64Array(P * P * P);
  const at = (i: number, j: number, k: number) => (i * P + j) * P + k;
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) {
      for (let k = 0; k < n; k++) {
        const x = center(0, i);
        const y = center(1, j);
        const z = center(2, k);
        const div =
          (comp(x + d, y, z, 0) - comp(x - d, y, z, 0)) / (2 * d) +
          (comp(x, y + d, z, 1) - comp(x, y - d, z, 1)) / (2 * d) +
          (comp(x, y, z + d, 2) - comp(x, y, z - d, 2)) / (2 * d);
        re[at(i, j, k)] = Number.isFinite(div) ? div : 0;
      }
    }
  }
  // Çekirdek K(r) dV / 4π, dolgulu ızgarada sarmalı uzaklıklarla
  const kre = new Float64Array(P * P * P);
  const kim = new Float64Array(P * P * P);
  const off = (i: number) => (i <= P / 2 ? i : i - P);
  const self = (CUBE_SELF * Math.cbrt(dV) ** 2) / (4 * Math.PI);
  for (let i = 0; i < P; i++) {
    for (let j = 0; j < P; j++) {
      for (let k = 0; k < P; k++) {
        const r = Math.hypot(off(i) * h[0], off(j) * h[1], off(k) * h[2]);
        kre[at(i, j, k)] = r === 0 ? self : dV / (4 * Math.PI * r);
      }
    }
  }
  fft3(re, im, P, false);
  fft3(kre, kim, P, false);
  for (let q = 0; q < re.length; q++) {
    const a = re[q]! * kre[q]! - im[q]! * kim[q]!;
    const b = re[q]! * kim[q]! + im[q]! * kre[q]!;
    re[q] = a;
    im[q] = b;
  }
  fft3(re, im, P, true);
  // φ hücre merkezlerinde (n³)
  const phi = (i: number, j: number, k: number) => re[at(i, j, k)]!;

  // G = −∇φ hücre merkezlerinde: içeride merkezi, kenarda tek yanlı fark
  const grid = new Float64Array(n * n * n * 3);
  const diff = (i: number, step: (t: number) => number, hh: number) => {
    if (i === 0) return (step(1) - step(0)) / hh;
    if (i === n - 1) return (step(n - 1) - step(n - 2)) / hh;
    return (step(i + 1) - step(i - 1)) / (2 * hh);
  };
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) {
      for (let k = 0; k < n; k++) {
        const o3 = 3 * ((i * n + j) * n + k);
        grid[o3] = -diff(i, (t) => phi(t, j, k), h[0]);
        grid[o3 + 1] = -diff(j, (t) => phi(i, t, k), h[1]);
        grid[o3 + 2] = -diff(k, (t) => phi(i, j, t), h[2]);
      }
    }
  }

  const grad: FieldEval = (x, y, z, res) => {
    const u = [(x - lo[0]!) / h[0] - 0.5, (y - lo[1]!) / h[1] - 0.5, (z - lo[2]!) / h[2] - 0.5];
    const inside = [x, y, z].every((v, a) => v >= lo[a]! - 1e-9 && v <= lo[a]! + size[a]! + 1e-9);
    if (!inside) {
      res[0] = res[1] = res[2] = NaN;
      return;
    }
    // Kenardaki yarım hücrede en yakın merkeze kırpılır
    const c = u.map((t) => Math.min(n - 1, Math.max(0, t)));
    const i = Math.min(n - 2, Math.floor(c[0]!));
    const j = Math.min(n - 2, Math.floor(c[1]!));
    const k = Math.min(n - 2, Math.floor(c[2]!));
    const a = c[0]! - i;
    const b = c[1]! - j;
    const e = c[2]! - k;
    for (let q = 0; q < 3; q++) {
      let v = 0;
      for (let di = 0; di < 2; di++) {
        for (let dj = 0; dj < 2; dj++) {
          for (let dk = 0; dk < 2; dk++) {
            const w = (di ? a : 1 - a) * (dj ? b : 1 - b) * (dk ? e : 1 - e);
            if (w) v += w * grid[3 * (((i + di) * n + (j + dj)) * n + (k + dk)) + q]!;
          }
        }
      }
      res[q] = v;
    }
  };
  const tmp = new Float64Array(3);
  const solenoidal: FieldEval = (x, y, z, res) => {
    f(x, y, z, res);
    grad(x, y, z, tmp);
    res[0] = res[0]! - tmp[0]!;
    res[1] = res[1]! - tmp[1]!;
    res[2] = res[2]! - tmp[2]!;
  };
  return { grad, solenoidal };
}

/** Yerinde 3B karmaşık FFT (P 2'nin kuvveti); ters dönüşüm 1/P³ ile ölçeklenir. */
function fft3(re: Float64Array, im: Float64Array, P: number, inverse: boolean): void {
  const lr = new Float64Array(P);
  const li = new Float64Array(P);
  for (let axis = 0; axis < 3; axis++) {
    const stride = axis === 0 ? P * P : axis === 1 ? P : 1;
    for (let a = 0; a < P; a++) {
      for (let b = 0; b < P; b++) {
        const base = axis === 0 ? a * P + b : axis === 1 ? a * P * P + b : a * P * P + b * P;
        for (let t = 0; t < P; t++) {
          lr[t] = re[base + t * stride]!;
          li[t] = im[base + t * stride]!;
        }
        fft1(lr, li, inverse);
        for (let t = 0; t < P; t++) {
          re[base + t * stride] = lr[t]!;
          im[base + t * stride] = li[t]!;
        }
      }
    }
  }
  if (inverse) {
    const s = 1 / (P * P * P);
    for (let q = 0; q < re.length; q++) {
      re[q] = re[q]! * s;
      im[q] = im[q]! * s;
    }
  }
}

/** Yinelemeli radix-2 Cooley–Tukey. */
function fft1(re: Float64Array, im: Float64Array, inverse: boolean): void {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) {
      [re[i], re[j]] = [re[j]!, re[i]!];
      [im[i], im[j]] = [im[j]!, im[i]!];
    }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const ang = ((inverse ? 2 : -2) * Math.PI) / len;
    const wr = Math.cos(ang);
    const wi = Math.sin(ang);
    for (let i = 0; i < n; i += len) {
      let cr = 1;
      let ci = 0;
      for (let k = 0; k < len / 2; k++) {
        const a = i + k;
        const b = a + len / 2;
        const tr = re[b]! * cr - im[b]! * ci;
        const ti = re[b]! * ci + im[b]! * cr;
        re[b] = re[a]! - tr;
        im[b] = im[a]! - ti;
        re[a] = re[a]! + tr;
        im[a] = im[a]! + ti;
        const nr = cr * wr - ci * wi;
        ci = cr * wi + ci * wr;
        cr = nr;
      }
    }
  }
}
