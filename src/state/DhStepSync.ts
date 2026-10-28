import {
  BufferAttribute,
  BufferGeometry,
  Group,
  Mesh,
  MeshStandardMaterial,
  type Object3D,
} from 'three';
import { chain, partialChain } from '../core/dh.ts';
import type { Mat4 } from '../core/frames.ts';
import { linkPart, mergePainted, originOf, paint, triadParts } from '../geometry/frameMesh.ts';
import { pointMesh } from '../geometry/markers.ts';
import type { MeshData } from '../geometry/mesh.ts';
import { tubeMesh } from '../geometry/tube.ts';
import type { SceneView } from '../scene/SceneView.ts';
import { resolveObjects } from './analyze.ts';
import { highlightedFrame, robotValues, useDhStep } from './dhStep.ts';
import { useObjects } from './objects.ts';
import { useSettings } from './settings.ts';

/** Hayalet (hedef) çerçevelerin opaklığı. */
const GHOST_OPACITY = 0.22;
const HIGHLIGHT_COLOR = [0.95, 0.75, 0.05] as const;

function mesh(data: MeshData, opacity = 1): Mesh {
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(data.positions, 3));
  g.setAttribute('normal', new BufferAttribute(data.normals, 3));
  g.setAttribute('color', new BufferAttribute(data.colors!, 3));
  g.setIndex(new BufferAttribute(data.indices, 1));
  const material = new MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.5,
    transparent: opacity < 1,
    opacity,
    depthWrite: opacity === 1,
  });
  return new Mesh(g, material);
}

/**
 * Adım adım DH animasyonu: etkin robot satırının normal çizimi gizlenir; yerine tüm çerçeveler
 * soluk hayalet (hedef), tamamlananlar ve hareketteki çerçeve tam renkli, eklem eksenleri (her
 * çerçevenin z'si) ince çizgi olarak çizilir. Hareketteki çerçeve sırayla θ → d → a → α
 * (MDH'de α → a → θ → d) ilkellerini uygular. Sahnede bir çerçevenin üstüne gelmek tabloda onu
 * üreten satırı, tabloda bir satırın üstüne gelmek sahnede çerçevesini vurgular.
 */
export class DhStepSync {
  private group: Group | null = null;
  private ghosts: Object3D[] = [];
  private hidden: string | null = null;
  private frame = 0;
  private playFrame = 0;
  private last = 0;
  private readonly unsubscribers: (() => void)[];
  private readonly container: HTMLElement;

  constructor(private readonly view: SceneView) {
    const schedule = () => {
      cancelAnimationFrame(this.frame);
      this.frame = requestAnimationFrame(() => this.rebuild());
    };
    this.container = view.renderer.domElement.parentElement!;
    this.container.addEventListener('pointermove', this.onPointerMove);
    this.unsubscribers = [
      useObjects.subscribe((s, prev) => {
        if (s.objects !== prev.objects) schedule();
      }),
      useSettings.subscribe((s, prev) => {
        if (s.bounds !== prev.bounds || s.equalScale !== prev.equalScale) schedule();
      }),
      useDhStep.subscribe((s, prev) => {
        if (s.playing && !prev.playing) this.play();
        if (
          s.id !== prev.id ||
          s.t !== prev.t ||
          s.tableRow !== prev.tableRow ||
          s.sceneFrame !== prev.sceneFrame
        )
          schedule();
      }),
      // Satırın ağı yenilenince (parametre değişti) yeniden gizle
      view.onSurfaceChange((id) => {
        if (id === this.hidden) this.hide(id);
      }),
    ];
    schedule();
  }

  dispose() {
    cancelAnimationFrame(this.frame);
    cancelAnimationFrame(this.playFrame);
    this.container.removeEventListener('pointermove', this.onPointerMove);
    this.unsubscribers.forEach((u) => u());
    this.clear();
  }

