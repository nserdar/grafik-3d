import type { Axis, Vec3 } from '../core/classify.ts';
import type { Params } from '../core/compile.ts';
import {
  curvatureValue,
  explicitCurvature,
  implicitCurvature,
  parametricCurvature,
  withPrincipal,
  type CurvatureMode,
  type Curvatures,
} from '../core/curvature.ts';
import { bindDual, dualSize, type DualSource } from '../core/dual.ts';
import { extent, weld } from '../export/meshOps.ts';
import type { Bounds } from '../core/bounds.ts';
import type { SurfaceJet } from '../core/probe.ts';
import { EXPLICIT_INPUTS } from './explicit.ts';
import { patchGaussBonnet, type BoundaryCheck } from './gaussBonnet.ts';
import type { MeshData } from './mesh.ts';
import { mapColors } from './sliceMap.ts';

/**
 * Yüzeyi eğriliğe göre boyama (worker'da, ağ kurulduktan sonra). Türevler dual sayılarla
 * kesin (order 2): açık yüzeyde f'nin, örtükte F'nin (Goldman), parametrikte bileşenlerin
 * birinci ve ikinci türevleri. Renk ıraksak (negatif mavi, sıfır beyaz, pozitif kırmızı).
 */
export type CurvatureSpec =
  | { kind: 'explicit'; mode: CurvatureMode; axis: Axis; d2: DualSource }
  | { kind: 'implicit'; mode: CurvatureMode; d2: DualSource }
  | {
      kind: 'surface';
      mode: CurvatureMode;
      d2: Vec3<DualSource>;
      u: readonly [number, number];
      v: readonly [number, number];
    };

const AXIS_INDEX = { x: 0, y: 1, z: 2 } as const;

/** Düğüm başına eğrilik değeri (tanımsızsa NaN). */
/**
 * Düğüm başına K ve H; `J` alan elemanı (açıkta √(1 + f_x² + f_y²) xy düzleminde, parametrikte
 * |r_u × r_v| ölçekli (u, v) düzleminde). Örtükte harita yok: alan doğrudan üçgenlerden.
 */
export interface CurvatureSamples {
  K: Float64Array;
  H: Float64Array;
  J: Float64Array | null;
}

export function curvatureSamples(
  mesh: MeshData,
  spec: CurvatureSpec,
  params: Params,
): CurvatureSamples {
  const pos = mesh.positions;
  const count = pos.length / 3;
  const K = new Float64Array(count).fill(NaN);
  const H = new Float64Array(count).fill(NaN);
  const put = (k: number, c: Curvatures) => {
    K[k] = c.K;
    H[k] = c.H;
  };
  if (spec.kind === 'explicit') {
    const J = new Float64Array(count).fill(NaN);
    const f = bindDual(spec.d2, params);
    const buf = new Float64Array(dualSize(2, 2));
    const [a, b] = EXPLICIT_INPUTS[spec.axis].map((n) => AXIS_INDEX[n as 'x' | 'y' | 'z']);
    for (let k = 0; k < count; k++) {
      f(pos[3 * k + a!]!, pos[3 * k + b!]!, buf);
      put(k, explicitCurvature(buf[1]!, buf[2]!, buf[3]!, buf[4]!, buf[5]!));
      J[k] = Math.sqrt(1 + buf[1]! ** 2 + buf[2]! ** 2);
    }
    return { K, H, J };
  }
  if (spec.kind === 'implicit') {
    const f = bindDual(spec.d2, params);
    const buf = new Float64Array(dualSize(3, 2));
    for (let k = 0; k < count; k++) {
      f(pos[3 * k]!, pos[3 * k + 1]!, pos[3 * k + 2]!, buf);
      put(
        k,
        implicitCurvature(
          [buf[1]!, buf[2]!, buf[3]!],
          [buf[4]!, buf[5]!, buf[6]!, buf[7]!, buf[8]!, buf[9]!],
        ),
      );
    }
    return { K, H, J: null };
  }
  // Parametrik: düğümün (u, v) değeri ağdaki ölçekli parametrelerden
  const J = new Float64Array(count).fill(NaN);
  const uv = mesh.params;
  if (!uv) return { K, H, J };
  const fs = spec.d2.map((d) => bindDual(d, params));
  const bufs = [0, 1, 2].map(() => new Float64Array(dualSize(2, 2)));
  const du = spec.u[1] - spec.u[0];
  const dv = spec.v[1] - spec.v[0];
  for (let k = 0; k < count; k++) {
    const u = spec.u[0] + uv[2 * k]! * du;
    const v = spec.v[0] + uv[2 * k + 1]! * dv;
    fs.forEach((f, i) => f(u, v, bufs[i]!));
    const col = (j: number) => [bufs[0]![j]!, bufs[1]![j]!, bufs[2]![j]!] as const;
    const ru = col(1);
    const rv = col(2);
    put(k, parametricCurvature(ru, rv, col(3), col(4), col(5)));
    // Ölçekli (u, v) birim karesinde alan elemanı: |r_u × r_v|·Δu·Δv
    J[k] =
      Math.hypot(
        ru[1] * rv[2] - ru[2] * rv[1],
        ru[2] * rv[0] - ru[0] * rv[2],
        ru[0] * rv[1] - ru[1] * rv[0],
      ) * Math.abs(du * dv);
  }
  return { K, H, J };
}

