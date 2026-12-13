import type { CurvatureStats } from './curvatureMap.ts';
import type { DistanceInfo } from './heatGeodesic.ts';
import type { InstanceData } from './field.ts';

/** Yörüngenin enerji bilgisi (m = 1 birimleri). */
/** frenet(κ, τ) eğrisinin bilgisi. */
export interface FrenetInfo {
  /** Çizilen yay uzunluğu (tanımsız κ/τ'da erken biterse kısa). */
  length: number;
  /** İstenen yay uzunluğu (s aralığı). */
  requested: number;
  /** s aralığının başı (erken bitişte durulan s = start + length). */
  start: number;
  /** |r(s₁) − r(s₀)|: kapanma açığı. */
  gap: number;
  /** Çatının ortonormallikten sapması. */
  drift: number;
}

export interface ParticleInfo {
  ke0: number;
  ke1: number;
  work: number;
  /** Boris enerji dengesi hatası (göreli) */
  drift: number;
  /** Aynı adımla RK4'ün hatası (karşılaştırma) */
  rk4: number;
  /** Yörünge erken bittiyse (tanımsız alan) true */
  stopped: boolean;
}
/** Sahneden bağımsız üçgen ağı; worker'dan kopyalanmadan aktarılabilir diziler. */
export interface MeshData {
  positions: Float32Array;
  normals: Float32Array;
  indices: Uint32Array;
  /**
   * Parametrik yüzeylerde düğümün (u, v) değeri, aralığa göre [0, 1]'e ölçekli; yüzey
   * üzerindeki u/v ızgara çizgileri bundan çizilir.
   */
  params?: Float32Array;
  /** Varsa ağ tek bir örnektir; sahne bu matrislerle çoğaltarak çizer (vektör alanı). */
  instances?: InstanceData;
  /** Düğüm başına doğrusal RGB; varsa nesne rengi yerine kullanılır. */
  colors?: Float32Array;
  /** Aynı nesneyle birlikte çizilen ek ağlar (vektör alanında akım çizgileri, dilim haritası, curl okları). */
  extras?: MeshData[];
  /** Ek ağın rolü: renk ölçeği göstergesi hangi değerin olduğunu buradan bilir. */
  role?: 'stream' | 'map' | 'curl' | 'equipotential' | 'section' | 'intersection' | 'projection';
  /** Eğriliğe göre boyamada renk ölçeğinin aralığı (sıfıra göre simetrik). */
  curvatureRange?: [number, number];
  /** Eğriliğe göre boyamada sayısal öz-denetim (∫∫K dA, max |H|, χ). */
  curvatureStats?: CurvatureStats;
  /** Jeodezik uzaklık boyaması (ısı yöntemi): en büyük uzaklık, bant aralığı, kaynak. */
  distance?: DistanceInfo;
  /** Renk ölçeğinin değer aralığı (akım çizgilerinde |F|, dilim haritasında gösterilen büyüklük). */
  range?: [number, number];
  /** Dilim haritasında kontur aralığı (düzeyler bunun katları). */
  contourStep?: number;
  /** Nesne rengi yerine bu renk (curl okları gibi ayrı katmanlar). */
  color?: string;
  /** Işıksız çiz: renk haritasında renkler gölgelenmeden okunsun. */
  unlit?: boolean;
  /** Sabit saydamlık (eşpotansiyel yüzeyler gibi katmanlar). */
  opacity?: number;
  /** Parçacık yörüngesi: enerji dengesi ve karşılaştırma (satırda gösterilir). */
  frenet?: FrenetInfo;
  particle?: ParticleInfo;
}

/**
 * Tanımlı `from` düğümü ile tanımsız `to` düğümü arasındaki kenarda tanım kümesinin
 * sınırına en yakın tanımlı noktayı döndürür (ör. ikiye bölmeyle). İsteğe bağlı dördüncü
 * değer noktanın kenar üzerindeki konumudur (0 = from, 1 = to); (u, v) ara değeri için.
 */
export type BoundaryFn = (
  from: number,
  to: number,
) => readonly [number, number, number] | readonly [number, number, number, number] | null;

/**
 * nu × nv'lik düzenli ızgaradan üçgen ağı kurar. `points` her düğüm için (x, y, z)
 * içerir, satır düzeni i + j·nu'dur; tanımsız düğümler NaN'dır.
 *
 * - Dört köşesi tanımlı hücre 2 üçgen verir.
 * - Kısmen tanımlı hücrede `boundary` verilmişse tanımlılık üzerinde "marching squares"
 *   yapılır: tanımlı köşeler ve kenarlardaki sınır noktalarından oluşan çokgen üçgenlenir.
 *   Böylece sqrt(16 - x² - y²) gibi yüzeylerin kenarı testere dişi değil düzgün olur.
 *   `boundary` yoksa yalnızca üç köşesi tanımlı hücreler tek üçgen verir.
 * - Izgara düğümlerinin normalleri merkezi farkla bulunur: ∂P/∂i × ∂P/∂j. Fonksiyonu
 *   yeniden değerlendirmeye gerek kalmaz ve parametrik yüzeylerde de çalışır.
 *   Sınır noktalarının normali, değdikleri üçgenlerin alan ağırlıklı ortalamasıdır.
 */
