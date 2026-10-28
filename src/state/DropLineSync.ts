import {
  BufferGeometry,
  Float32BufferAttribute,
  Group,
  Line,
  LineDashedMaterial,
  LineLoop,
  LineBasicMaterial,
} from 'three';
import type { Interval } from '../core/bounds.ts';
import type { SceneView } from '../scene/SceneView.ts';
import { entryOf, markerEnds, resolveObjects } from './analyze.ts';
import { useObjects } from './objects.ts';
import { useSettings } from './settings.ts';

/** Ayak halkasının köşe sayısı ve boyutu (kutu boyuna oranla); kesik uzunluğu. */
const FOOT_SEGMENTS = 24;
const FOOT_RADIUS = 0.012;
const DASH = 0.012;

/**
 * Düşüş çizgisinin indiği yükseklik: z = 0 kutunun içindeyse orası (xy düzlemi), değilse
 * kutunun tabanı. Nokta zaten oradaysa null (çizgi gereksiz).
 */
export function dropBase(z: number, zRange: Interval, eps = 1e-9): number | null {
  const base = zRange[0] <= 0 && 0 <= zRange[1] ? 0 : zRange[0];
  return Math.abs(z - base) <= eps * (zRange[1] - zRange[0]) ? null : base;
}

/**
 * Noktalardan aşağı kesikli düşüş çizgileri (derinlik ipucu): noktanın xy konumu ve yüksekliği
 * bir bakışta okunur. Satır rengindedir; nokta kutunun dışındaysa çizilmez.
 */
export class DropLineSync {
  private group: Group | null = null;
  private enabled = false;
  private frame = 0;
  private readonly unsubscribers: (() => void)[];

  constructor(private readonly view: SceneView) {
    const schedule = () => {
      // Kutu ve ölçek uygulandıktan sonra (aynı olaydaki diğer abonelerden sonra) kur
      cancelAnimationFrame(this.frame);
      this.frame = requestAnimationFrame(() => this.rebuild());
    };
    this.unsubscribers = [
      useObjects.subscribe((s, prev) => {
        if (s.objects !== prev.objects) schedule();
      }),
      useSettings.subscribe((s, prev) => {
        if (s.bounds !== prev.bounds || s.equalScale !== prev.equalScale) schedule();
      }),
    ];
  }

  setEnabled(on: boolean) {
    this.enabled = on;
    this.rebuild();
  }

  dispose() {
    cancelAnimationFrame(this.frame);
    this.unsubscribers.forEach((u) => u());
    this.clear();
  }

  private clear() {
    if (this.group) this.view.removeOverlay(this.group);
    this.group = null;
  }

  private rebuild() {
    this.clear();
    if (!this.enabled) return;
    const { objects } = useObjects.getState();
    const resolution = resolveObjects(objects);
    const bounds = this.view.getBounds();
    const k = this.view.getScale();
    const world = this.view.worldBounds();
    const span = Math.max(
      world.x[1] - world.x[0],
      world.y[1] - world.y[0],
      world.z[1] - world.z[0],
    );
    const group = new Group();
    group.name = 'drop-lines';
    for (const obj of objects) {
      if (!obj.visible || resolution.issues[obj.id]) continue;
      const entry = entryOf(obj, resolution);
      if (entry.kind !== 'point') continue;
      const ends = markerEnds(entry, resolution.values, resolution.points);
      if (!ends) continue;
      const [x, y, z] = ends[0];
      const inside = (['x', 'y', 'z'] as const).every(
        (a, i) => bounds[a][0] <= [x, y, z][i]! && [x, y, z][i]! <= bounds[a][1],
      );
      const base = inside ? dropBase(z, bounds.z) : null;
      if (base === null) continue;
      const [wx, wy, wz, wb] = [x * k[0], y * k[1], z * k[2], base * k[2]];

      const line = new Line(
        new BufferGeometry().setAttribute(
          'position',
          new Float32BufferAttribute([wx, wy, wz, wx, wy, wb], 3),
        ),
        new LineDashedMaterial({
          color: obj.color,
          dashSize: DASH * span,
          gapSize: DASH * span,
          transparent: true,
          opacity: 0.75,
        }),
      );
      line.computeLineDistances();
      group.add(line);

      const r = FOOT_RADIUS * span;
      const foot: number[] = [];
      for (let i = 0; i < FOOT_SEGMENTS; i++) {
        const a = (2 * Math.PI * i) / FOOT_SEGMENTS;
        foot.push(wx + r * Math.cos(a), wy + r * Math.sin(a), wb);
      }
      group.add(
        new LineLoop(
          new BufferGeometry().setAttribute('position', new Float32BufferAttribute(foot, 3)),
          new LineBasicMaterial({ color: obj.color, transparent: true, opacity: 0.9 }),
        ),
      );
    }
    if (group.children.length > 0) {
      this.group = group;
      this.view.addOverlay(group);
    }
  }
}
