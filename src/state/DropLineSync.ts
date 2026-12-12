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
import { OverlaySync, type OverlayMetrics } from './OverlaySync.ts';
import { entryOf, markerEnds, resolveObjects } from './analyze.ts';
import { useObjects } from './objects.ts';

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
export class DropLineSync extends OverlaySync {
  private enabled = false;

  setEnabled(on: boolean) {
    this.enabled = on;
    this.rebuild();
  }

  protected build({ k, span, bounds }: OverlayMetrics): Group | null {
    if (!this.enabled) return null;
    const { objects } = useObjects.getState();
    const resolution = resolveObjects(objects);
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
    return group;
  }
}
