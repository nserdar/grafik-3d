import { cancelFrame, requestFrame } from '../scene/frames.ts';
import {
  BufferAttribute,
  BufferGeometry,
  DoubleSide,
  Group,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  Plane,
  Sphere,
  Vector3,
  type Object3D,
} from 'three';
import { scaleBounds, type Scale } from '../core/bounds.ts';
import { planeBasis, ringSamples } from '../core/curl.ts';
import type { FieldEval } from '../core/flux.ts';
import type { Vec3 } from '../core/probe.ts';
import type { Point3 } from '../geometry/curve.ts';
import type { CurlSettings } from '../geometry/field.ts';
import { arrowMesh, pointMesh } from '../geometry/markers.ts';
import type { MeshData } from '../geometry/mesh.ts';
import { tubeMesh } from '../geometry/tube.ts';
import { pickHandle } from '../scene/pick.ts';
import type { SceneView } from '../scene/SceneView.ts';
import { entryOf, resolveObjects } from './analyze.ts';
import { curlOf, type CurlView } from './curl.ts';
import { fieldFunction } from './flux.ts';
import { diverging } from '../geometry/sliceMap.ts';
import { useObjects } from './objects.ts';
import { useSettings } from './settings.ts';

export const CURL_COLORS = { paddle: '#e69f00', axle: '#cc79a7', center: '#f0e442' };
/** Ekranda en hızlı dönüş (rad/sn): çok büyük ω'da çark bulanıklaşmasın. */
const MAX_SPIN = 2 * Math.PI;
const PADDLES = 4;
const RING_SAMPLES = 96;
const HANDLE_RADIUS = 0.013;

function meshOf(data: MeshData, material: MeshStandardMaterial): Mesh {
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(data.positions, 3));
  g.setAttribute('normal', new BufferAttribute(data.normals, 3));
  if (data.colors) g.setAttribute('color', new BufferAttribute(data.colors, 3));
  g.setIndex(new BufferAttribute(data.indices, 1));
  return new Mesh(g, material);
}

const world = (p: readonly number[], k: Scale): Point3 => [
  p[0]! * k[0],
  p[1]! * k[1],
  p[2]! * k[2],
];

/** Yerel çerçevede (eksen = z) kanatlar: eksenden çevreye uzanan dikdörtgenler. */
function paddleData(r: number): MeshData {
  const pos: number[] = [];
  const nrm: number[] = [];
  const idx: number[] = [];
  const h = 0.35 * r;
  for (let i = 0; i < PADDLES; i++) {
    const a = (2 * Math.PI * i) / PADDLES;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const base = pos.length / 3;
    // Kanat (cos a, sin a) yönünde, kalınlıksız; normal ona dik yatay.
    for (const [rad, z] of [
      [0.08, -h],
      [0.85, -h],
      [0.85, h],
      [0.08, h],
    ] as const) {
      pos.push(c * rad * r, s * rad * r, z);
      nrm.push(-s, c, 0);
    }
    idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }
  return {
    positions: Float32Array.from(pos),
    normals: Float32Array.from(nrm),
    indices: Uint32Array.from(idx),
  };
}

interface Overlay {
  group: Group;
  wheel: Group;
  /** Çarkın yerel → dünya dönüşümü (dönüş açısı hariç). */
  frame: Matrix4;
  theta: number;
  omega: number;
  spin: boolean;
}

/**
 * Curl probunu (çark ve halka) sahneye çizer, çarkı ω ile döndürür, merkezi ve eksen
 * ucunu sürükletir. Çark veri koordinatında kurulur ve eksen ölçeğiyle dünyaya taşınır.
 */
export class CurlSync {
  private readonly overlays = new Map<string, Overlay>();
  private drag: {
    id: string;
    pointerId: number;
    kind: 'center' | 'tip';
    plane: Plane;
    sphere: Sphere;
  } | null = null;
  private readonly unsubscribers: (() => void)[];
  private readonly container: HTMLElement;
  private frame = 0;
  private last = 0;
  private readonly reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

  constructor(private readonly view: SceneView) {
    this.container = view.renderer.domElement.parentElement!;
    this.container.addEventListener('pointerdown', this.onPointerDown, { capture: true });
    this.container.addEventListener('pointermove', this.onPointerMove);
    this.container.addEventListener('pointerup', this.onPointerUp);
    this.container.addEventListener('pointercancel', this.onPointerUp);
    this.unsubscribers = [
      useObjects.subscribe((s, prev) => {
        if (s.objects !== prev.objects) this.sync();
      }),
      useSettings.subscribe((s, prev) => {
        if (s.bounds !== prev.bounds || s.equalScale !== prev.equalScale) this.sync();
      }),
    ];
    this.sync();
  }

