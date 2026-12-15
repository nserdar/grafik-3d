import { cancelFrame, requestFrame } from '../scene/frames.ts';
import type { Group } from 'three';
import type { Bounds, Scale } from '../core/bounds.ts';
import type { SceneView } from '../scene/SceneView.ts';
import { useObjects } from './objects.ts';
import { useSettings } from './settings.ts';

/** Katman çiziminde ortak ölçüler. */
export interface OverlayMetrics {
  /** Eksen ölçeği (veri → dünya) */
  k: Scale;
  /** Görüntü kutusu (veri) */
  bounds: Bounds;
  /** Kutunun en uzun kenarı, dünya koordinatında: kalınlıklar buna oranlanır. */
  span: number;
  /** Kutunun en uzun kenarı, veri koordinatında: ok boyları buna oranlanır. */
  side: number;
}

export function overlayMetrics(view: SceneView): OverlayMetrics {
  const bounds = view.getBounds();
  const world = view.worldBounds();
  const longest = (b: Bounds) => Math.max(b.x[1] - b.x[0], b.y[1] - b.y[0], b.z[1] - b.z[0]);
  return { k: view.getScale(), bounds, span: longest(world), side: longest(bounds) };
}

/**
 * Sahne katmanlarının ortak iskeleti: satırlar, görüntü kutusu ya da ölçek değişince (ve alt
 * sınıfın `watch` ile eklediği depolar değişince) karede bir kez `build` çağrılır; dönen grup
 * eskisinin yerine sahneye konur (boşsa hiçbir şey konmaz). Kutu ve ölçek aynı olaydaki diğer
 * abonelerden sonra uygulanmış olsun diye kurulum bir sonraki kareye ertelenir.
 */
export abstract class OverlaySync {
  private group: Group | null = null;
  private frame = 0;
  private readonly subscriptions: (() => void)[] = [];

  constructor(protected readonly view: SceneView) {
    this.watch(
      useObjects.subscribe((s, prev) => {
        if (s.objects !== prev.objects) this.schedule();
      }),
    );
    this.watch(
      useSettings.subscribe((s, prev) => {
        if (s.bounds !== prev.bounds || s.equalScale !== prev.equalScale) this.schedule();
      }),
    );
    this.schedule();
  }

  /** Bir sonraki karede yeniden kurar (aynı karede birden çok istek birleşir). */
  protected readonly schedule = () => {
    cancelFrame(this.frame);
    this.frame = requestFrame(() => this.rebuild());
  };

  /** Ek abonelik; `dispose` hepsini kapatır. */
  protected watch(unsubscribe: () => void) {
    this.subscriptions.push(unsubscribe);
  }

  /** Katmanın yeni içeriği; çizilecek bir şey yoksa null. */
  protected abstract build(metrics: OverlayMetrics): Group | null;

  /** Hemen yeniden kurar. */
  protected rebuild() {
    this.removeGroup();
    const group = this.build(overlayMetrics(this.view));
    if (group && group.children.length > 0) {
      this.group = group;
      this.view.addOverlay(group);
    }
  }

  private removeGroup() {
    if (this.group) this.view.removeOverlay(this.group);
    this.group = null;
  }

  dispose() {
    cancelFrame(this.frame);
    this.subscriptions.forEach((u) => u());
    this.removeGroup();
  }
}