export function curvatureValues(mesh: MeshData, spec: CurvatureSpec, params: Params): Float64Array {
  const { K, H } = curvatureSamples(mesh, spec, params);
  return K.map((k, i) => curvatureValue(withPrincipal(k, H[i]!), spec.mode));
}

/** Sayısal öz-denetim: Gauss–Bonnet ve minimal yüzey göstergeleri. */
export interface CurvatureStats {
  /** ∫∫K dA (çizilen parça üzerinde) */
  totalK: number;
  /** Çizilen parçanın alanı */
  area: number;
  /** max |H| (sonlu düğümlerde) */
  maxH: number;
  /** Ağ kapalıysa (sınır kenarı yok) Euler karakteristiği V − E + F; açıksa null. */
  chi: number | null;
  /**
   * Açık yüzeyde parametre dikdörtgeni üzerinde sınırlı Gauss–Bonnet (∫∫K dA + ∮k_g ds + Σθ = 2π);
   * örtükte, kapalı ağda ya da sınırda tekil nokta varsa yok.
   */
  boundary?: BoundaryCheck;
}

/**
 * Üçgen başına: harita alanı × köşe ortalaması (K·J), yani düğüm değerleriyle yamuk kuralı.
 * Açıkta harita xy (ağdaki konumlar), parametrikte ölçekli (u, v); örtükte 3B üçgen alanı × K.
 */
export function curvatureStats(
  mesh: MeshData,
  spec: CurvatureSpec,
  samples: CurvatureSamples,
): CurvatureStats {
  const { K, H, J } = samples;
  const pos = mesh.positions;
  const idx = mesh.indices;
  const uv = mesh.params;
  const [a, b] =
    spec.kind === 'explicit'
      ? EXPLICIT_INPUTS[spec.axis].map((n) => AXIS_INDEX[n as 'x' | 'y' | 'z'])
      : [0, 1];
  const chartArea = (i: number, j: number, k: number) => {
    if (spec.kind === 'surface' && uv) {
      return (
        Math.abs(
          (uv[2 * j]! - uv[2 * i]!) * (uv[2 * k + 1]! - uv[2 * i + 1]!) -
            (uv[2 * k]! - uv[2 * i]!) * (uv[2 * j + 1]! - uv[2 * i + 1]!),
        ) / 2
      );
    }
    if (spec.kind === 'explicit') {
      const x = (n: number) => pos[3 * n + a!]!;
      const y = (n: number) => pos[3 * n + b!]!;
      return Math.abs((x(j) - x(i)) * (y(k) - y(i)) - (x(k) - x(i)) * (y(j) - y(i))) / 2;
    }
    return triangleArea(pos, i, j, k);
  };
  let totalK = 0;
  let area = 0;
  for (let t = 0; t < idx.length; t += 3) {
    const tri = [idx[t]!, idx[t + 1]!, idx[t + 2]!];
    const w = tri.map((n) => (J ? J[n]! : 1));
    const g = tri.map((n, m) => K[n]! * w[m]!);
    if (!g.every(Number.isFinite)) continue;
    const s = chartArea(tri[0]!, tri[1]!, tri[2]!);
    totalK += (s * (g[0]! + g[1]! + g[2]!)) / 3;
    area += (s * (w[0]! + w[1]! + w[2]!)) / 3;
  }
  let maxH = 0;
  for (const h of H) if (Number.isFinite(h)) maxH = Math.max(maxH, Math.abs(h));
  return { totalK, area, maxH, chi: eulerCharacteristic(pos, idx) };
}

function triangleArea(pos: Float32Array, i: number, j: number, k: number) {
  const e1 = [0, 1, 2].map((c) => pos[3 * j + c]! - pos[3 * i + c]!);
  const e2 = [0, 1, 2].map((c) => pos[3 * k + c]! - pos[3 * i + c]!);
  return (
    Math.hypot(
      e1[1]! * e2[2]! - e1[2]! * e2[1]!,
      e1[2]! * e2[0]! - e1[0]! * e2[2]!,
      e1[0]! * e2[1]! - e1[1]! * e2[0]!,
    ) / 2
  );
}