  dispose() {
    cancelFrame(this.frame);
    this.unsubscribers.forEach((u) => u());
    this.container.removeEventListener('pointerdown', this.onPointerDown, { capture: true });
    this.container.removeEventListener('pointermove', this.onPointerMove);
    this.container.removeEventListener('pointerup', this.onPointerUp);
    this.container.removeEventListener('pointercancel', this.onPointerUp);
    for (const o of this.overlays.values()) this.view.removeOverlay(o.group);
    this.overlays.clear();
  }

  sync() {
    const { objects } = useObjects.getState();
    const resolution = resolveObjects(objects);
    const bounds = this.view.getBounds();
    const scale = this.view.getScale();
    const w = scaleBounds(bounds, scale);
    const span = Math.max(w.x[1] - w.x[0], w.y[1] - w.y[0], w.z[1] - w.z[0]);
    const seen = new Set<string>();
    for (const obj of objects) {
      if (!obj.visible) continue;
      const probe = curlOf(obj, resolution, bounds);
      const field =
        probe &&
        fieldFunction(entryOf(obj, resolution), resolution.values, resolution.wires[obj.id]);
      if (!probe || !field) continue;
      seen.add(obj.id);
      const old = this.overlays.get(obj.id);
      if (old) this.view.removeOverlay(old.group);
      const overlay = buildWheel(field.f, probe, scale, span);
      overlay.theta = old?.theta ?? 0;
      overlay.spin = obj.field.curl.spin;
      overlay.group.name = obj.id;
      this.applyTheta(overlay);
      this.overlays.set(obj.id, overlay);
      this.view.addOverlay(overlay.group);
    }
    for (const [id, o] of this.overlays) {
      if (seen.has(id)) continue;
      this.view.removeOverlay(o.group);
      this.overlays.delete(id);
    }
    this.ensureAnimation();
  }

  private applyTheta(o: Overlay) {
    o.wheel.matrix.copy(o.frame).multiply(new Matrix4().makeRotationZ(o.theta));
    o.wheel.matrixWorldNeedsUpdate = true;
  }

  /** Dönen çark varsa kare döngüsü; yoksa durur (pil dostu). */
  private ensureAnimation() {
    const spinning = [...this.overlays.values()].some((o) => o.spin && o.omega !== 0);
    if (!spinning || this.reducedMotion.matches) {
      cancelFrame(this.frame);
      this.frame = 0;
      this.last = 0;
      return;
    }
    if (!this.frame) this.frame = requestFrame(this.tick);
  }

  private tick = (now: number) => {
    const dt = this.last ? Math.min(0.1, (now - this.last) / 1000) : 0;
    this.last = now;
    for (const o of this.overlays.values()) {
      if (!o.spin) continue;
      o.theta += Math.max(-MAX_SPIN, Math.min(MAX_SPIN, o.omega)) * dt;
      this.applyTheta(o);
    }
    this.view.requestRender();
    this.frame = requestFrame(this.tick);
  };

  private onPointerDown = (e: PointerEvent) => {
    if (e.button !== 0) return;
    const handles: Object3D[] = [];
    for (const o of this.overlays.values()) {
      o.group.traverse((m) => {
        if (m.userData.curlHandle) handles.push(m);
      });
    }
    const hit = pickHandle(this.view, handles, e.clientX, e.clientY, e.pointerType);
    if (!hit) return;
    e.stopPropagation();
    e.preventDefault();
    const id = hit.parent!.name;
    const centerWorld = hit.parent!.userData.centerWorld as Vector3;
    const tipWorld = hit.parent!.userData.tipWorld as Vector3;
    const normal = new Vector3();
    this.view.camera.getWorldDirection(normal);
    this.drag = {
      id,
      pointerId: e.pointerId,
      kind: hit.userData.curlHandle as 'center' | 'tip',
      plane: new Plane().setFromNormalAndCoplanarPoint(normal, centerWorld),
      sphere: new Sphere(centerWorld, tipWorld.distanceTo(centerWorld)),
    };
    try {
      this.container.setPointerCapture(e.pointerId);
    } catch {
      // yapay olaylarda işaretçi yok
    }
    this.view.controls.enabled = false;
  };

