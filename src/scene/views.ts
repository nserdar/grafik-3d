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

/** Yavaş başlayıp yavaş biten geçiş eğrisi. */
export function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;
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
