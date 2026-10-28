import type { Interval } from '../core/bounds.ts';
import { zeroSet } from './contour.ts';
import type { MeshData } from './mesh.ts';

/**
 * Sesli iz: yüzeyin bir dilimi boyunca yüksekliği sese çevirir (görme engelli öğrenciler ve
 * "kulakla" şekil okuma). Dilim y = c (x boyunca süpürülür) ya da x = c (y boyunca).
 *   perde ∝ z (logaritmik: eşit z adımı eşit müzik aralığı), stereo ∝ süpürülen konum,
 *   z = 0 geçişlerinde tık, tanımsız ya da dilimin dışında sessizlik.
 *
 * Profil ekrandaki ağdan çıkarılır (zeroSet): açık, örtük, parametrik bütün yüzeylerde çalışır.
 * Bir x'te birden çok yükseklik varsa (küre: üst ve alt yarı) en üstteki çalınır.
 */
export type SliceAxis = 'x' | 'y';

export interface SliceProfile {
  /** Süpürülen eksen ve değerleri (örnek noktaları). */
  sweep: Float64Array;
  /** Her örnekte z; dilim orada yüzeyle kesişmiyorsa NaN. */
  z: Float64Array;
}

/** Profil örnek sayısı: 4 saniyelik izde saniyede ~100 değer. */
export const PROFILE_SAMPLES = 400;

/**
 * `axis` = c dilimi: diğer yatay eksen `range` boyunca `samples` noktada. Ağın konumları veri
 * koordinatında olmalıdır.
 */
export function sliceProfile(
  mesh: Pick<MeshData, 'positions' | 'indices'>,
  axis: SliceAxis,
  c: number,
  range: Interval,
  samples = PROFILE_SAMPLES,
): SliceProfile {
  const fixed = axis === 'x' ? 0 : 1;
  const along = axis === 'x' ? 1 : 0;
  const values = new Float64Array(mesh.positions.length / 3);
  for (let i = 0; i < values.length; i++) values[i] = mesh.positions[3 * i + fixed]! - c;
  const lines = zeroSet(mesh as MeshData, values);

  const sweep = new Float64Array(samples);
  const z = new Float64Array(samples).fill(NaN);
  for (let k = 0; k < samples; k++) {
    sweep[k] = range[0] + ((range[1] - range[0]) * k) / Math.max(1, samples - 1);
  }
  // Her doğru parçası, kapsadığı örneklere z verir; en büyüğü kalır.
  const step = (range[1] - range[0]) / Math.max(1, samples - 1);
  for (const line of lines) {
    for (let i = 0; i + 1 < line.length; i++) {
      const a = line[i]!;
      const b = line[i + 1]!;
      const sa = a[along];
      const sb = b[along];
      const lo = Math.min(sa, sb);
      const hi = Math.max(sa, sb);
      const k0 = Math.max(0, Math.ceil((lo - range[0]) / step - 1e-9));
      const k1 = Math.min(samples - 1, Math.floor((hi - range[0]) / step + 1e-9));
      for (let k = k0; k <= k1; k++) {
        const t = hi > lo ? (sweep[k]! - sa) / (sb - sa) : 0;
        const zk = a[2] + t * (b[2] - a[2]);
        if (!(zk <= z[k]!)) z[k] = zk; // NaN'dan büyük sayılır
      }
    }
  }
  return { sweep, z };
}

/** Perde aralığı (Hz): iki oktav, kulağa rahat orta bölge. */
export const PITCH_RANGE: Interval = [220, 880];

/** z → frekans: `zRange`'in altı en pes, üstü en tiz, arası logaritmik. Aralık dışı kırpılır. */
export function pitchOf(z: number, zRange: Interval, pitch: Interval = PITCH_RANGE): number {
  const t = Math.min(1, Math.max(0, (z - zRange[0]) / (zRange[1] - zRange[0] || 1)));
  return pitch[0] * (pitch[1] / pitch[0]) ** t;
}

/** Süpürülen konum → stereo konum [−1 sol, 1 sağ]. */
export function panOf(s: number, range: Interval): number {
  return Math.min(1, Math.max(-1, (2 * (s - range[0])) / (range[1] - range[0] || 1) - 1));
}

/** z'nin işaret değiştirdiği örnekler (tık sesi): iki tanımlı komşu arasında. */
export function zeroCrossings(z: Float64Array): number[] {
  const out: number[] = [];
  for (let k = 1; k < z.length; k++) {
    const a = z[k - 1]!;
    const b = z[k]!;
    if (Number.isFinite(a) && Number.isFinite(b) && a < 0 !== b < 0) out.push(k);
  }
  return out;
}

/** Sesli özet için: en düşük ve en yüksek nokta, tanımlı kısmın oranı. */
export function profileSummary(p: SliceProfile): {
  min: { s: number; z: number } | null;
  max: { s: number; z: number } | null;
  defined: number;
} {
  let min: { s: number; z: number } | null = null;
  let max: { s: number; z: number } | null = null;
  let n = 0;
  p.z.forEach((z, k) => {
    if (!Number.isFinite(z)) return;
    n++;
    const s = p.sweep[k]!;
    if (!min || z < min.z) min = { s, z };
    if (!max || z > max.z) max = { s, z };
  });
  return { min, max, defined: p.z.length ? n / p.z.length : 0 };
}
