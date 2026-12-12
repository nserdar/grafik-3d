import { Group } from 'three';
import { jacobian } from '../core/jacobian.ts';
import { ellipsoidRadii, manipulability } from '../core/manipulability.ts';
import type { Point3 } from '../geometry/curve.ts';
import { ellipsoidMesh } from '../geometry/ellipsoid.ts';
import { FRAME_SIZES, paint } from '../geometry/frameMesh.ts';
import { arrowMesh } from '../geometry/markers.ts';
import type { MeshData } from '../geometry/mesh.ts';
import { paintedMesh } from '../scene/overlayMesh.ts';
import type { SceneView } from '../scene/SceneView.ts';
import { OverlaySync, type OverlayMetrics } from './OverlaySync.ts';
import { resolveObjects } from './analyze.ts';
import { robotValues } from './dhStep.ts';
import { useObjects } from './objects.ts';

/** Elipsoit renkleri (doğrusal RGB): hız yeşil, kuvvet turuncu; kaybolan yön oku kırmızı. */
export const ELLIPSOID_COLORS = {
  velocity: [0.05, 0.45, 0.2],
  force: [0.9, 0.4, 0.02],
} as const;
const LOST_COLOR = [0.85, 0.05, 0.05] as const;
const OPACITY = 0.35;
/** Kuvvet elipsoidinin üst sınırı ve kaybolan yön okunun boyu, kutunun en uzun kenarına oranla. */
const FORCE_CAP = 0.3;
const LOST_LENGTH = 0.18;

/** Veri koordinatındaki ağı eksen ölçeğiyle dünyaya taşır (normal ters ölçekle). */
function toWorld(mesh: MeshData, k: readonly [number, number, number]): MeshData {
  const positions = mesh.positions.map((v, i) => v * k[i % 3]!);
  const normals = new Float32Array(mesh.normals.length);
  for (let i = 0; i < normals.length; i += 3) {
    const n = [mesh.normals[i]! / k[0], mesh.normals[i + 1]! / k[1], mesh.normals[i + 2]! / k[2]];
    const len = Math.hypot(n[0]!, n[1]!, n[2]!) || 1;
    for (let c = 0; c < 3; c++) normals[i + c] = n[c]! / len;
  }
  return { ...mesh, positions, normals };
}

/**
 * Uçta hız ya da kuvvet elipsoidi (konum Jacobian'ı); tekilliğe yaklaşınca kaybolan yönde iki
 * yönlü kırmızı ok. Eklem kaydırıcısı, oynatma ya da sürükleme değiştikçe güncellenir.
 */
export class RobotEllipsoidSync extends OverlaySync {
  constructor(view: SceneView) {
    super(view);
  }

  protected build({ k, span, side }: OverlayMetrics): Group | null {
    const { objects } = useObjects.getState();
    const resolution = resolveObjects(objects);
    const group = new Group();
    group.name = 'robot-ellipsoid';
    for (const obj of objects) {
      const kind = obj.dh.ellipsoid;
      if (!kind || !obj.visible) continue;
      const rows = robotValues(obj.id, resolution);
      if (!rows) continue;
      const joints = obj.dh.rows.map((r) => r.joint);
      const m = manipulability(rows, joints);
      const { tip } = jacobian(rows, joints);
      const radii = ellipsoidRadii(m, kind, FORCE_CAP * side);
      const mesh = ellipsoidMesh(tip, m.axes, radii, 0.002 * side);
      group.add(paintedMesh(paint(toWorld(mesh, k), ELLIPSOID_COLORS[kind]), OPACITY));
      if (m.lost) {
        const from: Point3 = [tip[0] * k[0], tip[1] * k[1], tip[2] * k[2]];
        const size = {
          shaft: span * FRAME_SIZES.shaft,
          headLength: span * FRAME_SIZES.headLength,
          headRadius: span * FRAME_SIZES.headRadius,
        };
        for (const sign of [1, -1]) {
          const to = tip.map(
            (c, i) => (c + sign * LOST_LENGTH * side * m.lost![i]!) * k[i]!,
          ) as Point3;
          group.add(paintedMesh(paint(arrowMesh(from, to, size), LOST_COLOR)));
        }
      }
    }
    return group;
  }
}
