import { BufferGeometry, Plane, Vector3, type Group, type Mesh, type Object3D } from 'three';
import { scaleBounds } from '../core/bounds.ts';
import { normalizeAngle, type Vec3 } from '../core/probe.ts';
import { buildProbe, type ProbeHandle } from '../scene/probeMeshes.ts';
import type { SceneView } from '../scene/SceneView.ts';
import { resolveObjects } from './analyze.ts';
import { useObjects } from './objects.ts';
import { probeOf } from './probe.ts';
import { useSettings } from './settings.ts';

/** Bu kadar pikselden az kayan basış tıklamadır: prob tıklanan noktaya taşınır. */
const CLICK_SLOP = 5;
const CLICK_MS = 500;
/** Tutamak yakalama yarıçapı (ekran pikseli). */
const PICK_PX_MOUSE = 14;
const PICK_PX_TOUCH = 24;

interface Drag {
  id: string;
  handle: ProbeHandle;
  pointerId: number;
}

/**
 * Probları sahneye çizer ve sürüklemeyi yönetir.
 *
 * - Prob noktası yüzey üzerinde sürüklenir (ışın yüzeyi keser; açık yüzeyde ışın yüzeyden
 *   kayarsa noktanın yüksekliğindeki yatay düzlemle devam edilir).
 * - Yön okunun ucu noktadan geçen yatay düzlemde döndürülür.
 * - Probu açık bir yüzeye tıklamak probu oraya taşır; sahne döndürme bundan etkilenmez.
 * - Tutamaklara basış, OrbitControls'a ulaşmadan kabın yakalama aşamasında karşılanır.
 */
export class ProbeSync {
  private readonly overlays = new Map<string, Group>();
  private drag: Drag | null = null;
  private down: { x: number; y: number; t: number } | null = null;
  private readonly unsubscribers: (() => void)[];
  private readonly container: HTMLElement;

  constructor(private readonly view: SceneView) {
    this.container = view.renderer.domElement.parentElement!;
    this.container.addEventListener('pointerdown', this.onPointerDown, { capture: true });
    this.container.addEventListener('pointermove', this.onPointerMove);
    this.container.addEventListener('pointerup', this.onPointerUp);
    this.container.addEventListener('pointercancel', this.onPointerUp);
    this.unsubscribers = [
      useObjects.subscribe((s, prev) => {
        if (s.objects !== prev.objects || s.drawState !== prev.drawState) this.sync();
      }),
      useSettings.subscribe((s, prev) => {
        if (s.bounds !== prev.bounds || s.equalScale !== prev.equalScale) this.sync();
      }),
    ];
    this.sync();
  }

  dispose() {
    this.unsubscribers.forEach((u) => u());
    this.container.removeEventListener('pointerdown', this.onPointerDown, { capture: true });
    this.container.removeEventListener('pointermove', this.onPointerMove);
    this.container.removeEventListener('pointerup', this.onPointerUp);
    this.container.removeEventListener('pointercancel', this.onPointerUp);
    for (const g of this.overlays.values()) this.view.removeOverlay(g);
    this.overlays.clear();
  }

  sync() {
    const { objects } = useObjects.getState();
    const resolution = resolveObjects(objects);
    const bounds = this.view.getBounds();
    const scale = this.view.getScale();
    const world = scaleBounds(bounds, scale);
    const span = Math.max(...(['x', 'y', 'z'] as const).map((a) => world[a][1] - world[a][0]));
    const seen = new Set<string>();

    for (const obj of objects) {
      if (!obj.probe.enabled) continue;
      // İlk açılış: kutu ortası (orada tanımlıysa), değilse çizilmiş yüzeyin ona en yakın düğümü.
      if (!obj.probe.at) {
        const at = probeOf(obj, resolution, bounds)?.point ?? this.nearestVertex(obj.id, bounds);
        if (at) {
          useObjects.getState().update(obj.id, { probe: { ...obj.probe, at } });
          return; // güncelleme bu fonksiyonu yeniden çağırır
        }
      }
      const probe = obj.visible ? probeOf(obj, resolution, bounds) : null;
      if (!probe) continue;
      seen.add(obj.id);
      const old = this.overlays.get(obj.id);
      if (old) this.view.removeOverlay(old);
      const group = buildProbe(probe, scale, span);
      group.name = obj.id;
      this.overlays.set(obj.id, group);
      this.view.addOverlay(group);
    }
    for (const [id, g] of this.overlays) {
      if (seen.has(id)) continue;
      this.view.removeOverlay(g);
      this.overlays.delete(id);
    }
  }

