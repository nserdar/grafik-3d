import { BufferAttribute, BufferGeometry, Group, Mesh, MeshStandardMaterial } from 'three';
import { chain } from '../core/dh.ts';
import { ik2r, ik3r } from '../core/ik.ts';
import { linkPart, mergePainted, originOf, paint, triadParts } from '../geometry/frameMesh.ts';
import { pointMesh } from '../geometry/markers.ts';
import type { MeshData } from '../geometry/mesh.ts';
import type { SceneView } from '../scene/SceneView.ts';
import { resolveObjects } from './analyze.ts';
import { robotValues } from './dhStep.ts';
import { planarArm, useIk } from './ik.ts';
import { useObjects } from './objects.ts';
import { useSettings } from './settings.ts';

/** Hayalet çözüm renkleri (doğrusal RGB): dirsek yukarı mavi, aşağı turuncu. */
export const IK_COLORS = { up: [0.05, 0.25, 0.85], down: [0.9, 0.35, 0.02] } as const;
const TARGET_COLOR = [0.95, 0.75, 0.05] as const;
const GHOST_OPACITY = 0.4;

function mesh(data: MeshData, opacity: number): Mesh {
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(data.positions, 3));
  g.setAttribute('normal', new BufferAttribute(data.normals, 3));
  g.setAttribute('color', new BufferAttribute(data.colors!, 3));
  g.setIndex(new BufferAttribute(data.indices, 1));
  return new Mesh(
    g,
    new MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.5,
      transparent: opacity < 1,
      opacity,
      depthWrite: opacity === 1,
    }),
  );
}

/** Tüm parçaları tek renge boyar. */
const tint = (parts: MeshData[], rgb: readonly [number, number, number]) =>
  parts.map((p) => paint(p, rgb));

/**
 * Düzlemsel IK hayaletleri: hedef noktası ve iki çözümün (dirsek yukarı/aşağı) kolu soluk
 * renkli olarak çizilir; robotun kendisi (uygulanan çözüm) normal çizimdedir.
 */
export class IkSync {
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
      useIk.subscribe(schedule),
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
    const { id, target } = useIk.getState();
    const { objects } = useObjects.getState();
    const obj = objects.find((o) => o.id === id);
    const a = obj ? planarArm(obj.dh) : null;
    const rows = obj ? robotValues(obj.id, resolveObjects(objects)) : null;
    if (!obj || !a || !rows || !obj.visible) return;

    const k = this.view.getScale();
    const world = this.view.worldBounds();
    const span = Math.max(
      world.x[1] - world.x[0],
      world.y[1] - world.y[0],
      world.z[1] - world.z[0],
    );
    const bounds = this.view.getBounds();
    const side = Math.max(...(['x', 'y', 'z'] as const).map((ax) => bounds[ax][1] - bounds[ax][0]));
    const result =
      a.length === 2
        ? ik2r(a[0]!, a[1]!, target[0], target[1])
        : ik3r([a[0]!, a[1]!, a[2]!], target[0], target[1], target[2]);

    const group = new Group();
    group.name = `ik-${obj.id}`;
    for (const sol of result.solutions) {
      const frames = chain(rows.map((r, i) => ({ ...r, theta: sol.q[i]! })));
      const parts: MeshData[] = [];
      frames.forEach((m, i) => {
        parts.push(...triadParts(m, 0.06 * side, span, k, 0.6));
        if (i > 0) parts.push(linkPart(frames[i - 1]!, m, span, k));
      });
      group.add(mesh(mergePainted(tint(parts, IK_COLORS[sol.elbow])), GHOST_OPACITY));
    }
    const p = originOf([1, 0, 0, target[0], 0, 1, 0, target[1], 0, 0, 1, 0, 0, 0, 0, 1], k);
    group.add(mesh(paint(pointMesh(p, span * 0.018), TARGET_COLOR), 1));
    this.group = group;
    this.view.addOverlay(group);
  }
}
