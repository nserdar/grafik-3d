import {
  BufferAttribute,
  BufferGeometry,
  DoubleSide,
  Mesh,
  MeshStandardMaterial,
  Plane,
  Vector3,
  type Object3D,
} from 'three';
import type { Bounds } from '../core/bounds.ts';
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

/** Ağı yeniden kurmadan rengi, saydamlığı ve görünürlüğü günceller. */
export function applyStyle(mesh: Mesh, style: SurfaceStyle) {
  const m = mesh.material as MeshStandardMaterial;
  const transparent = style.opacity < 1;
  m.color.set(style.color);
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
