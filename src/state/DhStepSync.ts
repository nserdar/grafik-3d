import { cancelFrame, requestFrame } from '../scene/frames.ts';
import { Group, type Object3D } from 'three';
import { chain, partialChain } from '../core/dh.ts';
import type { Mat4 } from '../core/frames.ts';
import { linkPart, mergePainted, originOf, paint, triadParts } from '../geometry/frameMesh.ts';
import { pointMesh } from '../geometry/markers.ts';
import type { MeshData } from '../geometry/mesh.ts';
import { tubeMesh } from '../geometry/tube.ts';
import { paintedMesh } from '../scene/overlayMesh.ts';
import type { SceneView } from '../scene/SceneView.ts';
import { OverlaySync, type OverlayMetrics } from './OverlaySync.ts';
import { isManualClock, registerAnimator } from './clock.ts';
import { resolveObjects } from './analyze.ts';
import { highlightedFrame, robotValues, useDhStep } from './dhStep.ts';
import { useObjects } from './objects.ts';

/** Hayalet (hedef) çerçevelerin opaklığı. */
const GHOST_OPACITY = 0.22;
const HIGHLIGHT_COLOR = [0.95, 0.75, 0.05] as const;

/**
 * Adım adım DH animasyonu: etkin robot satırının normal çizimi gizlenir; yerine tüm çerçeveler
 * soluk hayalet (hedef), tamamlananlar ve hareketteki çerçeve tam renkli, eklem eksenleri (her
 * çerçevenin z'si) ince çizgi olarak çizilir. Hareketteki çerçeve sırayla θ → d → a → α
 * (MDH'de α → a → θ → d) ilkellerini uygular. Sahnede bir çerçevenin üstüne gelmek tabloda onu
 * üreten satırı, tabloda bir satırın üstüne gelmek sahnede çerçevesini vurgular.
 */
export class DhStepSync extends OverlaySync {
  private ghosts: Object3D[] = [];
  private hidden: string | null = null;
  private playFrame = 0;
  private last = 0;
  private readonly container: HTMLElement;

  constructor(view: SceneView) {
    super(view);
    this.container = view.renderer.domElement.parentElement!;
    this.container.addEventListener('pointermove', this.onPointerMove);
    this.watch(registerAnimator(this.advance));
    this.watch(
      useDhStep.subscribe((s, prev) => {
        if (s.playing && !prev.playing) this.play();
        if (
          s.id !== prev.id ||
          s.t !== prev.t ||
          s.tableRow !== prev.tableRow ||
          s.sceneFrame !== prev.sceneFrame
        )
          this.schedule();
      }),
    );
    // Satırın ağı yenilenince (parametre değişti) yeniden gizle
    this.watch(
      view.onSurfaceChange((id) => {
        if (id === this.hidden) this.hide(id);
      }),
    );
  }

  dispose() {
    super.dispose();
    cancelFrame(this.playFrame);
    this.container.removeEventListener('pointermove', this.onPointerMove);
    this.unhide();
  }

  /** Oynuyorsa `seconds` kadar ilerletir (gerçek zaman ya da video kaydının sabit adımı). */
  private readonly advance = (seconds: number) => {
    const s = useDhStep.getState();
    if (!s.playing || !s.id) return;
    const total = this.totalSteps();
    const t = Math.min(total, s.t + seconds * s.speed);
    useDhStep.setState(t >= total ? { t, playing: false } : { t });
  };

  private play() {
    this.last = performance.now();
    const tick = (now: number) => {
      // Elle saatte (video kaydı) kayıt ilerletir; döngü yalnızca bekler
      if (!isManualClock()) this.advance((now - this.last) / 1000);
      this.last = now;
      if (useDhStep.getState().playing) this.playFrame = requestFrame(tick);
    };
    // Sondaysa baştan
    const s = useDhStep.getState();
    if (s.t >= this.totalSteps()) useDhStep.setState({ t: 0 });
    this.playFrame = requestFrame(tick);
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

  /** Gizlenen robotu satırın görünürlüğüne döndürür. */
  private unhide() {
    this.ghosts = [];
    if (this.hidden) {
      const o = this.view.getObject(this.hidden);
      const obj = useObjects.getState().objects.find((x) => x.id === this.hidden);
      if (o) o.visible = obj?.visible ?? true;
      this.view.requestRender();
    }
    this.hidden = null;
  }

  protected build({ k, span, side }: OverlayMetrics): Group | null {
    const s = useDhStep.getState();
    const { objects } = useObjects.getState();
    const obj = objects.find((o) => o.id === s.id);
    const rows = obj ? robotValues(obj.id, resolveObjects(objects)) : null;
    this.unhide();
    if (!obj || !rows || !obj.visible) return null;

    const axis = 0.1 * side;
    const all = chain(rows);
    const { done, moving } = partialChain(rows, s.t);

    const group = new Group();
    group.name = `dh-step-${obj.id}`;
    // Hayaletler (hedef çerçeveler): her biri ayrı ağ, sahnede seçilebilsin
    all.forEach((m, i) => {
      const ghost = paintedMesh(mergePainted(triadParts(m, axis, span, k, 0.7)), GHOST_OPACITY);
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
    group.add(paintedMesh(paint(tubeMesh(axes, span * 0.0015, 5), [0.5, 0.5, 0.5]), 0.6));
    // Tamamlanan çerçeveler, bağlar ve hareketteki çerçeve
    const solid: MeshData[] = [];
    done.forEach((m, i) => {
      solid.push(...triadParts(m, axis, span, k, 0.7));
      if (i > 0) solid.push(linkPart(done[i - 1]!, m, span, k));
    });
    solid.push(linkPart(done[done.length - 1]!, moving, span, k));
    solid.push(...triadParts(moving, axis * 1.15, span, k, 1.1));
    group.add(paintedMesh(mergePainted(solid)));
    // Vurgu
    const h = highlightedFrame(s);
    if (h !== null && all[h]) {
      group.add(
        paintedMesh(paint(pointMesh(originOf(all[h], k), span * 0.028), HIGHLIGHT_COLOR), 0.85),
      );
    }

    this.hidden = obj.id;
    this.hide(obj.id);
    return group;
  }

  private readonly onPointerMove = (e: PointerEvent) => {
    if (!useDhStep.getState().id || this.ghosts.length === 0) return;
    const hit = this.view.raycast(e.clientX, e.clientY, this.ghosts)[0];
    const frame = hit ? (hit.object.userData.frame as number) : null;
    useDhStep.getState().setSceneFrame(frame !== null && frame > 0 ? frame : null);
  };
}
