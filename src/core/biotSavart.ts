import type { FieldEval } from './flux.ts';

/**
 * Biot–Savart: akım taşıyan tellerin manyetik alanı, μ₀/4π = 1 birimlerinde:
 *   B(p) = I ∫ dl × (p − r′) / |p − r′|³
 *
 * Tel bir kırık çizgiyle (eğriden örnekler) temsil edilir; her doğru parçasının katkısı
 * kapalı formdadır (sonlu düz telin alanı), böylece sayısal integral hatası yalnızca
 * eğrinin kırık çizgiye yaklaştırılmasından gelir.
 */
export interface Wire {
  /** Kırık çizginin noktaları, 3 × n (veri koordinatı). */
  points: Float64Array;
  current: number;
}

/**
 * a → b doğru parçasının p'deki alanına katkısını `out`'a ekler. r₁ = p − a, r₂ = p − b:
 *   B = I (r₁ × r₂)(|r₁| + |r₂|) / (|r₁||r₂| (|r₁||r₂| + r₁·r₂))
 * Payda, p parçanın üzerinde ya da uzantısındayken sıfıra gider: o zaman katkı yok sayılır
 * (uzantıda alan gerçekten sıfır; tel üzerinde tekil).
 */
function addSegment(
  ax: number,
  ay: number,
  az: number,
  bx: number,
  by: number,
  bz: number,
  px: number,
  py: number,
  pz: number,
  current: number,
  out: Float64Array,
) {
  const r1x = px - ax;
  const r1y = py - ay;
  const r1z = pz - az;
  const r2x = px - bx;
  const r2y = py - by;
  const r2z = pz - bz;
  const n1 = Math.sqrt(r1x * r1x + r1y * r1y + r1z * r1z);
  const n2 = Math.sqrt(r2x * r2x + r2y * r2y + r2z * r2z);
  const denom = n1 * n2 * (n1 * n2 + r1x * r2x + r1y * r2y + r1z * r2z);
  if (!(denom > 1e-300 * (1 + n1 * n2))) return;
  const k = (current * (n1 + n2)) / denom;
  out[0] = out[0]! + k * (r1y * r2z - r1z * r2y);
  out[1] = out[1]! + k * (r1z * r2x - r1x * r2z);
  out[2] = out[2]! + k * (r1x * r2y - r1y * r2x);
}

/** Tellerin toplam alanı. */
export function biotSavart(wires: readonly Wire[]): FieldEval {
  return (x, y, z, out) => {
    out[0] = 0;
    out[1] = 0;
    out[2] = 0;
    for (const w of wires) {
      const p = w.points;
      for (let i = 0; i + 5 < p.length; i += 3) {
        addSegment(
          p[i]!,
          p[i + 1]!,
          p[i + 2]!,
          p[i + 3]!,
          p[i + 4]!,
          p[i + 5]!,
          x,
          y,
          z,
          w.current,
          out,
        );
      }
    }
  };
}

/** Tel örnek sayısı: eğri başına kırık çizgi düğümü. */
export const WIRE_SAMPLES = 400;

/** Eğriyi [t₀, t₁]'de eşit aralıkla örnekler; tanımsız düğümler atlanır. */
export function sampleWire(
  r: (t: number) => [number, number, number],
  t: readonly [number, number],
  current: number,
  n = WIRE_SAMPLES,
): Wire {
  const pts: number[] = [];
  for (let i = 0; i <= n; i++) {
    const p = r(t[0] + ((t[1] - t[0]) * i) / n);
    if (p.every(Number.isFinite)) pts.push(...p);
  }
  return { points: Float64Array.from(pts), current };
}

/** Sayısal Jacobian (merkezi fark): J[i][j] = ∂Fᵢ/∂xⱼ. Analitik ifadesi olmayan alanlar için. */
export function numericJacobian(f: FieldEval, h: number) {
  const a = new Float64Array(3);
  const b = new Float64Array(3);
  return (x: number, y: number, z: number): [number, number, number][] => {
    const J: [number, number, number][] = [
      [0, 0, 0],
      [0, 0, 0],
      [0, 0, 0],
    ];
    for (let j = 0; j < 3; j++) {
      const d = [0, 0, 0];
      d[j] = h;
      f(x + d[0]!, y + d[1]!, z + d[2]!, a);
      f(x - d[0]!, y - d[1]!, z - d[2]!, b);
      for (let i = 0; i < 3; i++) J[i]![j] = (a[i]! - b[i]!) / (2 * h);
    }
    return J;
  };
}
