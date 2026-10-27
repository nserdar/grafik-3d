import {
  BufferAttribute,
  BufferGeometry,
  DoubleSide,
  Group,
  Mesh,
  MeshStandardMaterial,
  Plane,
  Vector3,
  type Object3D,
} from 'three';
import { scaleBounds, type Scale } from '../core/bounds.ts';
import type { FieldEval } from '../core/flux.ts';
import type { Vec3 } from '../core/probe.ts';
import type { FluxSettings } from '../geometry/field.ts';
import { pointMesh } from '../geometry/markers.ts';
import type { MeshData } from '../geometry/mesh.ts';
import { pickHandle } from '../scene/pick.ts';
import type { SceneView } from '../scene/SceneView.ts';
import { entryOf, resolveObjects } from './analyze.ts';
import { fieldFunction, fluxOf } from './flux.ts';
import { useObjects } from './objects.ts';
import { useSettings } from './settings.ts';

/** Kırmızı–beyaz–mavi ıraksak renk ölçeği (sRGB): eksi içeri, artı dışarı akış. */
const NEGATIVE = [0.129, 0.4, 0.675];
const NEUTRAL = [0.93, 0.93, 0.93];
const POSITIVE = [0.698, 0.094, 0.169];
export const FLUX_COLORS = { negative: '#2166ac', neutral: '#eeeeee', positive: '#b2182b' };

const srgbToLinear = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);

/** t ∈ [−1, 1] → doğrusal RGB */
export function diverging(t: number): [number, number, number] {
  const s = Math.min(1, Math.abs(t));
  const end = t < 0 ? NEGATIVE : POSITIVE;
  return [0, 1, 2].map((i) => srgbToLinear(NEUTRAL[i]! + s * (end[i]! - NEUTRAL[i]!))) as [
    number,
    number,
    number,
  ];
}

/** Küpün bir yüzü kenar başına bu kadar parçaya bölünür (renk geçişi düzgün olsun). */
const CUBE_DIVISIONS = 16;
const HANDLE_RADIUS = 0.014;

/** Prob yüzeyi veri koordinatında: konumlar ve dış normaller (renk hesaplaması için). */
function surfaceData(s: FluxSettings, c: Vec3): MeshData {
  if (s.shape === 'sphere') return pointMesh(c, s.size, 40, 24);
  const pos: number[] = [];
  const nrm: number[] = [];
  const idx: number[] = [];
  const n = CUBE_DIVISIONS;
  for (let axis = 0; axis < 3; axis++) {
    const [a, b] = [(axis + 1) % 3, (axis + 2) % 3];
    for (const side of [-1, 1]) {
      const base = pos.length / 3;
      for (let j = 0; j <= n; j++) {
        for (let i = 0; i <= n; i++) {
          const p: Vec3 = [...c];
          p[axis] = c[axis]! + side * s.size;
          p[a] = c[a]! + s.size * (-1 + (2 * i) / n);
          p[b] = c[b]! + s.size * (-1 + (2 * j) / n);
          const normal: Vec3 = [0, 0, 0];
          normal[axis] = side;
          pos.push(...p);
          nrm.push(...normal);
        }
      }
      for (let j = 0; j < n; j++) {
        for (let i = 0; i < n; i++) {
          const k = base + i + j * (n + 1);
          // Dışa bakan sarım: (a, b, eksen) sağ elli olduğundan side < 0'da ters.
          if (side > 0) idx.push(k, k + 1, k + n + 2, k, k + n + 2, k + n + 1);
          else idx.push(k, k + n + 2, k + 1, k, k + n + 1, k + n + 2);
        }
      }
    }
  }
  return {
    positions: Float32Array.from(pos),
    normals: Float32Array.from(nrm),
    indices: Uint32Array.from(idx),
  };
}

/**
 * Prob yüzeyi, dünya koordinatında: düğüm renkleri F·n (ya da Fᵢnᵢ), en büyük |değer|'e
 * göre simetrik ölçekli. Normaller ters-devrik dönüşümle (n / k).
 */