  private play() {
    this.last = performance.now();
    const tick = (now: number) => {
      const s = useDhStep.getState();
      if (!s.playing || !s.id) return;
      const total = this.totalSteps();
      const t = Math.min(total, s.t + ((now - this.last) / 1000) * s.speed);
      this.last = now;
      useDhStep.setState(t >= total ? { t, playing: false } : { t });
      if (t < total) this.playFrame = requestAnimationFrame(tick);
    };
    // Sondaysa baştan
    const s = useDhStep.getState();
    if (s.t >= this.totalSteps()) useDhStep.setState({ t: 0 });
    this.playFrame = requestAnimationFrame(tick);
  }

  private totalSteps(): number {
    const { id } = useDhStep.getState();
    const obj = useObjects.getState().objects.find((o) => o.id === id);
    return obj ? 4 * obj.dh.rows.length : 0;
  }

  private hide(id: string) {
    const o = this.view.getObject(id);
    if (o) o.visible = false;
  }

  private clear() {
    if (this.group) this.view.removeOverlay(this.group);
    this.group = null;
    this.ghosts = [];
    if (this.hidden) {
      const o = this.view.getObject(this.hidden);
      const obj = useObjects.getState().objects.find((x) => x.id === this.hidden);
      if (o) o.visible = obj?.visible ?? true;
      this.view.requestRender();
    }
    this.hidden = null;
  }

  private rebuild() {
    const s = useDhStep.getState();
    const { objects } = useObjects.getState();
    const obj = objects.find((o) => o.id === s.id);
    const rows = obj ? robotValues(obj.id, resolveObjects(objects)) : null;
    this.clear();
    if (!obj || !rows || !obj.visible) return;

    const k = this.view.getScale();
    const world = this.view.worldBounds();
    const span = Math.max(
      world.x[1] - world.x[0],
      world.y[1] - world.y[0],
      world.z[1] - world.z[0],
    );
    const bounds = this.view.getBounds();
    const side = Math.max(...(['x', 'y', 'z'] as const).map((a) => bounds[a][1] - bounds[a][0]));
    const axis = 0.1 * side;
    const all = chain(rows);
    const { done, moving } = partialChain(rows, s.t);

    const group = new Group();
    group.name = `dh-step-${obj.id}`;
    // Hayaletler (hedef çerçeveler): her biri ayrı ağ, sahnede seçilebilsin
    all.forEach((m, i) => {
      const ghost = mesh(mergePainted(triadParts(m, axis, span, k, 0.7)), GHOST_OPACITY);
      ghost.userData.frame = i;
      group.add(ghost);
      this.ghosts.push(ghost);
    });
    // Eklem eksenleri: çerçevelerin z'si boyunca ince çizgi
    const axes = all.map((m: Mat4) => {
      const p = originOf(m, k);
      const z = [m[2]!, m[6]!, m[10]!];
      const end = (sgn: number) =>
        p.map((c, j) => c + sgn * 2.5 * axis * z[j]! * k[j]!) as [number, number, number];
      return [end(-1), end(1)];
    });
    group.add(mesh(paint(tubeMesh(axes, span * 0.0015, 5), [0.5, 0.5, 0.5]), 0.6));
    // Tamamlanan çerçeveler, bağlar ve hareketteki çerçeve
    const solid: MeshData[] = [];
    done.forEach((m, i) => {
      solid.push(...triadParts(m, axis, span, k, 0.7));
      if (i > 0) solid.push(linkPart(done[i - 1]!, m, span, k));
    });
    solid.push(linkPart(done[done.length - 1]!, moving, span, k));
    solid.push(...triadParts(moving, axis * 1.15, span, k, 1.1));
    group.add(mesh(mergePainted(solid)));
    // Vurgu
    const h = highlightedFrame(s);
    if (h !== null && all[h]) {
      group.add(mesh(paint(pointMesh(originOf(all[h], k), span * 0.028), HIGHLIGHT_COLOR), 0.85));
    }

    this.group = group;
    this.view.addOverlay(group);
    this.hidden = obj.id;
    this.hide(obj.id);
  }

  private readonly onPointerMove = (e: PointerEvent) => {
    if (!useDhStep.getState().id || this.ghosts.length === 0) return;
    const hit = this.view.raycast(e.clientX, e.clientY, this.ghosts)[0];
    const frame = hit ? (hit.object.userData.frame as number) : null;
    useDhStep.getState().setSceneFrame(frame !== null && frame > 0 ? frame : null);
  };
}
