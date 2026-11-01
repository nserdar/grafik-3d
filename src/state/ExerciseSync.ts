import { Group } from 'three';
import { chain } from '../core/dh.ts';
import { linkPart, mergePainted, originOf, paint, triadParts } from '../geometry/frameMesh.ts';
import { pointMesh, segmentMesh } from '../geometry/markers.ts';
import type { MeshData } from '../geometry/mesh.ts';
import { paintedMesh } from '../scene/overlayMesh.ts';
import type { SceneView } from '../scene/SceneView.ts';
import { resolveObjects } from './analyze.ts';
import { evaluateRows, useExercise } from './exercise.ts';
import { useObjects } from './objects.ts';
import { useSettings } from './settings.ts';

const TARGET_COLOR = [0.55, 0.35, 0.8] as const;
const GUESS_COLOR = [0.95, 0.75, 0.05] as const;
const TARGET_OPACITY = 0.4;

/**
 * Alıştırma katmanı. Tablo bulmada hedef robot şimdiki q ile soluk mor hayalet: öğrenci kendi
 * tablosunu onunla örtüştürür. Uç tahmininde robot gösterilene dek gizlenir; tahmin sarı nokta,
 * gösterildikten sonra uca ince çizgiyle bağlanır.
 */
export class ExerciseSync {
  private group: Group | null = null;
  private readonly hidden = new Set<string>();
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
      useExercise.subscribe(schedule),
      view.onSurfaceChange((id) => {
        if (this.hidden.has(id)) this.hide(id);
      }),
    ];
    schedule();
  }

  dispose() {
    cancelAnimationFrame(this.frame);
    this.unsubscribers.forEach((u) => u());
    if (this.group) this.view.removeOverlay(this.group);
  }

  private hide(id: string) {
    const o = this.view.getObject(id);
    if (o) o.visible = false;
  }

  private rebuild() {
    if (this.group) this.view.removeOverlay(this.group);
    this.group = null;
    const { objects } = useObjects.getState();
    const { revealed, guess } = useExercise.getState();
    const { values } = resolveObjects(objects);
    const k = this.view.getScale();
    const b = this.view.worldBounds();
    const span = Math.max(b.x[1] - b.x[0], b.y[1] - b.y[0], b.z[1] - b.z[0]);
    const bounds = this.view.getBounds();
    const side = Math.max(...(['x', 'y', 'z'] as const).map((a) => bounds[a][1] - bounds[a][0]));
    const group = new Group();
    group.name = 'robot-exercise';
    const concealed = new Set<string>();

    for (const obj of objects) {
      const exercise = obj.dh.exercise;
      if (!exercise || !obj.visible) continue;
      const rows = evaluateRows(exercise.answer, values);
      if (!rows) continue;
      const frames = chain(rows);
      if (exercise.kind === 'table') {
        const parts: MeshData[] = [];
        frames.forEach((m, i) => {
          parts.push(...triadParts(m, 0.08 * side, span, k, 0.6));
          if (i > 0) parts.push(linkPart(frames[i - 1]!, m, span, k));
        });
        const tinted = parts.map((p) => paint(p, TARGET_COLOR));
        group.add(paintedMesh(mergePainted(tinted), TARGET_OPACITY));
        continue;
      }
      if (!revealed[obj.id]) concealed.add(obj.id);
      const g = guess[obj.id];
      if (!g) continue;
      const at = originOf([1, 0, 0, g[0], 0, 1, 0, g[1], 0, 0, 1, g[2], 0, 0, 0, 1], k);
      group.add(paintedMesh(paint(pointMesh(at, span * 0.016), GUESS_COLOR)));
      if (revealed[obj.id]) {
        const tip = originOf(frames[frames.length - 1]!, k);
        group.add(paintedMesh(paint(segmentMesh(at, tip, span * 0.002), GUESS_COLOR)));
      }
    }

    for (const id of this.hidden) {
      if (concealed.has(id)) continue;
      const o = this.view.getObject(id);
      const obj = objects.find((x) => x.id === id);
      if (o) o.visible = obj?.visible ?? true;
    }
    this.hidden.clear();
    for (const id of concealed) {
      this.hidden.add(id);
      this.hide(id);
    }
    if (group.children.length > 0) {
      this.group = group;
      this.view.addOverlay(group);
    }
    this.view.requestRender();
  }
}
