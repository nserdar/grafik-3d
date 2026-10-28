import { BufferAttribute, BufferGeometry, Group, Mesh, MeshStandardMaterial } from 'three';
import type { Point3 } from '../geometry/curve.ts';
import type { MeshData } from '../geometry/mesh.ts';
import { tubeMesh } from '../geometry/tube.ts';
import type { SceneView } from '../scene/SceneView.ts';
import { resolveObjects } from './analyze.ts';
import { useObjects } from './objects.ts';
import { useRobotTrace } from './robotTrace.ts';
import { useSettings } from './settings.ts';

/** İzde tutulan en çok nokta (eskiler düşer). */
export const TRACE_LIMIT = 2000;
const TRACE_COLOR = '#cc79a7';
/** Kalınlık, kutunun en uzun kenarına (dünya) oranla. */
const TRACE_RADIUS = 0.0025;

/**
 * Uç efektör izi: izi açık robotların uç noktası (T₀ₙ'in başlangıcı, veri koordinatı) her
 * değişimde kaydedilir; ardışık noktalar ince tüp olarak çizilir. Yeni nokta öncekine çok
 * yakınsa eklenmez. Tablo ya da izin kapanması, "İzi temizle" izi sıfırlar.
 */
export class TraceRecorder {
  private readonly points = new Map<string, Point3[]>();

  /** Noktayı ekler; iz değiştiyse true. `eps` en küçük adım (veri birimi). */
  push(id: string, p: Point3, eps: number): boolean {
    const list = this.points.get(id) ?? [];
    const last = list[list.length - 1];
    if (last && Math.hypot(p[0] - last[0], p[1] - last[1], p[2] - last[2]) < eps) return false;
    list.push(p);
    if (list.length > TRACE_LIMIT) list.splice(0, list.length - TRACE_LIMIT);
    this.points.set(id, list);
    return true;
  }

  get(id: string): readonly Point3[] {
    return this.points.get(id) ?? [];
  }

  clear(id: string) {
    this.points.delete(id);
  }

  /** Listede olmayan kimliklerin izlerini atar. */
  keep(ids: ReadonlySet<string>) {
    for (const id of [...this.points.keys()]) if (!ids.has(id)) this.points.delete(id);
  }
}

function mesh(data: MeshData): Mesh {
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(data.positions, 3));
  g.setAttribute('normal', new BufferAttribute(data.normals, 3));
  g.setIndex(new BufferAttribute(data.indices, 1));
  return new Mesh(g, new MeshStandardMaterial({ color: TRACE_COLOR, roughness: 0.6 }));
}

export class RobotTraceSync {
  private readonly recorder = new TraceRecorder();
  private group: Group | null = null;
  private frame = 0;
  private readonly unsubscribers: (() => void)[];
  /** İzin hangi tablo için kaydedildiği: tablo değişince iz sıfırlanır. */
  private readonly tables = new Map<string, string>();

  constructor(private readonly view: SceneView) {
    const schedule = () => {
      cancelAnimationFrame(this.frame);
      this.frame = requestAnimationFrame(() => this.update());
    };
    this.unsubscribers = [
      useObjects.subscribe((s, prev) => {
        if (s.objects !== prev.objects) schedule();
      }),
      useSettings.subscribe((s, prev) => {
        if (s.bounds !== prev.bounds || s.equalScale !== prev.equalScale) schedule();
      }),
      useRobotTrace.subscribe((s, prev) => {
        for (const id of Object.keys(s.clears))
          if (s.clears[id] !== prev.clears[id]) this.recorder.clear(id);
        schedule();
      }),
    ];
    schedule();
  }

  dispose() {
    cancelAnimationFrame(this.frame);
    this.unsubscribers.forEach((u) => u());
    if (this.group) this.view.removeOverlay(this.group);
  }

  private update() {
    const { objects } = useObjects.getState();
    const resolution = resolveObjects(objects);
    const bounds = this.view.getBounds();
    const k = this.view.getScale();
    const side = Math.max(...(['x', 'y', 'z'] as const).map((a) => bounds[a][1] - bounds[a][0]));
    const world = this.view.worldBounds();
    const span = Math.max(
      world.x[1] - world.x[0],
      world.y[1] - world.y[0],
      world.z[1] - world.z[0],
    );
    const active = new Set<string>();
    for (const obj of objects) {
      const c = resolution.chains[obj.id];
      if (!obj.dh.trace || !c || !obj.visible) continue;
      active.add(obj.id);
      const table = JSON.stringify(obj.dh.rows);
      if (this.tables.get(obj.id) !== table) {
        this.recorder.clear(obj.id);
        this.tables.set(obj.id, table);
      }
      const m = c[c.length - 1]!;
      this.recorder.push(obj.id, [m[3]!, m[7]!, m[11]!], side * 1e-4);
    }
    this.recorder.keep(active);

    if (this.group) this.view.removeOverlay(this.group);
    this.group = null;
    const pieces = [...active]
      .map((id) =>
        this.recorder.get(id).map((p) => [p[0] * k[0], p[1] * k[1], p[2] * k[2]] as Point3),
      )
      .filter((p) => p.length > 1);
    if (pieces.length === 0) return;
    const group = new Group();
    group.name = 'robot-trace';
    group.add(mesh(tubeMesh(pieces, span * TRACE_RADIUS, 6)));
    this.group = group;
    this.view.addOverlay(group);
  }
}