  /** Satırın ağında kutu ortasına en yakın düğüm (veri koordinatı). */
  private nearestVertex(id: string, b: ReturnType<SceneView['getBounds']>): Vec3 | null {
    const obj = this.view.getObject(id) as Mesh | undefined;
    const pos = (obj?.geometry as BufferGeometry | undefined)?.getAttribute('position');
    if (!pos || pos.count === 0) return null;
    const c = [(b.x[0] + b.x[1]) / 2, (b.y[0] + b.y[1]) / 2, (b.z[0] + b.z[1]) / 2];
    let best = Infinity;
    let at: Vec3 | null = null;
    for (let i = 0; i < pos.count; i++) {
      const d =
        (pos.getX(i) - c[0]!) ** 2 + (pos.getY(i) - c[1]!) ** 2 + (pos.getZ(i) - c[2]!) ** 2;
      if (d < best) {
        best = d;
        at = [pos.getX(i), pos.getY(i), pos.getZ(i)];
      }
    }
    return at;
  }

  /**
   * Ekranda (x, y)'ye en yakın tutamak. Seçim ekran uzayında yapılır: tutamaklar uzaktan
   * birkaç piksel kalsa da parmakla yakalanabilsin. Önde olan (kameraya yakın) tercih edilir.
   */
  private handleAt(
    x: number,
    y: number,
    pointerType: string,
  ): { id: string; handle: ProbeHandle } | null {
    const radius = pointerType === 'mouse' ? PICK_PX_MOUSE : PICK_PX_TOUCH;
    const rect = this.view.renderer.domElement.getBoundingClientRect();
    let best: { id: string; handle: ProbeHandle; d: number } | null = null;
    for (const [id, group] of this.overlays) {
      group.traverse((o) => {
        const handle = o.userData.probeHandle as ProbeHandle | undefined;
        if (!handle) return;
        const geometry = (o as Mesh).geometry;
        geometry.computeBoundingSphere();
        const p = geometry.boundingSphere!.center.clone().project(this.view.camera);
        if (p.z > 1) return; // kameranın arkasında
        const sx = rect.left + ((p.x + 1) / 2) * rect.width;
        const sy = rect.top + ((1 - p.y) / 2) * rect.height;
        const d = Math.hypot(sx - x, sy - y);
        if (d <= radius && (!best || d < best.d)) best = { id, handle, d };
      });
    }
    // `best` geri çağrıda atanır; TypeScript bunu izleyemez.
    const found = best as { id: string; handle: ProbeHandle } | null;
    return found ? { id: found.id, handle: found.handle } : null;
  }

  private onPointerDown = (e: PointerEvent) => {
    if (e.button !== 0) return;
    const target = this.handleAt(e.clientX, e.clientY, e.pointerType);
    if (!target) {
      this.down = { x: e.clientX, y: e.clientY, t: e.timeStamp };
      return;
    }
    // Tutamak: sahne dönmesin.
    e.stopPropagation();
    e.preventDefault();
    this.drag = { ...target, pointerId: e.pointerId };
    // Parmak/fare tutamaktan çıksa da sürükleme sürsün.
    try {
      this.container.setPointerCapture(e.pointerId);
    } catch {
      // yapay olaylarda işaretçi yok; yakalamasız da çalışır
    }
    this.view.controls.enabled = false;
    this.container.style.cursor = 'grabbing';
  };

