import {
  BufferAttribute,
  BufferGeometry,
  Color,
  DoubleSide,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  Scene,
  Vector2,
  Vector3,
  type Object3D,
} from 'three';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { USDZExporter } from 'three/addons/exporters/USDZExporter.js';
import { toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import { viridis } from '../geometry/field.ts';
import type { SceneView } from '../scene/SceneView.ts';
import { toYUp, type ExportPart } from './formats.ts';
import { clipToBox, type Triangles } from './meshOps.ts';

/** Ekrandaki yükseklik boyamasının gölgelendirici değerleri (scene/shading.ts). */
interface HeightUniforms {
  uHeightAxis: { value: Vector3 };
  uHeightRange: { value: Vector2 };
}

/**
 * Sahnede görünen satırları dışa aktarım parçalarına çevirir: dünya koordinatında (ekrandaki
 * ölçekle) indekssiz üçgenler, kutuya kırpılmış. Örnekli ağlar (oklar) açılır; renkler
 * köşe rengi, örnek rengi ya da gölgelendiricideki yükseklik boyamasından alınır.
 * Eksenler, prob ve diğer yardımcı katmanlar dahil değildir.
 */
export function collectParts(view: SceneView, names: ReadonlyMap<string, string>): ExportPart[] {
  const box = view.worldBounds();
  const parts: ExportPart[] = [];
  for (const [id, root] of view.visibleObjects()) {
    const meshes: Mesh[] = [];
    root.traverseVisible((o: Object3D) => {
      if (o instanceof Mesh) meshes.push(o);
    });
    meshes.forEach((mesh, k) => {
      const tris = clipToBox(meshTriangles(mesh), box);
      if (tris.positions.length === 0) return;
      const m = mesh.material as MeshStandardMaterial;
      const base = names.get(id) ?? id;
      parts.push({
        name: k === 0 ? base : `${base}-${k}`,
        tris,
        color: [m.color.r, m.color.g, m.color.b],
        opacity: m.opacity,
      });
    });
  }
  return parts;
}

function meshTriangles(mesh: Mesh): Triangles {
  mesh.updateWorldMatrix(true, false);
  const g = mesh.geometry;
  const pos = g.getAttribute('position');
  const index = g.getIndex();
  const vertexColor = g.getAttribute('color');
  const corners = index ? index.count : pos.count;
  const at = (i: number) => (index ? index.getX(i) : i);
  const height = heightColoring(mesh);

  const instanced = mesh instanceof InstancedMesh;
  const copies = instanced ? mesh.count : 1;
  const positions = new Float32Array(copies * corners * 3);
  const hasColors = Boolean(vertexColor || height || (instanced && mesh.instanceColor));
  const colors = hasColors ? new Float32Array(positions.length) : null;
  const matrix = new Matrix4();
  const instanceMatrix = new Matrix4();
  const v = new Vector3();
  const color = new Color();
  let o = 0;
  for (let c = 0; c < copies; c++) {
    matrix.copy(mesh.matrixWorld);
    if (instanced) {
      mesh.getMatrixAt(c, instanceMatrix);
      matrix.multiply(instanceMatrix);
      if (mesh.instanceColor) mesh.getColorAt(c, color);
    }
    for (let i = 0; i < corners; i++) {
      const k = at(i);
      v.fromBufferAttribute(pos, k);
      if (colors) {
        if (vertexColor) color.fromBufferAttribute(vertexColor as BufferAttribute, k);
        else if (height) color.setRGB(...height(v));
        colors.set([color.r, color.g, color.b], o);
      }
      v.applyMatrix4(matrix);
      positions.set([v.x, v.y, v.z], o);
      o += 3;
    }
  }
  return { positions, colors };
}

/**
 * Yükseklik boyaması açıksa veri koordinatındaki konumdan doğrusal RGB veren fonksiyon:
 * ekrandaki gölgelendiricinin aynısı (viridis, yükseklik aralığına göre).
 */
function heightColoring(mesh: Mesh): ((p: Vector3) => [number, number, number]) | null {
  const m = mesh.material as MeshStandardMaterial;
  const defines = m.defines as Record<string, string> | undefined;
  const u = m.userData.shading as HeightUniforms | undefined;
  if (!u || !defines || !('HEIGHT_COLOR' in defines)) return null;
  const axis = u.uHeightAxis.value.clone();
  const [lo, hi] = [u.uHeightRange.value.x, u.uHeightRange.value.y];
  return (p) => viridis(Math.min(1, Math.max(0, (p.dot(axis) - lo) / (hi - lo || 1))));
}

/**
 * Parçalardan dışa aktarım sahnesi: parça başına bir ağ, PBR malzeme (renk, saydamlık, çift
 * yüz), köşe renkleri ve kırışık açısına göre yumuşatılmış normaller; y yukarı (glTF ve USD
 * kuralı). `flatColors`: köşe renkleri yerine parçanın ortalama rengi (Quick Look köşe rengini
 * göstermez).
 */
export function exportScene(parts: readonly ExportPart[], flatColors = false): Scene {
  const scene = new Scene();
  for (const part of parts) {
    let geometry = new BufferGeometry();
    geometry.setAttribute('position', new BufferAttribute(toYUp(part.tris.positions), 3));
    const colors = flatColors ? null : part.tris.colors;
    if (colors) geometry.setAttribute('color', new BufferAttribute(colors, 3));
    // Pürüzsüz yüzeyler yumuşak, okların kenarları keskin kalsın
    geometry = toCreasedNormals(geometry, Math.PI / 6);
    const base = part.tris.colors && flatColors ? meanColor(part.tris.colors) : part.color;
    const material = new MeshStandardMaterial({
      color: colors ? 0xffffff : new Color(...base),
      vertexColors: colors !== null,
      roughness: 0.6,
      metalness: 0,
      side: DoubleSide,
      transparent: part.opacity < 1,
      opacity: part.opacity,
    });
    const mesh = new Mesh(geometry, material);
    mesh.name = part.name;
    scene.add(mesh);
  }
  return scene;
}

/** Sahnenin ağ ve malzemelerini bırakır. */
export function disposeScene(scene: Scene) {
  scene.traverse((o) => {
    if (o instanceof Mesh) {
      o.geometry.dispose();
      (o.material as MeshStandardMaterial).dispose();
    }
  });
}

function meanColor(c: Float32Array): [number, number, number] {
  const sum = [0, 0, 0];
  for (let i = 0; i < c.length; i++) sum[i % 3] = sum[i % 3]! + c[i]!;
  const n = Math.max(1, c.length / 3);
  return [sum[0]! / n, sum[1]! / n, sum[2]! / n];
}

/** glTF ikili (GLB). */
export async function writeGlb(parts: readonly ExportPart[]): Promise<ArrayBuffer> {
  const scene = exportScene(parts);
  const result = await new GLTFExporter().parseAsync(scene, { binary: true });
  disposeScene(scene);
  return result as ArrayBuffer;
}

/** USDZ (iOS Quick Look): köşe renkleri parça başına ortalama renge iner. */
export async function writeUsdz(parts: readonly ExportPart[]): Promise<Uint8Array> {
  const scene = exportScene(parts, true);
  const result = await new USDZExporter().parseAsync(scene, { quickLookCompatible: true });
  disposeScene(scene);
  return result;
}
