import { BufferAttribute, BufferGeometry, Mesh, MeshStandardMaterial } from 'three';
import type { MeshData } from '../geometry/mesh.ts';

/** Düğüm renkli katman ağı (`data.colors` doğrusal RGB); opaklık 1'in altındaysa saydam. */
export function paintedMesh(data: MeshData, opacity = 1): Mesh {
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(data.positions, 3));
  g.setAttribute('normal', new BufferAttribute(data.normals, 3));
  g.setAttribute('color', new BufferAttribute(data.colors!, 3));
  g.setIndex(new BufferAttribute(data.indices, 1));
  const material = new MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.5,
    transparent: opacity < 1,
    opacity,
    depthWrite: opacity === 1,
  });
  return new Mesh(g, material);
}
