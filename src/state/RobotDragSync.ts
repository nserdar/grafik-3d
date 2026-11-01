import { Group, Plane, Vector3 } from 'three';
import { dlsSolve, type V3 } from '../core/jacobian.ts';
import { formatNumber } from '../core/format.ts';
import type { Point3 } from '../geometry/curve.ts';
import { paint } from '../geometry/frameMesh.ts';
import { pointMesh, segmentMesh } from '../geometry/markers.ts';
import { paintedMesh } from '../scene/overlayMesh.ts';
import type { SceneView } from '../scene/SceneView.ts';
import { resolveObjects } from './analyze.ts';
import { robotValues } from './dhStep.ts';
import { useObjects } from './objects.ts';
import { armScale, ikJoints, useRobotDrag } from './robotDrag.ts';
import { robotJoints } from './robotJoints.ts';
import { useSettings } from './settings.ts';

const HANDLE_COLOR = [0.95, 0.75, 0.05] as const;
const MISS_COLOR = [0.85, 0.08, 0.08] as const;
const PICK_PX_MOUSE = 14;
const PICK_PX_TOUCH = 26;
/** Yazılan eklem değeri ondalığı. */
const DECIMALS = 4;

/**
 * Uçtan sürüklemeli IK: uçta sarı tutamaç; ekrana paralel düzlemde sürüklenir, her harekette
 * şimdiki duruştan DLS çözülür ve eklem kaydırıcıları yazılır. Hedef ulaşılamıyorsa uç en yakın
 * duruşta kalır ve uçtan hedefe kırmızı çizgi çizilir.
 */
export class RobotDragSync {
  private group: Group | null = null;
  private drag: { pointerId: number; plane: Plane } | null = null;
  private frame = 0;
  private readonly container: HTMLElement;
  private readonly unsubscribers: (() => void)[];

