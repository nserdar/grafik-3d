import {
  BufferAttribute,
  BufferGeometry,
  Group,
  LineBasicMaterial,
  LineLoop,
  Mesh,
  MeshStandardMaterial,
  Plane,
  Vector3,
  type Object3D,
} from 'three';
import { scaleBounds, type Bounds, type Scale } from '../core/bounds.ts';
import type { Axis } from '../core/classify.ts';
import type { Point3 } from '../geometry/curve.ts';
import { planeAxes, planePoint, seedPoints, type StreamSettings } from '../geometry/field.ts';
import { mergeMeshes, pointMesh, segmentMesh } from '../geometry/markers.ts';
import type { MeshData } from '../geometry/mesh.ts';
import { pickHandle } from '../scene/pick.ts';
import type { SceneView } from '../scene/SceneView.ts';
import { entryOf, evaluateConstant, resolveObjects } from './analyze.ts';
import { useObjects, type PlotObject } from './objects.ts';
import { useSettings } from './settings.ts';

const AXIS_INDEX = { x: 0, y: 1, z: 2 } as const;
const COLOR = '#999999';
const HANDLE_COLOR = '#56b4e9';
/** Boyutlar, kutunun en uzun kenarına (dünya) oranla. */
const SEED_RADIUS = 0.006;
const HANDLE_RADIUS = 0.013;
const RAKE_RADIUS = 0.003;
const CLICK_SLOP = 5;
const CLICK_MS = 500;

interface Drag {
  id: string;
  end: 0 | 1;
  pointerId: number;
}

/**
 * Vektör alanının akım çizgisi tohumlarını sahnede gösterir ve düzenletir:
 * tohum düzleminin çerçevesi, tohum noktaları, tırmığın sürüklenebilir uçları; "tıklama"
 * kipinde düzleme tıklamak yeni tohum ekler. Akım çizgilerinin kendisi worker'da üretilir.
 */
export class StreamSync {
  private readonly overlays = new Map<string, Group>();
  private drag: Drag | null = null;
  private down: { x: number; y: number; t: number } | null = null;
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

  /** Akım çizgisi açık, görünür vektör alanı satırları ve tohum düzlemlerinin konumu. */
  private targets(): { obj: PlotObject; s: StreamSettings; at: number }[] {
    const { objects } = useObjects.getState();
    const resolution = resolveObjects(objects);
    const out: { obj: PlotObject; s: StreamSettings; at: number }[] = [];
    for (const obj of objects) {
      const s = obj.field.stream;
      if (!s.enabled || !obj.visible || resolution.issues[obj.id]) continue;
      if (entryOf(obj, resolution).kind !== 'field') continue;
      const at = evaluateConstant(s.at, resolution.values);
      if (Number.isFinite(at)) out.push({ obj, s, at });
    }
    return out;
  }

