import type { Point3 } from './curve.ts';
import { pointMesh } from './markers.ts';
import type { MeshData } from './mesh.ts';

/**
 * Merkez `center`, eksenler `axes` (dik birim), yarı uzunluklar `radii` olan elipsoit. Birim
 * küre x' = U·diag(r)·Uᵀ·... yerine doğrudan x' = Σ rᵢ (uᵢ·n̂ₑ) biçiminde dönüştürülür; normal
 * ters-devrik kuralıyla. `floor` çok küçük yarıçapları sınırlar (düz disk de çizilsin).
 */
export function ellipsoidMesh(
  center: Point3,
  axes: readonly (readonly [number, number, number])[],
  radii: readonly [number, number, number],
  floor: number,
): MeshData {
  const unit = pointMesh([0, 0, 0], 1, 32, 20);
  const r = radii.map((x) => Math.max(x, floor));
  const positions = new Float32Array(unit.positions.length);
  const normals = new Float32Array(unit.normals.length);
  for (let i = 0; i < unit.positions.length; i += 3) {
    const n = [unit.normals[i]!, unit.normals[i + 1]!, unit.normals[i + 2]!];
    const out = [center[0], center[1], center[2]];
    const nrm = [0, 0, 0];
    axes.forEach((u, a) => {
      const c = u[0] * n[0]! + u[1] * n[1]! + u[2] * n[2]!;
      for (let k = 0; k < 3; k++) {
        out[k]! += r[a]! * c * u[k]!;
        nrm[k]! += (c / r[a]!) * u[k]!;
      }
    });
    const len = Math.hypot(nrm[0]!, nrm[1]!, nrm[2]!) || 1;
    for (let k = 0; k < 3; k++) {
      positions[i + k] = out[k]!;
      normals[i + k] = nrm[k]! / len;
    }
  }
  return { positions, normals, indices: unit.indices };
}
