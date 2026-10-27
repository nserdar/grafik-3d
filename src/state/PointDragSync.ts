import { Plane, Vector3 } from 'three';
import type { MathNode } from 'mathjs';
import type { Entry } from '../core/classify.ts';
import { formatNumber } from '../core/format.ts';
import { niceStep } from '../core/ticks.ts';
import { PICK_PX_MOUSE, PICK_PX_TOUCH } from '../scene/pick.ts';
import type { SceneView } from '../scene/SceneView.ts';
import { entryOf, resolveObjects } from './analyze.ts';
import { useObjects, type PlotObject } from './objects.ts';

/** Sayı (ya da eksi sayı) sabiti mi? */
function literal(n: MathNode): number | null {
  if (n.type === 'ConstantNode') return Number((n as unknown as { value: unknown }).value);
  const op = n as unknown as { fn?: string; args?: MathNode[] };
  if (n.type === 'OperatorNode' && op.fn === 'unaryMinus' && op.args?.[0]) {
    const v = literal(op.args[0]);
    return v === null ? null : -v;
  }
  if (n.type === 'ParenthesisNode') return literal((n as unknown as { content: MathNode }).content);
  return null;
}

/** Koordinatları sayı olan nokta satırı: konumu ve LaTeX'te "=" öncesi (ad) kısmı. */
export function draggablePoint(
  obj: PlotObject,
  entry: Entry,
): { at: [number, number, number]; prefix: string } | null {
  if (entry.kind !== 'point') return null;
  const at = entry.comps.map(literal);
  if (at.some((v) => v === null || !Number.isFinite(v))) return null;
  const eq = obj.latex.indexOf('=');
  return { at: at as [number, number, number], prefix: eq >= 0 ? obj.latex.slice(0, eq + 1) : '' };
}

/**
 * Koordinatları sayı olan noktaları (A = (1, 2, 0) gibi) sahnede sürükletir: ekrana paralel
 * düzlemde, kutu içinde, kutu boyuna göre yuvarlanmış adımlarla. Satırın LaTeX'i yeniden yazılır;
 * noktaya bağlı her şey (charges alanı, vektörler) kendiliğinden güncellenir.
 */
export class PointDragSync {
  private drag: { id: string; prefix: string; pointerId: number; plane: Plane } | null = null;
  private readonly container: HTMLElement;

  constructor(private readonly view: SceneView) {
    this.container = view.renderer.domElement.parentElement!;
    this.container.addEventListener('pointerdown', this.onPointerDown, { capture: true });
    this.container.addEventListener('pointermove', this.onPointerMove);
    this.container.addEventListener('pointerup', this.onPointerUp);
    this.container.addEventListener('pointercancel', this.onPointerUp);
  }

  dispose() {
    this.container.removeEventListener('pointerdown', this.onPointerDown, { capture: true });
    this.container.removeEventListener('pointermove', this.onPointerMove);
    this.container.removeEventListener('pointerup', this.onPointerUp);
    this.container.removeEventListener('pointercancel', this.onPointerUp);
  }

  /** Ekranda (x, y)'ye en yakın sürüklenebilir nokta. */
  private pick(x: number, y: number, pointerType: string) {
    const { objects } = useObjects.getState();
    const resolution = resolveObjects(objects);
    const k = this.view.getScale();
    const rect = this.view.renderer.domElement.getBoundingClientRect();
    let best: { obj: PlotObject; prefix: string; world: Vector3; d: number } | null = null;
    for (const obj of objects) {
      if (!obj.visible || resolution.issues[obj.id]) continue;
      const p = draggablePoint(obj, entryOf(obj, resolution));
      if (!p) continue;
      const world = new Vector3(p.at[0] * k[0], p.at[1] * k[1], p.at[2] * k[2]);
      const s = world.clone().project(this.view.camera);
      if (s.z > 1) continue;
      const d = Math.hypot(
        rect.left + ((s.x + 1) / 2) * rect.width - x,
        rect.top + ((1 - s.y) / 2) * rect.height - y,
      );
      const radius = pointerType === 'mouse' ? PICK_PX_MOUSE : PICK_PX_TOUCH;
      if (d <= radius && (!best || d < best.d)) best = { obj, prefix: p.prefix, world, d };
    }
    return best;
  }

  private onPointerDown = (e: PointerEvent) => {
    if (e.button !== 0) return;
    const hit = this.pick(e.clientX, e.clientY, e.pointerType);
    if (!hit) return;
    e.stopPropagation();
    e.preventDefault();
    const normal = new Vector3();
    this.view.camera.getWorldDirection(normal);
    this.drag = {
      id: hit.obj.id,
      prefix: hit.prefix,
      pointerId: e.pointerId,
      plane: new Plane().setFromNormalAndCoplanarPoint(normal, hit.world),
    };
    try {
      this.container.setPointerCapture(e.pointerId);
    } catch {
      // yapay olaylarda işaretçi yok
    }
    this.view.controls.enabled = false;
  };

  private onPointerMove = (e: PointerEvent) => {
    if (!this.drag) {
      if (
        e.pointerType === 'mouse' &&
        e.buttons === 0 &&
        this.pick(e.clientX, e.clientY, 'mouse')
      ) {
        this.container.style.cursor = 'grab';
      }
      return;
    }
    if (e.pointerId !== this.drag.pointerId) return;
    const hit = this.view
      .rayAt(e.clientX, e.clientY)
      .ray.intersectPlane(this.drag.plane, new Vector3());
    if (!hit) return;
    const k = this.view.getScale();
    const b = this.view.getBounds();
    const axes = ['x', 'y', 'z'] as const;
    const coords = axes.map((a, i) => {
      const [lo, hi] = b[a];
      const step = niceStep(hi - lo, 100);
      const decimals = Math.max(0, -Math.floor(Math.log10(step)));
      const v = Math.min(hi, Math.max(lo, hit.getComponent(i) / k[i]!));
      return formatNumber(Math.round(v / step) * step, decimals);
    });
    useObjects.getState().update(this.drag.id, {
      latex: `${this.drag.prefix}\\left(${coords.join(',')}\\right)`,
    });
  };

  private onPointerUp = (e: PointerEvent) => {
    if (!this.drag || e.pointerId !== this.drag.pointerId) return;
    if (this.container.hasPointerCapture(e.pointerId)) {
      this.container.releasePointerCapture(e.pointerId);
    }
    this.drag = null;
    this.view.controls.enabled = true;
    this.container.style.cursor = '';
  };
}
