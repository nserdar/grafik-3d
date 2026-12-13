import { Group } from 'three';
import { gravityLoad } from '../core/gravity.ts';
import type { Point3 } from '../geometry/curve.ts';
import { FRAME_SIZES, paint } from '../geometry/frameMesh.ts';
import { arrowMesh, pointMesh } from '../geometry/markers.ts';
import { paintedMesh } from '../scene/overlayMesh.ts';
import { OverlaySync, type OverlayMetrics } from './OverlaySync.ts';
import { resolveObjects } from './analyze.ts';
import { robotValues } from './dhStep.ts';
import { useObjects } from './objects.ts';

/** Ağırlık okları (doğrusal RGB): bağlar mavi, uç yükü turuncu. */
const LINK_COLOR = [0.02, 0.35, 0.65] as const;
const PAYLOAD_COLOR = [0.85, 0.35, 0.0] as const;
/** En ağır kütlenin oku kutunun bu oranı; diğerleri kütleyle orantılı. */
const MAX_LENGTH = 0.14;

/** Bağ kütle merkezlerinde aşağı ağırlık okları (mg), uçta yük. */
export class RobotGravitySync extends OverlaySync {
  protected build({ k, span, side }: OverlayMetrics): Group | null {
    const { objects } = useObjects.getState();
    const resolution = resolveObjects(objects);
    const group = new Group();
    group.name = 'robot-gravity';
    for (const obj of objects) {
      if (!obj.dh.gravity || !obj.visible) continue;
      const rows = robotValues(obj.id, resolution);
      if (!rows) continue;
      const load = gravityLoad(
        rows,
        obj.dh.rows.map((r) => r.joint),
        obj.dh.gravity.payload,
      );
      const heaviest = Math.max(...load.masses.map((m) => m.mass), 1e-12);
      const size = {
        shaft: span * FRAME_SIZES.shaft,
        headLength: span * FRAME_SIZES.headLength,
        headRadius: span * FRAME_SIZES.headRadius,
      };
      for (const m of load.masses) {
        const color = m.payload ? PAYLOAD_COLOR : LINK_COLOR;
        const from: Point3 = [m.at[0] * k[0], m.at[1] * k[1], m.at[2] * k[2]];
        const len = MAX_LENGTH * side * (0.25 + (0.75 * m.mass) / heaviest);
        const to: Point3 = [from[0], from[1], (m.at[2] - len) * k[2]];
        group.add(paintedMesh(paint(arrowMesh(from, to, size), color)));
        group.add(paintedMesh(paint(pointMesh(from, span * 0.008), color)));
      }
    }
    return group;
  }
}
