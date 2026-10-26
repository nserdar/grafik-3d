import {
  BufferAttribute,
  BufferGeometry,
  DoubleSide,
  InstancedBufferAttribute,
  InstancedMesh,
  Mesh,
  MeshStandardMaterial,
  Plane,
  Vector3,
  type Object3D,
} from 'three';
import type { Bounds } from '../core/bounds.ts';
import type { InstanceData } from '../geometry/field.ts';
import type { MeshData } from '../geometry/mesh.ts';

export interface SurfaceStyle {
  color: string;
  /** 0–1; 1'den küçükse yarı saydam. */
  opacity: number;
  visible: boolean;
}

/** Görüntü kutusunun 6 yüzü: dışarıda kalan parçalar çizilmez. */
export function boxClippingPlanes(b: Bounds): Plane[] {
  return [
    new Plane(new Vector3(1, 0, 0), -b.x[0]),
    new Plane(new Vector3(-1, 0, 0), b.x[1]),
    new Plane(new Vector3(0, 1, 0), -b.y[0]),
    new Plane(new Vector3(0, -1, 0), b.y[1]),
    new Plane(new Vector3(0, 0, 1), -b.z[0]),
    new Plane(new Vector3(0, 0, -1), b.z[1]),
  ];
}

export function createSurface(data: MeshData, style: SurfaceStyle, clip: Plane[]): Mesh {
  if (data.instances) return createInstanced(data, data.instances, style, clip);
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(data.positions, 3));
  geometry.setAttribute('normal', new BufferAttribute(data.normals, 3));
  geometry.setIndex(new BufferAttribute(data.indices, 1));
  geometry.computeBoundingSphere();

  const transparent = style.opacity < 1;
  const material = new MeshStandardMaterial({
    color: style.color,
    side: DoubleSide,
    roughness: 0.6,
    metalness: 0,
    transparent,
    opacity: style.opacity,
    // Yarı saydam yüzeyler arkadakileri örtmesin.
    depthWrite: !transparent,
    clippingPlanes: clip,
    // z = 0 ızgarasıyla aynı düzlemdeki yüzeyde titreşmeyi önle.
    polygonOffset: true,
    polygonOffsetFactor: 1,
    polygonOffsetUnits: 1,
  });
  const mesh = new Mesh(geometry, material);
  mesh.visible = style.visible;
  return mesh;
}

/**
 * Aynı ağın çok sayıda kopyası (vektör alanı okları). Örnek matrisleri dünya koordinatında
 * geldiği için nesne, ölçekli nesne grubunun içinde 1/ölçek ile yerleştirilir.
 * Renkler örnek başınaysa malzeme beyazdır ve nesne rengi kullanılmaz.
 */
function createInstanced(
  data: MeshData,
  instances: InstanceData,
  style: SurfaceStyle,
  clip: Plane[],
): Mesh {
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(data.positions, 3));
  geometry.setAttribute('normal', new BufferAttribute(data.normals, 3));
  geometry.setIndex(new BufferAttribute(data.indices, 1));
  const material = new MeshStandardMaterial({
    color: instances.colors ? '#ffffff' : style.color,
    roughness: 0.5,
    metalness: 0,
    clippingPlanes: clip,
  });
  const mesh = new InstancedMesh(geometry, material, instances.count);
  mesh.instanceMatrix = new InstancedBufferAttribute(instances.matrices, 16);
  if (instances.colors) mesh.instanceColor = new InstancedBufferAttribute(instances.colors, 3);
  const [kx, ky, kz] = instances.worldScale;
  mesh.scale.set(1 / kx, 1 / ky, 1 / kz);
  // Sınır küresi örneklerden hesaplanmıyor; oklar zaten kutunun içinde.
  mesh.frustumCulled = false;
  mesh.userData.ownColors = instances.colors !== null;
  mesh.visible = style.visible;
  return mesh;
}

/** Ağı yeniden kurmadan rengi, saydamlığı ve görünürlüğü günceller. */
export function applyStyle(mesh: Mesh, style: SurfaceStyle) {
  const m = mesh.material as MeshStandardMaterial;
  const transparent = style.opacity < 1;
  if (!mesh.userData.ownColors) m.color.set(style.color);
  m.opacity = style.opacity;
  if (m.transparent !== transparent) {
    m.transparent = transparent;
    m.depthWrite = !transparent;
    m.needsUpdate = true;
  }
  mesh.visible = style.visible;
}

export function updateClipping(root: Object3D, clip: Plane[]) {
  root.traverse((o) => {
    const m = (o as Mesh).material as MeshStandardMaterial | undefined;
    if (m && 'clippingPlanes' in m) m.clippingPlanes = clip;
  });
}

/** Nesneler için varsayılan renkler; eksen renklerinden (kırmızı, yeşil, mavi) ayrışır. */
export const OBJECT_COLORS = ['#5b6cf0', '#f08c00', '#0ca678', '#d6336c', '#7048e8', '#1098ad'];
