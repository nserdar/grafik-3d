/** Hazır kamera görünümleri ve aralarında yumuşak geçiş (three.js'ten bağımsız, test edilebilir). */

export type ViewPreset = 'home' | 'top' | 'front' | 'side' | 'iso';
export type Dir = readonly [number, number, number];

/** Üstten bakarken tam z ekseni üzerinde durmamak için küçük eğim (kamera.up = z ile tekillik). */
const TOP_TILT = 1e-4;

/**
 * Kameranın hedefe göre bulunduğu yön (birim vektör). z yukarıdır.
 * - home: x izleyiciye doğru sol-aşağı, y sağa, z yukarı (ders kitabı görünümü)
 * - top:  xy düzlemi; x sağa, y yukarı
 * - front: yz düzlemi; y sağa, z yukarı (+x'ten bakış)
 * - side: xz düzlemi; x sağa, z yukarı (−y'den bakış)
 * - iso: (1, 1, 1) yönünden eşit açılı görünüm
 */
export function viewDirection(preset: ViewPreset): Dir {
  switch (preset) {
    case 'home':
      return normalize([1, 0.62, 0.55]);
    case 'top':
      return normalize([0, -TOP_TILT, 1]);
    case 'front':
      return [1, 0, 0];
    case 'side':
      return [0, -1, 0];
    case 'iso':
      return normalize([1, 1, 1]);
  }
}

/**
 * İki yön arasında küresel koordinatlarda (z kutuplu) ara değer: yatay açı en kısa yoldan,
 * dikey açı doğrusal değişir. Böylece kamera yuvarlanmadan (roll) bir yörüngede döner.
 */
export function interpolateDirection(a: Dir, b: Dir, t: number): Dir {
  const [thetaA, phiA] = toSpherical(a);
  const [thetaB, phiB] = toSpherical(b);
  let dTheta = thetaB - thetaA;
  if (dTheta > Math.PI) dTheta -= 2 * Math.PI;
  if (dTheta < -Math.PI) dTheta += 2 * Math.PI;
  const theta = thetaA + dTheta * t;
  const phi = phiA + (phiB - phiA) * t;
  return [Math.sin(phi) * Math.cos(theta), Math.sin(phi) * Math.sin(theta), Math.cos(phi)];
}

/**
 * Kamera `dir` yönünden bakarken `corners` noktalarının (hedefe göre konumları) hepsinin
 * ekrana sığması için gereken en kısa uzaklık. Perspektifte kesin: bir köşenin ekran
 * koordinatı |y| / (d − z) ≤ tan(yarım açı) olmalı (z = köşenin kameraya doğru bileşeni).
 * `margin` eksen ok uçları ve etiketler için pay bırakır.
 */
export function fitDistance(
  dir: Dir,
  corners: readonly Dir[],
  tanHalfV: number,
  tanHalfH: number,
  margin = 1.08,
): number {
  const back = normalize(dir);
  const right = normalize(cross([0, 0, 1], back));
  const up = cross(back, right);
  let d = 0;
  for (const c of corners) {
    const x = dot(c, right);
    const y = dot(c, up);
    const z = dot(c, back);
    d = Math.max(d, Math.abs(y) / tanHalfV + z, Math.abs(x) / tanHalfH + z);
  }
  return d * margin;
}

/** Yavaş başlayıp yavaş biten geçiş eğrisi. */
export function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;
}

/** Kamera duruşu: konum ve bakılan nokta (dünya koordinatı). */
export interface CameraPose {
  position: Dir;
  target: Dir;
}

/**
 * İki duruş arasında: yön yörüngede (interpolateDirection), uzaklık üstel (yakınlaşma hızı
 * sabit görünür), hedef doğrusal.
 */
export function interpolatePose(a: CameraPose, b: CameraPose, t: number): CameraPose {
  const offA: Dir = [0, 1, 2].map((i) => a.position[i]! - a.target[i]!) as unknown as Dir;
  const offB: Dir = [0, 1, 2].map((i) => b.position[i]! - b.target[i]!) as unknown as Dir;
  const dA = Math.hypot(...offA);
  const dB = Math.hypot(...offB);
  const dir = interpolateDirection(offA, offB, t);
  const d = dA > 0 && dB > 0 ? dA * (dB / dA) ** t : dA + (dB - dA) * t;
  const target = [0, 1, 2].map((i) => a.target[i]! + (b.target[i]! - a.target[i]!) * t);
  return {
    position: [target[0]! + dir[0] * d, target[1]! + dir[1] * d, target[2]! + dir[2] * d],
    target: target as unknown as Dir,
  };
}

/**
 * Anahtar karelerden geçen kamera yolu, f ∈ [0, 1]: duruşlar eşit aralıklı, her parça
 * yavaş başlayıp yavaş biter (kamera her anahtar karede bir an durur).
 */
export function keyframePose(poses: readonly CameraPose[], f: number): CameraPose {
  if (poses.length === 1) return poses[0]!;
  const x = Math.min(1, Math.max(0, f)) * (poses.length - 1);
  const i = Math.min(poses.length - 2, Math.floor(x));
  return interpolatePose(poses[i]!, poses[i + 1]!, easeInOutCubic(x - i));
}

/**
 * Sis aralığı: kutunun kameraya en yakın kısmından biraz önce başlar, en uzak ucunda tam
 * zemin rengine varmadan biter (uzak parçalar solar ama kaybolmaz).
 */
export function fogRange(distance: number, radius: number): [near: number, far: number] {
  return [Math.max(1e-3, distance - 0.4 * radius), distance + 1.6 * radius];
}

/** [yatay açı θ, kutup açısı φ]; φ = 0 tam yukarı (+z). */
function toSpherical(d: Dir): [number, number] {
  const [x, y, z] = normalize(d);
  return [Math.atan2(y, x), Math.acos(Math.max(-1, Math.min(1, z)))];
}

function normalize(v: Dir): Dir {
  const len = Math.hypot(v[0], v[1], v[2]);
  return [v[0] / len, v[1] / len, v[2] / len];
}

function dot(a: Dir, b: Dir): number {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}

function cross(a: Dir, b: Dir): Dir {
  return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
}