export interface GridOptions {
  /**
   * Yüzey u (ya da v) yönünde kendi üzerine kapanıyor: son sütun ilk sütunla çakışıyor
   * (tor, silindir). Normaller dikiş boyunca sürekli hesaplanır; yoksa dikişte gölge çizgisi oluşur.
   */
  wrapU?: boolean;
  wrapV?: boolean;
  /** Düğümlerin [0, 1]'e ölçekli (u, v) değerlerini de üret (MeshData.params). */
  params?: boolean;
}

export function gridMesh(
  points: Float64Array,
  nu: number,
  nv: number,
  boundary?: BoundaryFn,
  options: GridOptions = {},
): MeshData {
  const count = nu * nv;
  const valid = new Uint8Array(count);
  const pos: number[] = new Array<number>(count * 3).fill(0);
  for (let k = 0; k < count; k++) {
    const x = points[3 * k]!;
    const y = points[3 * k + 1]!;
    const z = points[3 * k + 2]!;
    if (Number.isFinite(x) && Number.isFinite(y) && Number.isFinite(z)) {
      valid[k] = 1;
      pos[3 * k] = x;
      pos[3 * k + 1] = y;
      pos[3 * k + 2] = z;
    }
  }

  const nrm: number[] = new Array<number>(count * 3).fill(0);
  const uv: number[] = [];
  if (options.params) {
    for (let j = 0; j < nv; j++) {
      for (let i = 0; i < nu; i++) uv.push(i / (nu - 1), j / (nv - 1));
    }
  }
  for (let j = 0; j < nv; j++) {
    for (let i = 0; i < nu; i++) {
      const k = i + j * nu;
      if (!valid[k]) continue;
      const du = difference(pos, valid, i, j, nu, nv, 1, 0, options);
      const dv = difference(pos, valid, i, j, nu, nv, 0, 1, options);
      if (!du || !dv) continue;
      setNormalized(nrm, k, cross(du, dv));
    }
  }
  fixDegenerateLines(pos, valid, nrm, nu, nv);

  // Kenar başına bir sınır noktası; komşu hücreler aynı noktayı paylaşır.
  const edgePoints = new Map<number, number>();
  const edgePoint = (from: number, to: number): number => {
    const key = from * count + to;
    let idx = edgePoints.get(key);
    if (idx === undefined) {
      const p = boundary!(from, to);
      idx = -1;
      if (p && p.every(Number.isFinite)) {
        idx = pos.length / 3;
        pos.push(p[0], p[1], p[2]);
        nrm.push(0, 0, 0);
        if (options.params) {
          const t = p[3] ?? 0.5;
          uv.push(
            uv[2 * from]! + t * (uv[2 * to]! - uv[2 * from]!),
            uv[2 * from + 1]! + t * (uv[2 * to + 1]! - uv[2 * from + 1]!),
          );
        }
      }
      edgePoints.set(key, idx);
    }
    return idx;
  };

  const indices: number[] = [];
  const poly: number[] = [];
  for (let j = 0; j < nv - 1; j++) {
    for (let i = 0; i < nu - 1; i++) {
      const a = i + j * nu; // (i, j)
      const b = a + 1; // (i+1, j)
      const c = a + nu; // (i, j+1)
      const d = c + 1; // (i+1, j+1)
      const n = valid[a]! + valid[b]! + valid[c]! + valid[d]!;
      if (n === 4) {
        indices.push(a, b, d, a, d, c);
        continue;
      }
      if (n === 0) continue;

      // Köşeleri (a, b, d, c) sırasıyla dolaş: sarım yönü ∂P/∂i × ∂P/∂j ile uyumlu.
      poly.length = 0;
      const ring = [a, b, d, c];
      for (let r = 0; r < 4; r++) {
        const p = ring[r]!;
        const q = ring[(r + 1) % 4]!;
        if (valid[p]) poly.push(p);
        if (boundary && valid[p] !== valid[q]) {
          const e = valid[p] ? edgePoint(p, q) : edgePoint(q, p);
          if (e >= 0) poly.push(e);
        }
      }
      for (let t = 1; t + 1 < poly.length; t++) indices.push(poly[0]!, poly[t]!, poly[t + 1]!);
    }
  }

  if (pos.length > count * 3) extraVertexNormals(pos, nrm, indices, count);

  const mesh: MeshData = {
    positions: Float32Array.from(pos),
    normals: Float32Array.from(nrm),
    indices: Uint32Array.from(indices),
  };
  if (options.params) mesh.params = Float32Array.from(uv);
  return mesh;
}

type Vec = [number, number, number];