  private onPointerMove = (e: PointerEvent) => {
    const d = this.drag;
    if (!d || e.pointerId !== d.pointerId) return;
    const obj = useObjects.getState().objects.find((o) => o.id === d.id);
    if (!obj) return;
    const ray = this.view.rayAt(e.clientX, e.clientY).ray;
    const k = this.view.getScale();
    const round = (v: number) => Math.round(v * 1e4) / 1e4;
    const curl = obj.field.curl;
    if (d.kind === 'center') {
      const hit = ray.intersectPlane(d.plane, new Vector3());
      if (!hit) return;
      const b = this.view.getBounds();
      const clamp = (v: number, r: readonly [number, number]) => Math.min(r[1], Math.max(r[0], v));
      const center: Vec3 = [
        round(clamp(hit.x / k[0], b.x)),
        round(clamp(hit.y / k[1], b.y)),
        round(clamp(hit.z / k[2], b.z)),
      ];
      this.update(obj.id, { ...curl, center });
    } else {
      // Eksen ucu: merkez çevresindeki kürede; ışın küreyi kaçırırsa en yakın nokta.
      const hit =
        ray.intersectSphere(d.sphere, new Vector3()) ??
        ray.closestPointToPoint(d.sphere.center, new Vector3());
      const dir = hit.sub(d.sphere.center);
      const axis: Vec3 = [dir.x / k[0], dir.y / k[1], dir.z / k[2]];
      const len = Math.hypot(...axis);
      if (len === 0) return;
      this.update(obj.id, { ...curl, axis: axis.map((v) => round(v / len)) as Vec3 });
    }
  };

  private onPointerUp = (e: PointerEvent) => {
    if (!this.drag || e.pointerId !== this.drag.pointerId) return;
    if (this.container.hasPointerCapture(e.pointerId)) {
      this.container.releasePointerCapture(e.pointerId);
    }
    this.drag = null;
    this.view.controls.enabled = true;
  };

  private update(id: string, curl: CurlSettings) {
    const obj = useObjects.getState().objects.find((o) => o.id === id);
    if (obj) useObjects.getState().update(id, { field: { ...obj.field, curl } });
  }
}

/** Halka (F·t'ye göre renkli), dönen kanatlar, eksen oku ve tutamaklar. */
function buildWheel(f: FieldEval, probe: CurlView, scale: Scale, span: number): Overlay {
  const group = new Group();
  const { center: c, axis: n, radius: r } = probe;

  // Halka: dünya koordinatında tüp, düğüm renkleri teğet bileşen F·t.
  const ring = ringSamples(c, n, r, RING_SAMPLES);
  const out = new Float64Array(3);
  const values = ring.map(({ point, tangent }) => {
    f(...point, out);
    return out[0]! * tangent[0] + out[1]! * tangent[1] + out[2]! * tangent[2];
  });
  const max = Math.max(...values.map(Math.abs), 1e-12);
  const pts = ring.map(({ point }) => world(point, scale));
  const tube = tubeMesh([[...pts, pts[0]!]], span * 0.004, 8, [[...values, values[0]!]]);
  const colors = new Float32Array((tube.scalars?.length ?? 0) * 3);
  tube.scalars?.forEach((v, i) => colors.set(diverging(v / max), 3 * i));
  group.add(
    meshOf(
      { ...tube, colors },
      new MeshStandardMaterial({ vertexColors: true, roughness: 0.5, depthTest: false }),
    ),
  );

  // Çark: yerel çerçeve (e1, e2, n) → veri → dünya (ölçek).
  const [e1, e2] = planeBasis(n);
  const frame = new Matrix4()
    .makeScale(...scale)
    .multiply(new Matrix4().makeTranslation(c[0], c[1], c[2]))
    .multiply(new Matrix4().makeBasis(new Vector3(...e1), new Vector3(...e2), new Vector3(...n)));
  const wheel = new Group();
  wheel.matrixAutoUpdate = false;
  wheel.add(
    meshOf(
      paddleData(r),
      new MeshStandardMaterial({
        color: CURL_COLORS.paddle,
        roughness: 0.5,
        side: DoubleSide,
        transparent: true,
        opacity: 0.9,
      }),
    ),
  );
  group.add(wheel);

  // Eksen oku ve uç tutamağı (veri → dünya)
  const tail = world(
    [0, 1, 2].map((i) => c[i]! - n[i]! * r * 0.6),
    scale,
  );
  const tip = world(
    [0, 1, 2].map((i) => c[i]! + n[i]! * r * 1.2),
    scale,
  );
  const axle = meshOf(
    arrowMesh(tail, tip, {
      shaft: span * 0.004,
      headLength: span * 0.03,
      headRadius: span * 0.011,
    }),
    new MeshStandardMaterial({ color: CURL_COLORS.axle, roughness: 0.5, depthTest: false }),
  );
  axle.renderOrder = 10;
  group.add(axle);
  const handle = (p: Point3, color: string, kind: 'center' | 'tip') => {
    const m = meshOf(
      pointMesh(p, span * HANDLE_RADIUS),
      new MeshStandardMaterial({ color, roughness: 0.5, depthTest: false }),
    );
    m.renderOrder = 11;
    m.userData.curlHandle = kind;
    group.add(m);
  };
  const cw = world(c, scale);
  handle(cw, CURL_COLORS.center, 'center');
  handle(tip, CURL_COLORS.axle, 'tip');
  group.userData.centerWorld = new Vector3(...cw);
  group.userData.tipWorld = new Vector3(...tip);

  return { group, wheel, frame, theta: 0, omega: probe.omega, spin: true };
}