  private onPointerMove = (e: PointerEvent) => {
    if (!this.drag) {
      // Tutamak üstünde imleç
      if (e.pointerType === 'mouse' && e.buttons === 0) {
        this.container.style.cursor = this.handleAt(e.clientX, e.clientY, 'mouse') ? 'grab' : '';
      }
      return;
    }
    if (e.pointerId !== this.drag.pointerId) return;
    if (this.drag.handle === 'point') this.movePoint(this.drag.id, e.clientX, e.clientY);
    else this.turnDirection(this.drag.id, e.clientX, e.clientY);
  };

  private onPointerUp = (e: PointerEvent) => {
    if (this.drag && e.pointerId === this.drag.pointerId) {
      if (this.container.hasPointerCapture(e.pointerId)) {
        this.container.releasePointerCapture(e.pointerId);
      }
      this.drag = null;
      this.view.controls.enabled = true;
      this.container.style.cursor = '';
      return;
    }
    const down = this.down;
    this.down = null;
    if (
      e.type === 'pointerup' &&
      down &&
      Math.hypot(e.clientX - down.x, e.clientY - down.y) < CLICK_SLOP &&
      e.timeStamp - down.t < CLICK_MS
    ) {
      this.clickSurface(e.clientX, e.clientY);
    }
  };

  /** Probu açık yüzeylerden tıklananına taşır. */
  private clickSurface(x: number, y: number) {
    const ids = useObjects
      .getState()
      .objects.filter((o) => o.probe.enabled && o.visible)
      .map((o) => o.id);
    const meshes = ids.map((id) => this.view.getObject(id)).filter((o): o is Object3D => !!o);
    const hit = this.view.raycast(x, y, meshes)[0];
    if (hit) this.setAt(hit.object.name, this.toData(hit.point));
  }

  private movePoint(id: string, x: number, y: number) {
    const mesh = this.view.getObject(id);
    const hit = mesh ? this.view.raycast(x, y, [mesh])[0] : undefined;
    if (hit) {
      this.setAt(id, this.toData(hit.point));
      return;
    }
    // Açık yüzeyde yüzeyden kayınca: noktanın yüksekliğinde yatay düzlem.
    const obj = useObjects.getState().objects.find((o) => o.id === id);
    const at = obj?.probe.at;
    if (!at) return;
    const k = this.view.getScale();
    const p = this.planePoint(x, y, at[2] * k[2]);
    if (p) this.setAt(id, [p.x / k[0], p.y / k[1], at[2]]);
  }

  private turnDirection(id: string, x: number, y: number) {
    const obj = useObjects.getState().objects.find((o) => o.id === id);
    const at =
      obj &&
      probeOf(obj, resolveObjects(useObjects.getState().objects), this.view.getBounds())?.point;
    if (!obj || !at) return;
    const k = this.view.getScale();
    const p = this.planePoint(x, y, at[2] * k[2]);
    if (!p) return;
    const dx = (p.x - at[0] * k[0]) / k[0];
    const dy = (p.y - at[1] * k[1]) / k[1];
    if (dx === 0 && dy === 0) return;
    useObjects.getState().update(id, {
      probe: { ...obj.probe, angle: normalizeAngle(Math.atan2(dy, dx)) },
    });
  }

  /** Işının z = h (dünya) yatay düzlemiyle kesişimi. */
  private planePoint(x: number, y: number, h: number): Vector3 | null {
    const out = new Vector3();
    return this.view.rayAt(x, y).ray.intersectPlane(new Plane(new Vector3(0, 0, 1), -h), out);
  }

  private toData(p: Vector3): Vec3 {
    const k = this.view.getScale();
    return [p.x / k[0], p.y / k[1], p.z / k[2]];
  }

  private setAt(id: string, at: Vec3) {
    const obj = useObjects.getState().objects.find((o) => o.id === id);
    if (obj) useObjects.getState().update(id, { probe: { ...obj.probe, at } });
  }
}
