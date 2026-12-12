import { Group } from 'three';
import { displayName } from '../core/displayName.ts';
import { createLabel } from '../scene/labels.ts';
import type { SceneView } from '../scene/SceneView.ts';
import { entryOf, markerEnds, resolveObjects } from './analyze.ts';
import { useDisplay } from './display.ts';
import { useObjects } from './objects.ts';
import { OverlaySync, type OverlayMetrics } from './OverlaySync.ts';

/** Etiket yazı yüksekliği (CSS pikseli). */
const PIXEL_HEIGHT = 14;

/**
 * Adlı noktaların, çerçevelerin (başlangıçlarında) ve robotların (uçlarında) ad etiketi. Yazı
 * kameraya dönük, uzaklıktan bağımsız boyutta ve tema renginde; işaretin sağ üstünde durur,
 * yüzeylerin arkasında kalsa da okunur. Uç tahmini alıştırmasında robotun adı yazılmaz (ucu
 * ele verir).
 */
export class LabelSync extends OverlaySync {
  constructor(view: SceneView) {
    super(view);
    this.watch(
      useDisplay.subscribe((s, prev) => {
        if (s.labels !== prev.labels) this.schedule();
      }),
    );
    this.watch(view.onThemeChange(this.schedule));
  }

  protected build({ k, bounds }: OverlayMetrics): Group | null {
    if (!useDisplay.getState().labels) return null;
    const { objects } = useObjects.getState();
    const resolution = resolveObjects(objects);
    const color = this.view.labelColor();
    const group = new Group();
    group.name = 'name-labels';
    const inside = (p: readonly number[]) =>
      (['x', 'y', 'z'] as const).every((a, i) => bounds[a][0] <= p[i]! && p[i]! <= bounds[a][1]);
    for (const obj of objects) {
      if (!obj.visible || resolution.issues[obj.id]) continue;
      const entry = entryOf(obj, resolution);
      let at: readonly number[] | null = null;
      let name: string | undefined;
      if (entry.kind === 'point' && entry.name) {
        at = markerEnds(entry, resolution.values, resolution.points)?.[0] ?? null;
        name = entry.name;
      } else if (entry.kind === 'frame' && entry.name) {
        const m = resolution.frameValues[obj.id];
        at = m ? [m[3]!, m[7]!, m[11]!] : null;
        name = entry.name;
      } else if (entry.kind === 'robot' && entry.name && obj.dh.exercise?.kind !== 'tip') {
        const c = resolution.chains[obj.id];
        const m = c?.[c.length - 1];
        at = m ? [m[3]!, m[7]!, m[11]!] : null;
        name = entry.name;
      }
      if (!at || !name || !inside(at)) continue;
      const label = createLabel(displayName(name), {
        color,
        pixelHeight: PIXEL_HEIGHT,
        bold: true,
        // Sol alt köşesi noktada, biraz sağa ve yukarı: işareti örtmesin
        center: [-0.15, -0.25],
        depthTest: false,
      });
      label.position.set(at[0]! * k[0], at[1]! * k[1], at[2]! * k[2]);
      group.add(label);
    }
    return group;
  }

  protected rebuild() {
    super.rebuild();
    this.view.updateLabels();
  }
}
