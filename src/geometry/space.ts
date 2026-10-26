import type { Scale } from '../core/bounds.ts';
import type { MeshData } from './mesh.ts';

/**
 * Dünya koordinatında kurulmuş ağı veri koordinatına çevirir; sahnedeki nesne grubu
 * yeniden ölçekleyince aynı şekle döner. Normaller ters-devrik dönüşümle: n_veri ∝ n_dünya · k.
 */
export function toDataSpace(mesh: MeshData, scale: Scale): MeshData {
  if (scale.every((k) => k === 1)) return mesh;
  const { positions: pos, normals: nrm } = mesh;
  for (let i = 0; i < pos.length; i += 3) {
    pos[i] = pos[i]! / scale[0];
    pos[i + 1] = pos[i + 1]! / scale[1];
    pos[i + 2] = pos[i + 2]! / scale[2];
    const nx = nrm[i]! * scale[0];
    const ny = nrm[i + 1]! * scale[1];
    const nz = nrm[i + 2]! * scale[2];
    const len = Math.hypot(nx, ny, nz) || 1;
    nrm[i] = nx / len;
    nrm[i + 1] = ny / len;
    nrm[i + 2] = nz / len;
  }
  return mesh;
}
