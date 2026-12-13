import type { Vec3 } from './probe.ts';

/**
 * Diverjans probu: kapalı bir yüzeyden (küp ya da küre) geçen akı Φ = ∯ F·n dS ve
 * Φ/V. Yüzey küçüldükçe Φ/V → div F (diverjans teoreminin tanımı).
 *
 * Bileşen ayrıştırma: Φ = Φₓ + Φ_y + Φ_z, Φᵢ = ∯ Fᵢ nᵢ dS, yani yalnızca (P, 0, 0) gibi
 * tek bileşenli alanların akıları; Φᵢ/V → ∂Fᵢ/∂xᵢ.
 */

export type FieldEval = (x: number, y: number, z: number, out: Float64Array) => void;
export type FluxShape = 'cube' | 'sphere';

export interface FluxResult {
  shape: FluxShape;
  center: Vec3;
  /** Küpte kenarın yarısı, kürede yarıçap. */
  size: number;
  flux: number;
  /** Φₓ, Φ_y, Φ_z */
  components: Vec3;
  volume: number;
  area: number;
}

/** n noktalı Gauss–Legendre düğümleri ve ağırlıkları [−1, 1]'de (Newton ile). */
export function gaussLegendre(n: number): { x: number[]; w: number[] } {
  const x: number[] = [];
  const w: number[] = [];
  for (let i = 0; i < n; i++) {
    let t = Math.cos((Math.PI * (i + 0.75)) / (n + 0.5));
    let dp = 0;
    for (let it = 0; it < 100; it++) {
      let p0 = 1;
      let p1 = t;
      for (let k = 2; k <= n; k++) [p0, p1] = [p1, ((2 * k - 1) * t * p1 - (k - 1) * p0) / k];
      dp = (n * (t * p1 - p0)) / (t * t - 1);
      const dt = p1 / dp;
      t -= dt;
      if (Math.abs(dt) < 1e-15) break;
    }
    x.push(t);
    w.push(2 / ((1 - t * t) * dp * dp));
  }
  return { x, w };
}

const GL = gaussLegendre(10);

/** Yüzey üzerindeki kareleme noktaları: konum, dış normal, ağırlık (dS). */
export interface Quadrature {
  points: Vec3[];
  normals: Vec3[];
  weights: number[];
}

export function cubeQuadrature(c: Vec3, h: number): Quadrature {
  const q: Quadrature = { points: [], normals: [], weights: [] };
  for (let axis = 0; axis < 3; axis++) {
    const [a, b] = [(axis + 1) % 3, (axis + 2) % 3];
    for (const side of [-1, 1]) {
      for (let i = 0; i < GL.x.length; i++) {
        for (let j = 0; j < GL.x.length; j++) {
          const p: Vec3 = [...c];
          p[axis] = c[axis]! + side * h;
          p[a] = c[a]! + h * GL.x[i]!;
          p[b] = c[b]! + h * GL.x[j]!;
          const n: Vec3 = [0, 0, 0];
          n[axis] = side;
          q.points.push(p);
          q.normals.push(n);
          q.weights.push(h * h * GL.w[i]! * GL.w[j]!);
        }
      }
    }
  }
  return q;
}

/** Kürede: kutup açısında Gauss–Legendre (cos θ'da), boylamda eşit aralık (periyodik: üstel yakınsar). */
export function sphereQuadrature(c: Vec3, r: number, longitudes = 24): Quadrature {
  const q: Quadrature = { points: [], normals: [], weights: [] };
  for (let i = 0; i < GL.x.length; i++) {
    const ct = GL.x[i]!;
    const st = Math.sqrt(1 - ct * ct);
    for (let j = 0; j < longitudes; j++) {
      const ph = (2 * Math.PI * (j + 0.5)) / longitudes;
      const n: Vec3 = [st * Math.cos(ph), st * Math.sin(ph), ct];
      q.points.push([c[0] + r * n[0], c[1] + r * n[1], c[2] + r * n[2]]);
      q.normals.push(n);
      q.weights.push(r * r * GL.w[i]! * ((2 * Math.PI) / longitudes));
    }
  }
  return q;
}

/** Akı ve bileşenleri; F yüzeyin bir noktasında tanımsızsa null. */
export function flux(
  f: FieldEval,
  shape: FluxShape,
  center: Vec3,
  size: number,
): FluxResult | null {
  if (!(size > 0)) return null;
  const q = shape === 'cube' ? cubeQuadrature(center, size) : sphereQuadrature(center, size);
  const out = new Float64Array(3);
  const comp: Vec3 = [0, 0, 0];
  for (let k = 0; k < q.points.length; k++) {
    const [x, y, z] = q.points[k]!;
    out.fill(NaN);
    f(x, y, z, out);
    const n = q.normals[k]!;
    const w = q.weights[k]!;
    for (let i = 0; i < 3; i++) {
      const v = out[i]! * n[i]!;
      if (n[i] !== 0 && !Number.isFinite(v)) return null;
      if (n[i] !== 0) comp[i] = comp[i]! + w * v;
    }
  }
  const volume = shape === 'cube' ? 8 * size ** 3 : (4 / 3) * Math.PI * size ** 3;
  const area = shape === 'cube' ? 24 * size ** 2 : 4 * Math.PI * size ** 2;
  return {
    shape,
    center,
    size,
    flux: comp[0] + comp[1] + comp[2],
    components: comp,
    volume,
    area,
  };
}