  sync() {
    const bounds = this.view.getBounds();
    const scale = this.view.getScale();
    const world = scaleBounds(bounds, scale);
    const span = Math.max(...(['x', 'y', 'z'] as const).map((a) => world[a][1] - world[a][0]));
    const seen = new Set<string>();
    for (const { obj, s, at } of this.targets()) {
      seen.add(obj.id);
      const old = this.overlays.get(obj.id);
      if (old) this.view.removeOverlay(old);
      const group = buildSeedOverlay(s, at, bounds, scale, span);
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
        if (o.userData.rakeEnd !== undefined) handles.push(o);
      });
    }
    const hit = pickHandle(this.view, handles, e.clientX, e.clientY, e.pointerType);
    if (!hit) {
      this.down = { x: e.clientX, y: e.clientY, t: e.timeStamp };
      return;
    }
    e.stopPropagation();
    e.preventDefault();
    this.drag = {
      id: hit.parent!.name,
      end: hit.userData.rakeEnd as 0 | 1,
      pointerId: e.pointerId,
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
    const target = this.targets().find((t) => t.obj.id === this.drag!.id);
    const uv = target && this.planeUV(target.s.axis, target.at, e.clientX, e.clientY);
    if (!target || !uv) return;
    const rake: StreamSettings['rake'] = [...target.s.rake];
    rake[this.drag.end] = uv;
    this.updateStream(target.obj, { rake });
  };

  private onPointerUp = (e: PointerEvent) => {
    if (this.drag && e.pointerId === this.drag.pointerId) {
      if (this.container.hasPointerCapture(e.pointerId)) {
        this.container.releasePointerCapture(e.pointerId);
      }
      this.drag = null;
      this.view.controls.enabled = true;
      return;
    }
    const down = this.down;
    this.down = null;
    if (
      e.type !== 'pointerup' ||
      !down ||
      Math.hypot(e.clientX - down.x, e.clientY - down.y) >= CLICK_SLOP ||
      e.timeStamp - down.t >= CLICK_MS
    ) {
      return;
    }
    // Tıklama kipindeki ilk alan: düzleme tıklanan nokta yeni tohum.
    const target = this.targets().find((t) => t.s.seeding === 'click');
    const uv = target && this.planeUV(target.s.axis, target.at, e.clientX, e.clientY);
    if (target && uv) this.updateStream(target.obj, { points: [...target.s.points, uv] });
  };

  /** Işının tohum düzlemiyle kesişimi, düzlem koordinatında; kutu dışındaysa null. */
  private planeUV(axis: Axis, at: number, x: number, y: number): [number, number] | null {
    const k = this.view.getScale();
    const i = AXIS_INDEX[axis];
    const normal = new Vector3();
    normal.setComponent(i, 1);
    const hit = this.view
      .rayAt(x, y)
      .ray.intersectPlane(new Plane(normal, -at * k[i]!), new Vector3());
    if (!hit) return null;
    const data = [hit.x / k[0], hit.y / k[1], hit.z / k[2]];
    const b = this.view.getBounds();
    const [ua, va] = planeAxes(axis);
    const names = ['x', 'y', 'z'] as const;
    const inside = (j: 0 | 1 | 2) => data[j]! >= b[names[j]][0] && data[j]! <= b[names[j]][1];
    if (!inside(ua) || !inside(va)) return null;
    const round = (v: number) => Math.round(v * 1e4) / 1e4;
    return [round(data[ua]!), round(data[va]!)];
  }

  private updateStream(obj: PlotObject, patch: Partial<StreamSettings>) {
    useObjects.getState().update(obj.id, {
      field: { ...obj.field, stream: { ...obj.field.stream, ...patch } },
    });
  }
}

const mul = (p: readonly number[], k: Scale): Point3 => [p[0]! * k[0], p[1]! * k[1], p[2]! * k[2]];

function meshOf(data: MeshData, color: string): Mesh {
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(data.positions, 3));
  g.setAttribute('normal', new BufferAttribute(data.normals, 3));
  g.setIndex(new BufferAttribute(data.indices, 1));
  const m = new Mesh(g, new MeshStandardMaterial({ color, roughness: 0.5, depthTest: false }));
  m.renderOrder = 10;
  return m;
}

/** Tohum düzleminin çerçevesi, tohum noktaları ve tırmık (dünya koordinatı). */
export function buildSeedOverlay(
  s: StreamSettings,
  at: number,
  bounds: Bounds,
  scale: Scale,
  span: number,
): Group {
  const group = new Group();
  const [a, b] = planeAxes(s.axis);
  const names = ['x', 'y', 'z'] as const;
  const [u0, u1] = bounds[names[a]];
  const [v0, v1] = bounds[names[b]];
  const corners = [
    [u0, v0],
    [u1, v0],
    [u1, v1],
    [u0, v1],
  ].map((uv) => mul(planePoint(s.axis, at, uv as [number, number]), scale));
  const frame = new LineLoop(
    new BufferGeometry().setFromPoints(corners.map((c) => new Vector3(...c))),
    new LineBasicMaterial({ color: COLOR, transparent: true, opacity: 0.6 }),
  );
  group.add(frame);

  // Düzlem ızgarasında tohum çok olabilir; noktaları yalnızca tırmık ve tıklamada göster.
  if (s.seeding !== 'plane') {
    const seeds = seedPoints(s, at, bounds).map((p) =>
      pointMesh(mul(p, scale), span * SEED_RADIUS, 8, 6),
    );
    if (seeds.length) group.add(meshOf(mergeMeshes(seeds), COLOR));
  }
  if (s.seeding === 'rake') {
    const [p, q] = s.rake.map((uv) => mul(planePoint(s.axis, at, uv), scale)) as [Point3, Point3];
    group.add(meshOf(segmentMesh(p, q, span * RAKE_RADIUS), HANDLE_COLOR));
    ([p, q] as const).forEach((c, end) => {
      const h = meshOf(pointMesh(c, span * HANDLE_RADIUS), HANDLE_COLOR);
      h.userData.rakeEnd = end;
      group.add(h);
    });
  }
  return group;
}