/**
 * Kaynaklanmış ağın Euler karakteristiği; sınır kenarı varsa (açık yüzey) null. Dikiş
 * (parametrik u = 0 ↔ 2π) ve kutuplar (tek noktaya büzülen satır) kaynakla birleşir; yozlaşan
 * üçgenler sayılmaz.
 */
export function eulerCharacteristic(positions: Float32Array, indices: Uint32Array): number | null {
  if (indices.length === 0) return null;
  const { min, max } = extent(positions);
  const diag = Math.hypot(max[0] - min[0], max[1] - min[1], max[2] - min[2]);
  const tolerance = Math.max(diag * 1e-6, 1e-9);
  const welded = weld(positions, tolerance);
  const map = welded.indices;
  const edges = new Map<string, number>();
  const used = new Set<number>();
  let faces = 0;
  for (let t = 0; t < indices.length; t += 3) {
    const v = [map[indices[t]!]!, map[indices[t + 1]!]!, map[indices[t + 2]!]!];
    if (v[0] === v[1] || v[1] === v[2] || v[0] === v[2]) continue;
    faces++;
    for (let k = 0; k < 3; k++) {
      used.add(v[k]!);
      const p = v[k]!;
      const q = v[(k + 1) % 3]!;
      const key = p < q ? `${p},${q}` : `${q},${p}`;
      edges.set(key, (edges.get(key) ?? 0) + 1);
    }
  }
  for (const n of edges.values()) if (n !== 2) return null;
  return used.size - edges.size + faces;
}

/** Ağa eğrilik renkleri ve gösterge aralığını ekler. */
/** Spec'ten r(u, v) jeti ve parametre dikdörtgeni (açıkta tanım kutusu); örtükte yok. */
function patchOf(
  spec: CurvatureSpec,
  params: Params,
  bounds: Bounds | undefined,
): { jet: SurfaceJet; u: [number, number]; v: [number, number] } | null {
  if (spec.kind === 'surface') {
    const fs = spec.d2.map((d) => bindDual(d, params));
    const tmp = new Float64Array(dualSize(2, 2));
    return {
      jet: (u, v, out) => {
        for (let i = 0; i < 3; i++) {
          fs[i]!(u, v, tmp);
          out.set(tmp, 6 * i);
        }
      },
      u: [spec.u[0], spec.u[1]],
      v: [spec.v[0], spec.v[1]],
    };
  }
  if (spec.kind === 'explicit' && bounds) {
    const f = bindDual(spec.d2, params);
    const tmp = new Float64Array(dualSize(2, 2));
    const names = EXPLICIT_INPUTS[spec.axis] as readonly ('x' | 'y' | 'z')[];
    const [a, b] = names.map((n) => AXIS_INDEX[n]);
    const c = AXIS_INDEX[spec.axis as 'x' | 'y' | 'z'];
    return {
      jet: (u, v, out) => {
        f(u, v, tmp);
        out.set([u, 1, 0, 0, 0, 0], 6 * a!);
        out.set([v, 0, 1, 0, 0, 0], 6 * b!);
        out.set(tmp, 6 * c);
      },
      u: [bounds[names[0]!][0], bounds[names[0]!][1]],
      v: [bounds[names[1]!][0], bounds[names[1]!][1]],
    };
  }
  return null;
}

export function withCurvatureColors(
  mesh: MeshData,
  spec: CurvatureSpec,
  params: Params,
  bounds?: Bounds,
): MeshData {
  const samples = curvatureSamples(mesh, spec, params);
  const values = samples.K.map((k, i) =>
    curvatureValue(withPrincipal(k, samples.H[i]!), spec.mode),
  );
  const { colors, range } = mapColors(values, 'diverging');
  return {
    ...mesh,
    colors,
    ...(range ? { curvatureRange: range } : {}),
    curvatureStats: withBoundary(curvatureStats(mesh, spec, samples), spec, params, bounds),
  };
}

/** Açık yüzeyde sınır terimli Gauss–Bonnet'i ekler (kapalıda χ denetimi yeterli). */
function withBoundary(
  stats: CurvatureStats,
  spec: CurvatureSpec,
  params: Params,
  bounds: Bounds | undefined,
): CurvatureStats {
  if (stats.chi !== null) return stats;
  const patch = patchOf(spec, params, bounds);
  const boundary = patch && patchGaussBonnet(patch.jet, patch.u, patch.v);
  return boundary ? { ...stats, boundary } : stats;
}