export function buildFluxSurface(
  f: FieldEval,
  s: FluxSettings,
  c: Vec3,
  scale: Scale,
  span: number,
): Group {
  const data = surfaceData(s, c);
  const count = data.positions.length / 3;
  const values = new Float64Array(count);
  const out = new Float64Array(3);
  const only = s.view === 'total' ? -1 : { x: 0, y: 1, z: 2 }[s.view];
  let max = 0;
  for (let v = 0; v < count; v++) {
    const p = [data.positions[3 * v]!, data.positions[3 * v + 1]!, data.positions[3 * v + 2]!];
    const n = [data.normals[3 * v]!, data.normals[3 * v + 1]!, data.normals[3 * v + 2]!];
    out.fill(NaN);
    f(p[0]!, p[1]!, p[2]!, out);
    let value = 0;
    for (let i = 0; i < 3; i++) if (only < 0 || only === i) value += out[i]! * n[i]!;
    values[v] = Number.isFinite(value) ? value : 0;
    max = Math.max(max, Math.abs(values[v]!));
  }
  const colors = new Float32Array(3 * count);
  for (let v = 0; v < count; v++) colors.set(diverging(max > 0 ? values[v]! / max : 0), 3 * v);

  const world = new Float32Array(data.positions.length);
  const normals = new Float32Array(data.normals.length);
  for (let v = 0; v < count; v++) {
    const n = [0, 1, 2].map((i) => data.normals[3 * v + i]! / scale[i]!);
    const len = Math.hypot(...n) || 1;
    for (let i = 0; i < 3; i++) {
      world[3 * v + i] = data.positions[3 * v + i]! * scale[i]!;
      normals[3 * v + i] = n[i]! / len;
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(world, 3));
  g.setAttribute('normal', new BufferAttribute(normals, 3));
  g.setAttribute('color', new BufferAttribute(colors, 3));
  g.setIndex(new BufferAttribute(data.indices, 1));
  const surface = new Mesh(
    g,
    new MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.6,
      transparent: true,
      opacity: 0.85,
      side: DoubleSide,
      depthWrite: false,
    }),
  );
  surface.renderOrder = 2;

  const group = new Group();
  group.add(surface);
  const h = pointMesh([c[0] * scale[0], c[1] * scale[1], c[2] * scale[2]], span * HANDLE_RADIUS);
  const hg = new BufferGeometry();
  hg.setAttribute('position', new BufferAttribute(h.positions, 3));
  hg.setAttribute('normal', new BufferAttribute(h.normals, 3));
  hg.setIndex(new BufferAttribute(h.indices, 1));
  const handle = new Mesh(
    hg,
    new MeshStandardMaterial({ color: '#f0e442', roughness: 0.5, depthTest: false }),
  );
  handle.renderOrder = 10;
  handle.userData.fluxCenter = true;
  group.add(handle);
  return group;
}

interface Drag {
  id: string;
  pointerId: number;
  plane: Plane;
}

/**
 * Diverjans problarını sahneye çizer; merkez tutamağı ekrana paralel düzlemde sürüklenir
 * (kamera neredeyse hangi yönden bakıyorsa o düzlemde hareket).
 */
export class FluxSync {
  private readonly overlays = new Map<string, Group>();
  private drag: Drag | null = null;
  private readonly unsubscribers: (() => void)[];
  private readonly container: HTMLElement;

  constructor(private readonly view: SceneView) {
    this.container = view.renderer.domElement.parentElement!;
    this.container.addEventListener('pointerdown', this.onPointerDown, { capture: true });
    this.container.addEventListener('pointermove', this.onPointerMove);
    this.container.addEventListener('pointerup', this.onPointerUp);
    this.container.addEventListener('pointercancel', this.onPointerUp);
    this.unsubscribers = [
      useObjects.subscribe((s, prev) => {
        if (s.objects !== prev.objects) this.sync();
      }),
      useSettings.subscribe((s, prev) => {
        if (s.bounds !== prev.bounds || s.equalScale !== prev.equalScale) this.sync();
      }),
    ];
    this.sync();
  }