function cross(u: Vec, v: Vec): Vec {
  return [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
}

function setNormalized(out: number[], k: number, v: Vec) {
  const len = Math.hypot(v[0], v[1], v[2]);
  if (len === 0) return;
  out[3 * k] = v[0] / len;
  out[3 * k + 1] = v[1] / len;
  out[3 * k + 2] = v[2] / len;
}

/** Izgara dışında eklenen (sınır) düğümlerin normali: komşu üçgenlerin alan ağırlıklı toplamı. */
function extraVertexNormals(pos: number[], nrm: number[], indices: number[], firstExtra: number) {
  const vec = (k: number): Vec => [pos[3 * k]!, pos[3 * k + 1]!, pos[3 * k + 2]!];
  const sum = new Float64Array(pos.length);
  for (let t = 0; t < indices.length; t += 3) {
    const tri = [indices[t]!, indices[t + 1]!, indices[t + 2]!];
    if (tri.every((k) => k < firstExtra)) continue;
    const [p0, p1, p2] = tri.map(vec) as [Vec, Vec, Vec];
    const n = cross(
      [p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]],
      [p2[0] - p0[0], p2[1] - p0[1], p2[2] - p0[2]],
    );
    for (const k of tri) {
      if (k < firstExtra) continue;
      sum[3 * k] = sum[3 * k]! + n[0];
      sum[3 * k + 1] = sum[3 * k + 1]! + n[1];
      sum[3 * k + 2] = sum[3 * k + 2]! + n[2];
    }
  }
  for (let k = firstExtra; k < pos.length / 3; k++) {
    setNormalized(nrm, k, [sum[3 * k]!, sum[3 * k + 1]!, sum[3 * k + 2]!]);
  }
}

/**
 * Bir satırın (ya da sütunun) tüm noktaları tek noktaya büzülmüşse (kürenin kutbu) orada
 * ∂P/∂u sıfırdır ve normal hesaplanamaz. Kutbun normali, komşu satırın normallerinin
 * ortalamasıdır; komşu satır kutbun çevresini dolaştığı için ortalama tam eksen yönünü verir.
 */
function fixDegenerateLines(
  pos: number[],
  valid: Uint8Array,
  nrm: number[],
  nu: number,
  nv: number,
) {
  let scale = 0;
  for (let k = 0; k < pos.length; k++) scale = Math.max(scale, Math.abs(pos[k]!));
  const eps = 1e-9 * (1 + scale);

  const fix = (line: number[], neighbor: number[]) => {
    const pts = line.filter((k) => valid[k]);
    if (pts.length < 2) return;
    const k0 = pts[0]!;
    const collapsed = pts.every(
      (k) =>
        Math.abs(pos[3 * k]! - pos[3 * k0]!) <= eps &&
        Math.abs(pos[3 * k + 1]! - pos[3 * k0 + 1]!) <= eps &&
        Math.abs(pos[3 * k + 2]! - pos[3 * k0 + 2]!) <= eps,
    );
    if (!collapsed) return;
    const sum: Vec = [0, 0, 0];
    for (const k of neighbor) {
      if (!valid[k]) continue;
      sum[0] += nrm[3 * k]!;
      sum[1] += nrm[3 * k + 1]!;
      sum[2] += nrm[3 * k + 2]!;
    }
    for (const k of pts) setNormalized(nrm, k, sum);
  };

  const row = (j: number) => Array.from({ length: nu }, (_, i) => i + j * nu);
  const col = (i: number) => Array.from({ length: nv }, (_, j) => i + j * nu);
  for (let j = 0; j < nv; j++) fix(row(j), row(j < nv / 2 ? j + 1 : j - 1));
  for (let i = 0; i < nu; i++) fix(col(i), col(i < nu / 2 ? i + 1 : i - 1));
}

/** (di, dj) yönünde merkezi fark; komşu yoksa ya da tanımsızsa tek yönlü fark. */
function difference(
  p: number[],
  valid: Uint8Array,
  i: number,
  j: number,
  nu: number,
  nv: number,
  di: number,
  dj: number,
  wrap: GridOptions,
): Vec | null {
  // Kapalı yönde son sütun ilk sütunla aynı noktadır: 0'ın solu nu−2, nu−1'in sağı 1.
  const wrapIndex = (x: number, n: number, on: boolean | undefined) =>
    !on ? x : x < 0 ? x + n - 1 : x >= n ? x - n + 1 : x;
  const at = (ii: number, jj: number) => {
    ii = wrapIndex(ii, nu, wrap.wrapU);
    jj = wrapIndex(jj, nv, wrap.wrapV);
    return ii >= 0 && ii < nu && jj >= 0 && jj < nv && valid[ii + jj * nu] ? ii + jj * nu : -1;
  };
  const fwd = at(i + di, j + dj);
  const back = at(i - di, j - dj);
  const from = back >= 0 ? back : i + j * nu;
  const to = fwd >= 0 ? fwd : i + j * nu;
  if (from === to) return null;
  return [
    p[3 * to]! - p[3 * from]!,
    p[3 * to + 1]! - p[3 * from + 1]!,
    p[3 * to + 2]! - p[3 * from + 2]!,
  ];
}
