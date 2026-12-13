import { installGpuExplicit, type GpuExplicitSpec } from './gpuExplicit.ts';
import {
  BufferAttribute,
  BufferGeometry,
  DoubleSide,
  Group,
  InstancedBufferAttribute,
  InstancedMesh,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Plane,
  Vector3,
  type Object3D,
} from 'three';
import type { Bounds } from '../core/bounds.ts';
import type { InstanceData } from '../geometry/field.ts';
import type { ResolvedShading } from '../core/shading.ts';
import { patchOit } from './oit.ts';
import { applyShading, extentOf, installShading } from './shading.ts';
import type { MeshData } from '../geometry/mesh.ts';

export interface SurfaceStyle {
  color: string;
  /** 0–1; 1'den küçükse yarı saydam. */
  opacity: number;
  visible: boolean;
  /** Yüzey boyaması (yükseklik rengi, kontur, ızgara); yoksa düz renk. */
  shading?: ResolvedShading;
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

/**
 * Satırın sahne nesnesi. Ek ağlar (vektör alanında akım çizgileri, dilim haritası, curl
 * okları) varsa hepsi bir grupta; stil güncellemesi (applyStyle) gruptaki tüm ağlara uygulanır.
 */
export function createSurface(data: MeshData, style: SurfaceStyle, clip: Plane[]): Object3D {
  const main = createMesh(data, style, clip);
  if (!data.extras?.length) return main;
  const group = new Group();
  group.add(main);
  for (const e of data.extras) {
    const opacity = Math.min(style.opacity, e.opacity ?? 1);
    const mesh = createMesh(
      e,
      { ...style, opacity, color: e.color ?? style.color, shading: undefined },
      clip,
    );
    if (e.opacity !== undefined) mesh.userData.fixedOpacity = e.opacity;
    group.add(mesh);
  }
  group.visible = style.visible;
  main.visible = true;
  return group;
}

function createMesh(data: MeshData, style: SurfaceStyle, clip: Plane[]): Mesh {
  if (data.instances) return createInstanced(data, data.instances, style, clip);
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(data.positions, 3));
  geometry.setAttribute('normal', new BufferAttribute(data.normals, 3));
  geometry.setIndex(new BufferAttribute(data.indices, 1));
  if (data.params) geometry.setAttribute('aParam', new BufferAttribute(data.params, 2));
  if (data.colors) geometry.setAttribute('color', new BufferAttribute(data.colors, 3));
  geometry.computeBoundingSphere();

  const transparent = style.opacity < 1;
  if (data.unlit) {
    // Renk haritası: ışıksız, renkler ölçekteki gibi okunur.
    const flat = new MeshBasicMaterial({
      vertexColors: true,
      side: DoubleSide,
      transparent,
      opacity: style.opacity,
      depthWrite: !transparent,
      clippingPlanes: clip,
      polygonOffset: true,
      polygonOffsetFactor: 1,
      polygonOffsetUnits: 1,
    });
    withOit(flat);
    const mesh = new Mesh(geometry, flat);
    mesh.userData.ownColors = true;
    return mesh;
  }
  const material = new MeshStandardMaterial({
    // Düğüm renkleri (akım çizgileri hıza göre): nesne rengi beyaz kalır, çarpan olmaz.
    vertexColors: data.colors !== undefined,
    color: data.colors ? '#ffffff' : style.color,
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
  // Renk ölçeği ve kontur adımı yüzeyin kendi aralığına göre ayarlanır (bkz. shading.ts).
  material.userData.extent = extentOf(data.positions);
  withOit(material);
  // Boyama kendi eklentisini kurar (WBOIT yamasını da içerir)
  if (style.shading) installShading(material, style.shading);
  const mesh = new Mesh(geometry, material);
  mesh.userData.ownColors = data.colors !== undefined;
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

/** Yarı saydam çizimde sıradan bağımsız saydamlık (scene/oit.ts) için gölgelendirici yaması. */
function withOit(material: MeshStandardMaterial | MeshBasicMaterial) {
  material.onBeforeCompile = patchOit;
  material.customProgramCacheKey = () => 'grafik3d-oit';
}

/** Ağı yeniden kurmadan rengi, saydamlığı ve görünürlüğü günceller (gruptaysa hepsine). */
export function applyStyle(obj: Object3D, style: SurfaceStyle) {
  if (!(obj instanceof Mesh)) {
    for (const child of obj.children) applyStyle(child, { ...style, visible: true });
    obj.visible = style.visible;
    return;
  }
  const mesh = obj;
  // Sabit saydam katman (eşpotansiyel): soluk durumda daha da soluk, ama asla daha opak değil.
  if (mesh.userData.fixedOpacity !== undefined) {
    style = { ...style, opacity: Math.min(style.opacity, mesh.userData.fixedOpacity as number) };
  }
  const m = mesh.material as MeshStandardMaterial;
  const transparent = style.opacity < 1;
  if (!mesh.userData.ownColors) m.color.set(style.color);
  if (style.shading) {
    if (m.userData.shading) applyShading(m, style.shading);
    else {
      installShading(m, style.shading);
      // GPU önizlemesinin yaması boyamanın üstüne yeniden kurulur
      if (m.userData.gpuSpec) installGpuExplicit(m, m.userData.gpuSpec as GpuExplicitSpec);
      m.needsUpdate = true;
    }
  }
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

/**
 * Nesneler için varsayılan renkler: Okabe–Ito paleti (renk körlüğüne dayanıklı). Siyah koyu
 * temada görünmediği için yok; sarı açık temada zayıf kaldığı için en sonda.
 */
export const OBJECT_COLORS = [
  '#0072b2', // mavi
  '#e69f00', // turuncu
  '#009e73', // mavimsi yeşil
  '#cc79a7', // kırmızımsı mor
  '#56b4e9', // gök mavisi
  '#d55e00', // kızıl
  '#f0e442', // sarı
];