  constructor(private readonly view: SceneView) {
    this.container = view.renderer.domElement.parentElement!;
    this.container.addEventListener('pointerdown', this.onPointerDown, { capture: true });
    this.container.addEventListener('pointermove', this.onPointerMove);
    this.container.addEventListener('pointerup', this.onPointerUp);
    this.container.addEventListener('pointercancel', this.onPointerUp);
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
      useRobotDrag.subscribe(schedule),
    ];
    schedule();
  }

  dispose() {
    cancelAnimationFrame(this.frame);
    this.container.removeEventListener('pointerdown', this.onPointerDown, { capture: true });
    this.container.removeEventListener('pointermove', this.onPointerMove);
    this.container.removeEventListener('pointerup', this.onPointerUp);
    this.container.removeEventListener('pointercancel', this.onPointerUp);
    this.unsubscribers.forEach((u) => u());
    if (this.group) this.view.removeOverlay(this.group);
  }

  /** Etkin robotun ucu (veri koordinatı). */
  private tip(): V3 | null {
    const { id } = useRobotDrag.getState();
    if (!id) return null;
    const { objects } = useObjects.getState();
    const obj = objects.find((o) => o.id === id);
    const c = resolveObjects(objects).chains[id];
    if (!obj?.visible || !c) return null;
    const m = c[c.length - 1]!;
    return [m[3]!, m[7]!, m[11]!];
  }

  private span() {
    const b = this.view.worldBounds();
    return Math.max(b.x[1] - b.x[0], b.y[1] - b.y[0], b.z[1] - b.z[0]);
  }

  private world(p: V3): Vector3 {
    const k = this.view.getScale();
    return new Vector3(p[0] * k[0], p[1] * k[1], p[2] * k[2]);
  }

  private rebuild() {
    if (this.group) this.view.removeOverlay(this.group);
    this.group = null;
    const tip = this.tip();
    if (!tip) return;
    const span = this.span();
    const group = new Group();
    group.name = 'robot-drag';
    const at = this.world(tip).toArray() as Point3;
    group.add(paintedMesh(paint(pointMesh(at, span * 0.018), HANDLE_COLOR)));
    const { target, reachable } = useRobotDrag.getState();
    if (target && !reachable) {
      const to = this.world(target).toArray() as Point3;
      group.add(paintedMesh(paint(segmentMesh(at, to, span * 0.003), MISS_COLOR)));
      group.add(paintedMesh(paint(pointMesh(to, span * 0.012), MISS_COLOR)));
    }
    this.group = group;
    this.view.addOverlay(group);
  }

  private near(x: number, y: number, pointerType: string): Vector3 | null {
    const tip = this.tip();
    if (!tip) return null;
    const world = this.world(tip);
    const s = world.clone().project(this.view.camera);
    if (s.z > 1) return null;
    const rect = this.view.renderer.domElement.getBoundingClientRect();
    const d = Math.hypot(
      rect.left + ((s.x + 1) / 2) * rect.width - x,
      rect.top + ((1 - s.y) / 2) * rect.height - y,
    );
    return d <= (pointerType === 'mouse' ? PICK_PX_MOUSE : PICK_PX_TOUCH) ? world : null;
  }

  private onPointerDown = (e: PointerEvent) => {
    if (e.button !== 0) return;
    const world = this.near(e.clientX, e.clientY, e.pointerType);
    if (!world) return;
    e.stopPropagation();
    e.preventDefault();
    const normal = new Vector3();
    this.view.camera.getWorldDirection(normal);
    this.drag = {
      pointerId: e.pointerId,
      plane: new Plane().setFromNormalAndCoplanarPoint(normal, world),
    };
    try {
      this.container.setPointerCapture(e.pointerId);
    } catch {
      // yapay olaylarda işaretçi yok
    }
    this.view.controls.enabled = false;
    useObjects.getState().setInteracting(true);
  };

  private onPointerMove = (e: PointerEvent) => {
    if (!this.drag) {
      if (e.pointerType === 'mouse' && e.buttons === 0 && this.near(e.clientX, e.clientY, 'mouse'))
        this.container.style.cursor = 'grab';
      return;
    }
    if (e.pointerId !== this.drag.pointerId) return;
    const hit = this.view
      .rayAt(e.clientX, e.clientY)
      .ray.intersectPlane(this.drag.plane, new Vector3());
    if (!hit) return;
    const k = this.view.getScale();
    this.solve([hit.x / k[0], hit.y / k[1], hit.z / k[2]]);
  };

  /** Hedefe çöz ve eklem satırlarını tek güncellemede yaz. */
  solve(target: V3) {
    const { id, setSolve } = useRobotDrag.getState();
    const { objects, setLatex } = useObjects.getState();
    const obj = objects.find((o) => o.id === id);
    if (!obj) return;
    const resolution = resolveObjects(objects);
    const rows = robotValues(obj.id, resolution);
    const views = robotJoints(obj, objects, resolution);
    const joints = ikJoints(views);
    if (!rows || !joints) return;
    const r = dlsSolve(
      rows,
      obj.dh.rows.map((x) => x.joint),
      joints,
      target,
      armScale(obj.dh, rows),
    );
    const latex: Record<string, string> = {};
    views.forEach((v, i) => {
      latex[v.paramId!] = `${v.nameLatex}=${formatNumber(r.q[i]!, DECIMALS)}`;
    });
    setLatex(latex);
    setSolve({ target, error: r.error, reachable: r.converged });
  }

  private onPointerUp = (e: PointerEvent) => {
    if (!this.drag || e.pointerId !== this.drag.pointerId) return;
    if (this.container.hasPointerCapture(e.pointerId)) {
      this.container.releasePointerCapture(e.pointerId);
    }
    this.drag = null;
    this.view.controls.enabled = true;
    this.container.style.cursor = '';
    useObjects.getState().setInteracting(false);
    useRobotDrag.getState().setSolve({ target: null, error: null, reachable: true });
  };
}
