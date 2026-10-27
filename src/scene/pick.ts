import type { Mesh, Object3D } from 'three';
import type { SceneView } from './SceneView.ts';

/** Tutamak yakalama yarıçapı (ekran pikseli): fare ve dokunmatik. */
export const PICK_PX_MOUSE = 14;
export const PICK_PX_TOUCH = 24;

/**
 * Ekranda (x, y)'ye en yakın tutamak; yarıçap dışındaysa null. Seçim ekran uzayında
 * yapılır: tutamaklar uzaktan birkaç piksel kalsa da parmakla yakalanabilsin.
 */
export function pickHandle(
  view: SceneView,
  handles: readonly Object3D[],
  x: number,
  y: number,
  pointerType: string,
): Object3D | null {
  const radius = pointerType === 'mouse' ? PICK_PX_MOUSE : PICK_PX_TOUCH;
  const rect = view.renderer.domElement.getBoundingClientRect();
  let best: Object3D | null = null;
  let bestD = radius;
  for (const o of handles) {
    const geometry = (o as Mesh).geometry;
    geometry.computeBoundingSphere();
    const p = geometry.boundingSphere!.center.clone().project(view.camera);
    if (p.z > 1) continue; // kameranın arkasında
    const d = Math.hypot(
      rect.left + ((p.x + 1) / 2) * rect.width - x,
      rect.top + ((1 - p.y) / 2) * rect.height - y,
    );
    if (d <= bestD) [best, bestD] = [o, d];
  }
  return best;
}
