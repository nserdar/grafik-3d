import { Mesh, type Object3D } from 'three';
import { create } from 'zustand';
import { gaussPatch } from '../core/gaussMap.ts';
import { MESSAGES, useLang } from '../i18n/index.ts';
import { GaussInset, type InsetRect } from '../scene/gaussInset.ts';
import type { SceneView } from '../scene/SceneView.ts';
import { entryOf, resolveObjects } from './analyze.ts';
import { useObjects } from './objects.ts';
import { probeOf } from './probe.ts';

/** Yamanın yarıçapı, kutunun en uzun kenarına oranla (veri koordinatı). */
const PATCH_RADIUS = 0.06;

/** Gauss yamasının sonucu (HUD'da gösterilir). */
export const useGauss = create<{ id: string | null; ratio: number; triangles: number }>(() => ({
  id: null,
  ratio: NaN,
  triangles: 0,
}));

/** Satırın ana yüzey ağı (grupta ilk ağ). */
function surfaceMesh(o: Object3D | undefined): Mesh | null {
  const m = o instanceof Mesh ? o : o?.children.find((c) => c instanceof Mesh);
  return m instanceof Mesh && m.geometry.getIndex() ? m : null;
}

/**
 * Bağlı Gauss haritası: probu açık ve "Gauss haritası" seçili ilk yüzey satırı için köşede
 * birim küre; probun normali ve çevresindeki yamanın görüntüsü. Küreye tıklamak probu o
 * normale sahip noktaya taşır (iki yönlü bağ).
 */
export class GaussSync {
  private readonly inset = new GaussInset();
  private readonly label: HTMLDivElement;
  private readonly container: HTMLElement;
  private readonly unsubscribers: (() => void)[];
  private id: string | null = null;
  /** Gauss haritası istenen satır (ağı henüz gelmemiş olabilir). */
  private wanted: string | null = null;
  private meshVersion: Object3D | null = null;
  private rect: InsetRect | null = null;
  /** Tantriks gösterilen eğri satırı (yüzey Gauss haritası yokken). */
  private curveId: string | null = null;

  constructor(private readonly view: SceneView) {
    this.container = view.renderer.domElement.parentElement!;
    this.label = document.createElement('div');
    this.label.className = 'gauss-label';
    this.label.hidden = true;
    this.container.parentElement?.append(this.label);
    this.container.addEventListener('pointerdown', this.onPointerDown, { capture: true });
    this.unsubscribers = [
      useObjects.subscribe((s, prev) => {
        if (s.objects !== prev.objects) this.update();
      }),
      // Ağ geç gelebilir (worker): istenen satırın ağı gelince kur
      view.onSurfaceChange((id) => {
        if (id === this.wanted) this.update();
      }),
      // Başlık dile göre
      useLang.subscribe(() => this.setTitle()),
    ];
    this.setTitle();
    this.update();
  }

  private setTitle() {
    const t = MESSAGES[useLang.getState().lang];
    this.label.textContent = this.curveId ? t.curveExtras.tantrixTitle : t.gauss.title;
  }

  dispose() {
    this.unsubscribers.forEach((u) => u());
    this.container.removeEventListener('pointerdown', this.onPointerDown, { capture: true });
    this.view.setAfterDraw(null);
    this.label.remove();
    this.inset.dispose();
  }

