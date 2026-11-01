import { Color, Group } from 'three';
import { jacobian } from '../core/jacobian.ts';
import { mergePainted, paint, FRAME_SIZES } from '../geometry/frameMesh.ts';
import type { Point3 } from '../geometry/curve.ts';
import { arrowMesh } from '../geometry/markers.ts';
import type { MeshData } from '../geometry/mesh.ts';
import { paintedMesh } from '../scene/overlayMesh.ts';
import type { SceneView } from '../scene/SceneView.ts';
import { resolveObjects } from './analyze.ts';
import { robotValues } from './dhStep.ts';
import { useObjects } from './objects.ts';
import { useSettings } from './settings.ts';

/** Eklem renkleri (panelde sütun başlıkları da aynı). */
export const JOINT_COLORS = [
  '#e69f00',
  '#56b4e9',
  '#009e73',
  '#cc79a7',
  '#d55e00',
  '#0072b2',
  '#9467bd',
  '#7f7f7f',
];

/**
 * Jacobian sütunları: uçtan başlayan oklar. J_v kipinde her ok, o eklem birim hızla dönerken
 * (ya da kayarken) ucun doğrusal hızı; J_ω kipinde ucun açısal hız katkısı (eklem ekseni).
 */
export class RobotJacobianSync {
  private group: Group | null = null;
  private frame = 0;
  private readonly unsubscribers: (() => void)[];

  constructor(private readonly view: SceneView) {
    const schedule = () => {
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
    schedule();
  }

  dispose() {
    cancelAnimationFrame(this.frame);
    this.unsubscribers.forEach((u) => u());
    if (this.group) this.view.removeOverlay(this.group);
  }

  private rebuild() {
    if (this.group) this.view.removeOverlay(this.group);
    this.group = null;
    const { objects } = useObjects.getState();
    const resolution = resolveObjects(objects);
    const k = this.view.getScale();
    const world = this.view.worldBounds();
    const span = Math.max(
      world.x[1] - world.x[0],
      world.y[1] - world.y[0],
      world.z[1] - world.z[0],
    );
    const size = {
      shaft: span * FRAME_SIZES.shaft * 0.8,
      headLength: span * FRAME_SIZES.headLength * 0.8,
      headRadius: span * FRAME_SIZES.headRadius * 0.8,
    };
    const parts: MeshData[] = [];
    for (const obj of objects) {
      const kind = obj.dh.jacobian;
      if (!kind || !obj.visible) continue;
      const rows = robotValues(obj.id, resolution);
      if (!rows) continue;
      const { columns, tip } = jacobian(
        rows,
        obj.dh.rows.map((r) => r.joint),
      );
      const from: Point3 = [tip[0] * k[0], tip[1] * k[1], tip[2] * k[2]];
      columns.forEach((c, i) => {
        const d = kind === 'v' ? c.v : c.w;
        const to: Point3 = [(tip[0] + d[0]) * k[0], (tip[1] + d[1]) * k[1], (tip[2] + d[2]) * k[2]];
        const color = new Color(JOINT_COLORS[i % JOINT_COLORS.length]!);
        parts.push(paint(arrowMesh(from, to, size), [color.r, color.g, color.b]));
      });
    }
    if (parts.length === 0) return;
    const group = new Group();
    group.name = 'robot-jacobian';
    group.add(paintedMesh(mergePainted(parts)));
    this.group = group;
    this.view.addOverlay(group);
  }
}
