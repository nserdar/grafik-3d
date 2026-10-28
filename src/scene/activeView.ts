import type { SceneView } from './SceneView.ts';

/**
 * Uygulamadaki tek sahne: satır bileşenleri (sesli iz gibi) sahneye prop zinciri olmadan
 * erişsin diye App kurar.
 */
let active: SceneView | null = null;

export function setActiveView(view: SceneView | null) {
  active = view;
}

export function getActiveView(): SceneView | null {
  return active;
}
