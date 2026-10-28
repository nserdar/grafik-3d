/**
 * Gauss haritası: yüzeyin her noktasını birim normaline, yani birim küre üzerindeki bir
 * noktaya götürür. Gauss'un teoremi: küçük bir yamanın küredeki görüntüsünün (işaretli) alanı
 * ile yamanın kendi alanının oranı, yama küçüldükçe o noktadaki Gauss eğriliği K'ya yaklaşır.
 * Eyerde (K < 0) görüntü yönü ters çevrilir: alan negatif sayılır.
 */
type V3 = readonly [number, number, number];

const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a: V3, b: V3): V3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

export interface GaussPatch {
  /** Yamanın yüzeydeki alanı. */
  area: number;
  /** Küredeki görüntünün işaretli alanı (yön ters dönen üçgenler negatif). */
  imageArea: number;
  /** imageArea / area ≈ K. Yama boşsa NaN. */
  ratio: number;
  /** Yamadaki üçgenlerin ilk indeks konumları (indices dizisinde). */
  triangles: number[];
}

/**
 * `center`'a `radius`'tan yakın (üç köşesi de) üçgenlerden oluşan yama. Konum ve normaller
 * düğüm başına (normaller birim olmalı), indisler üçgen üçgen.
 */
export function gaussPatch(
  positions: ArrayLike<number>,
  normals: ArrayLike<number>,
  indices: ArrayLike<number>,
  center: V3,
  radius: number,
): GaussPatch {
  const p = (k: number): V3 => [positions[3 * k]!, positions[3 * k + 1]!, positions[3 * k + 2]!];
  const n = (k: number): V3 => {
    const v: V3 = [normals[3 * k]!, normals[3 * k + 1]!, normals[3 * k + 2]!];
    const l = Math.hypot(...v) || 1;
    return [v[0] / l, v[1] / l, v[2] / l];
  };
  const near = (k: number) => {
    const q = p(k);
    return Math.hypot(q[0] - center[0], q[1] - center[1], q[2] - center[2]) <= radius;
  };
  let area = 0;
  let imageArea = 0;
  const triangles: number[] = [];
  for (let t = 0; t + 2 < indices.length; t += 3) {
    const [a, b, c] = [indices[t]!, indices[t + 1]!, indices[t + 2]!];
    if (!near(a) || !near(b) || !near(c)) continue;
    const s = cross(sub(p(b), p(a)), sub(p(c), p(a)));
    const sArea = Math.hypot(...s) / 2;
    if (!(sArea > 0)) continue;
    const i = cross(sub(n(b), n(a)), sub(n(c), n(a)));
    // Görüntü üçgeni yüzey üçgeniyle aynı yönde dönüyorsa pozitif
    imageArea += (Math.sign(dot(i, s)) * Math.hypot(...i)) / 2;
    area += sArea;
    triangles.push(t);
  }
  return { area, imageArea, ratio: area > 0 ? imageArea / area : NaN, triangles };
}