  dispose() {
    this.unsubscribers.forEach((u) => u());
    this.container.removeEventListener('pointerdown', this.onPointerDown, { capture: true });
    this.container.removeEventListener('pointermove', this.onPointerMove);
    this.container.removeEventListener('pointerup', this.onPointerUp);
    this.container.removeEventListener('pointercancel', this.onPointerUp);
    for (const g of this.overlays.values()) this.view.removeOverlay(g);
    this.overlays.clear();
  }

  sync() {
    const { objects } = useObjects.getState();
    const resolution = resolveObjects(objects);
    const bounds = this.view.getBounds();
    const scale = this.view.getScale();
    const world = scaleBounds(bounds, scale);
    const span = Math.max(...(['x', 'y', 'z'] as const).map((a) => world[a][1] - world[a][0]));
    const seen = new Set<string>();
    for (const obj of objects) {
      if (!obj.visible) continue;
      const result = fluxOf(obj, resolution, bounds);
      const field = result && fieldFunction(entryOf(obj, resolution), resolution.values);
      if (!result || !field) continue;
      seen.add(obj.id);
      const old = this.overlays.get(obj.id);
      if (old) this.view.removeOverlay(old);
      const group = buildFluxSurface(field.f, obj.field.flux, result.center, scale, span);
      group.name = obj.id;
      this.overlays.set(obj.id, group);
      this.view.addOverlay(group);
    }
    for (const [id, g] of this.overlays) {
      if (seen.has(id)) continue;
      this.view.removeOverlay(g);
      this.overlays.delete(id);
    }
  }

  private onPointerDown = (e: PointerEvent) => {
    if (e.button !== 0) return;
    const handles: Object3D[] = [];
    for (const g of this.overlays.values()) {
      g.traverse((o) => {
        if (o.userData.fluxCenter) handles.push(o);
      });
    }
    const hit = pickHandle(this.view, handles, e.clientX, e.clientY, e.pointerType);
    if (!hit) return;
    e.stopPropagation();
    e.preventDefault();
    const geometry = (hit as Mesh).geometry;
    geometry.computeBoundingSphere();
    const centerWorld = geometry.boundingSphere!.center.clone();
    const normal = new Vector3();
    this.view.camera.getWorldDirection(normal);
    this.drag = {
      id: hit.parent!.name,
      pointerId: e.pointerId,
      plane: new Plane().setFromNormalAndCoplanarPoint(normal, centerWorld),
    };
    try {
      this.container.setPointerCapture(e.pointerId);
    } catch {
      // yapay olaylarda işaretçi yok
    }
    this.view.controls.enabled = false;
  };

  private onPointerMove = (e: PointerEvent) => {
    if (!this.drag || e.pointerId !== this.drag.pointerId) return;
    const hit = this.view
      .rayAt(e.clientX, e.clientY)
      .ray.intersectPlane(this.drag.plane, new Vector3());
    if (!hit) return;
    const k = this.view.getScale();
    const b = this.view.getBounds();
    const clamp = (v: number, r: readonly [number, number]) => Math.min(r[1], Math.max(r[0], v));
    const round = (v: number) => Math.round(v * 1e4) / 1e4;
    const center: [number, number, number] = [
      round(clamp(hit.x / k[0], b.x)),
      round(clamp(hit.y / k[1], b.y)),
      round(clamp(hit.z / k[2], b.z)),
    ];
    const obj = useObjects.getState().objects.find((o) => o.id === this.drag!.id);
    if (!obj) return;
    useObjects.getState().update(obj.id, {
      field: { ...obj.field, flux: { ...obj.field.flux, center } },
    });
  };

  private onPointerUp = (e: PointerEvent) => {
    if (!this.drag || e.pointerId !== this.drag.pointerId) return;
    if (this.container.hasPointerCapture(e.pointerId)) {
      this.container.releasePointerCapture(e.pointerId);
    }
    this.drag = null;
    this.view.controls.enabled = true;
  };
}