  private update() {
    const { objects } = useObjects.getState();
    const resolution = resolveObjects(objects);
    const obj = objects.find(
      (o) =>
        o.visible && o.probe.enabled && o.probe.gauss && entryOf(o, resolution).kind !== 'curve',
    );
    // Yüzey yoksa: tantriksi istenen eğri satırı (aynı köşe küresinde T(t))
    if (!obj) {
      const curveRow = objects.find(
        (o) =>
          o.visible &&
          o.probe.enabled &&
          o.probe.extras.includes('tantrix') &&
          entryOf(o, resolution).kind === 'curve',
      );
      const probe = curveRow && probeOf(curveRow, resolution, this.view.getBounds());
      if (curveRow && probe?.kind === 'curve' && probe.extras.tantrix) {
        this.showTantrix(curveRow.id, probe.T, probe.extras.tantrix);
        return;
      }
    }
    if (this.curveId) {
      this.curveId = null;
      this.inset.setCurve(null);
      this.setTitle();
    }
    this.wanted = obj?.id ?? null;
    const mesh = obj ? surfaceMesh(this.view.getObject(obj.id)) : null;
    if (!obj || !mesh) {
      this.id = null;
      this.meshVersion = null;
      this.label.hidden = true;
      this.view.setAfterDraw(null);
      useGauss.setState({ id: null, ratio: NaN, triangles: 0 });
      return;
    }
    const g = mesh.geometry;
    const positions = g.getAttribute('position').array as Float32Array;
    const normals = g.getAttribute('normal').array as Float32Array;
    const indices = g.getIndex()!.array;
    if (obj.id !== this.id || mesh !== this.meshVersion) {
      this.inset.setSurface(positions, normals, indices);
      this.id = obj.id;
      this.meshVersion = mesh;
    }

    // Prob: küredeki işaret ve yama
    const bounds = this.view.getBounds();
    const probe = probeOf(obj, resolution, bounds);
    if (probe && probe.kind !== 'curve') {
      const span = Math.max(
        bounds.x[1] - bounds.x[0],
        bounds.y[1] - bounds.y[0],
        bounds.z[1] - bounds.z[0],
      );
      const patch = gaussPatch(positions, normals, indices, probe.point, span * PATCH_RADIUS);
      const image = new Float32Array(patch.triangles.length * 9);
      patch.triangles.forEach((t, i) => {
        for (let c = 0; c < 3; c++) {
          const k = indices[t + c]!;
          const n = [normals[3 * k]!, normals[3 * k + 1]!, normals[3 * k + 2]!];
          const l = Math.hypot(...n) || 1;
          image.set([n[0]! / l, n[1]! / l, n[2]! / l], 9 * i + 3 * c);
        }
      });
      this.inset.setProbe(probe.normal, image.length ? image : null);
      useGauss.setState({ id: obj.id, ratio: patch.ratio, triangles: patch.triangles.length });
    } else {
      this.inset.setProbe(null, null);
      useGauss.setState({ id: obj.id, ratio: NaN, triangles: 0 });
    }

    this.inset.setTheme(this.view.backgroundColor());
    this.view.setAfterDraw((renderer) => {
      const { width, height } = this.view.visibleSize();
      this.rect = GaussInset.rect(width, height);
      this.placeLabel(this.rect);
      this.inset.render(
        renderer,
        this.view.viewDirection(),
        this.rect,
        this.view.backgroundColor(),
      );
    });
  }

  /** Eğri satırı: köşe küresinde tantriks ve probun T'si. */
  private showTantrix(
    id: string,
    T: readonly number[] | null,
    pieces: { T: readonly number[][]; t: readonly number[] }[],
  ) {
    this.id = null;
    this.meshVersion = null;
    this.wanted = null;
    this.curveId = id;
    useGauss.setState({ id: null, ratio: NaN, triangles: 0 });
    this.inset.clearSurface();
    this.inset.setCurve(pieces);
    this.inset.setProbe(T, null);
    this.inset.setTheme(this.view.backgroundColor());
    this.setTitle();
    this.view.setAfterDraw((renderer) => {
      const { width, height } = this.view.visibleSize();
      this.rect = GaussInset.rect(width, height);
      this.placeLabel(this.rect);
      this.inset.render(
        renderer,
        this.view.viewDirection(),
        this.rect,
        this.view.backgroundColor(),
      );
    });
  }

  private placeLabel(r: InsetRect) {
    this.label.hidden = false;
    const s = this.label.style;
    s.left = `${r.left}px`;
    s.top = `${r.top}px`;
    s.width = `${r.size}px`;
    s.height = `${r.size}px`;
  }

  /** Küreye basış: probu o normale sahip noktaya taşır (sahne döndürülmez). */
  private onPointerDown = (e: PointerEvent) => {
    if ((!this.id && !this.curveId) || !this.rect || e.button !== 0) return;
    const box = this.view.renderer.domElement.getBoundingClientRect();
    const x = e.clientX - box.left - this.rect.left;
    const y = e.clientY - box.top - this.rect.top;
    if (x < 0 || y < 0 || x > this.rect.size || y > this.rect.size) return;
    e.stopPropagation();
    e.preventDefault();
    const n = this.inset.pickNormal(x, y, this.rect.size);
    if (this.curveId) {
      // Tantriks: o teğete en yakın t'ye taşı
      const t = n ? this.inset.nearestT(n) : null;
      const store = useObjects.getState();
      const row = store.objects.find((o) => o.id === this.curveId);
      if (row && t !== null) store.update(row.id, { probe: { ...row.probe, t } });
      return;
    }
    const at = n && this.inset.nearestPoint(n);
    if (!at) return;
    const store = useObjects.getState();
    const obj = store.objects.find((o) => o.id === this.id);
    if (obj) store.update(obj.id, { probe: { ...obj.probe, at } });
  };
}
