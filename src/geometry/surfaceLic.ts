/**
 * Yüzey üzerinde LIC: vektör alanının yüzeye teğet izdüşümü parametre (u, v) uzayında
 * n × n ızgarada hesaplanır ve dilim LIC'deki çekirdekle (licIntensity) dokulanır. Teğet
 * bileşenler metrik tensörle çözülür: F ≈ a X_u + b X_v, [E F; F G][a b]ᵀ = [X_u·F, X_v·F].
 * Doku parametre uzayında eşit uzunlukta izlenir; yüzey üzerindeki çizgi boyu gerilmeye göre
 * değişir. Kapalı yüzeylerde (u ya da v periyodik) dikişte doku süreksizdir.
 */
import type { Bounds } from '../core/bounds.ts';
import type { FieldFn } from './field.ts';
import { licColors, licIntensity } from './lic.ts';
import type { MeshData } from './mesh.ts';

type Point3 = [number, number, number];

/** Yüzeyin LIC dokulu ağı (köşe renkli, ışıklı); params u/v ızgara çizgileri için. */
export function surfaceLic(
  X: (u: number, v: number) => Point3,
  uRange: readonly [number, number],
  vRange: readonly [number, number],
  field: FieldFn,
  bounds: Bounds,
  n = 256,
  log = false,
): MeshData {
  const [u0, u1] = uRange;
  const [v0, v1] = vRange;
  const hu = (u1 - u0) / (n - 1);
  const hv = (v1 - v0) / (n - 1);
  const count = n * n;
  const P = new Float64Array(3 * count).fill(NaN);
  const axes = ['x', 'y', 'z'] as const;
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const p = X(u0 + i * hu, v0 + j * hv);
      let ok = true;
      for (let c = 0; c < 3; c++) {
        const [lo, hi] = bounds[axes[c]!];
        const m = hi - lo;
        const x = p[c]!;
        if (!Number.isFinite(x) || x < lo - m || x > hi + m) ok = false;
      }
      if (ok) P.set(p, 3 * (i + j * n));
    }
  const finiteAt = (k: number) => !Number.isNaN(P[3 * k]!);
  /** Türev: X'in u±δ (v±δ) örneklerinden merkezi fark; bir yan tanımsızsa tek yönlü. */
  const du = 1e-5 * (u1 - u0 || 1);
  const dv = 1e-5 * (v1 - v0 || 1);
  const deriv = (u: number, v: number, eu: number, ev: number, out: number[]) => {
    const p = X(u + eu, v + ev);
    const m = X(u - eu, v - ev);
    const okP = p.every(Number.isFinite);
    const okM = m.every(Number.isFinite);
    const c0 = !okP || !okM ? X(u, v) : null;
    const a = okP ? p : c0!;
    const b = okM ? m : c0!;
    const h = (okP ? 1 : 0) + (okM ? 1 : 0);
    for (let c = 0; c < 3; c++) out[c] = h ? (a[c]! - b[c]!) / (h * (eu + ev)) : NaN;
  };
  const vu = new Float64Array(count).fill(NaN);
  const vv = new Float64Array(count).fill(NaN);
  const mag = new Float64Array(count).fill(NaN);
  const normals = new Float32Array(3 * count);
  const Xu = [0, 0, 0];
  const Xv = [0, 0, 0];
  const F = new Float64Array(3);
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const k = i + j * n;
      if (!finiteAt(k)) continue;
      deriv(u0 + i * hu, v0 + j * hv, du, 0, Xu);
      deriv(u0 + i * hu, v0 + j * hv, 0, dv, Xv);
      const nx = Xu[1]! * Xv[2]! - Xu[2]! * Xv[1]!;
      const ny = Xu[2]! * Xv[0]! - Xu[0]! * Xv[2]!;
      const nz = Xu[0]! * Xv[1]! - Xu[1]! * Xv[0]!;
      const nl = Math.hypot(nx, ny, nz);
      if (nl > 0) normals.set([nx / nl, ny / nl, nz / nl], 3 * k);
      F.fill(NaN);
      field(P[3 * k]!, P[3 * k + 1]!, P[3 * k + 2]!, F);
      if (!(Number.isFinite(F[0]!) && Number.isFinite(F[1]!) && Number.isFinite(F[2]!))) continue;
      const E = Xu[0]! ** 2 + Xu[1]! ** 2 + Xu[2]! ** 2;
      const Fm = Xu[0]! * Xv[0]! + Xu[1]! * Xv[1]! + Xu[2]! * Xv[2]!;
      const G = Xv[0]! ** 2 + Xv[1]! ** 2 + Xv[2]! ** 2;
      const det = E * G - Fm * Fm;
      const pu = Xu[0]! * F[0]! + Xu[1]! * F[1]! + Xu[2]! * F[2]!;
      const pv = Xv[0]! * F[0]! + Xv[1]! * F[1]! + Xv[2]! * F[2]!;
      if (!(det > 1e-12 * (E * G + 1e-300))) {
        // Tekil nokta (kutup): yön yok, doku gürültü kalır
        vu[k] = 0;
        vv[k] = 0;
        mag[k] = 0;
        continue;
      }
      const a = (G * pu - Fm * pv) / det;
      const b = (E * pv - Fm * pu) / det;
      vu[k] = a / hu;
      vv[k] = b / hv;
      mag[k] = Math.sqrt(Math.max(0, a * pu + b * pv)); // |a X_u + b X_v|
    }
  const { colors, range } = licColors(licIntensity(vu, vv, n), mag, log);
  const tris: number[] = [];
  for (let j = 0; j < n - 1; j++)
    for (let i = 0; i < n - 1; i++) {
      const k = i + j * n;
      if (finiteAt(k) && finiteAt(k + 1) && finiteAt(k + n) && finiteAt(k + n + 1))
        tris.push(k, k + 1, k + n + 1, k, k + n + 1, k + n);
    }
  const params = new Float32Array(2 * count);
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) params.set([i / (n - 1), j / (n - 1)], 2 * (i + j * n));
  const positions = new Float32Array(3 * count);
  for (let k = 0; k < 3 * count; k++) positions[k] = Number.isNaN(P[k]!) ? 0 : P[k]!;
  return {
    positions,
    normals,
    indices: Uint32Array.from(tris),
    colors,
    params,
    ...(range ? { range } : {}),
  };
}
