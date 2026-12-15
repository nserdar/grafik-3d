import type { SceneView } from '../scene/SceneView.ts';
import { toPortable, useObjects } from './objects.ts';
import { usePresentation } from './presentation.ts';
import { useDisplay } from './display.ts';
import { useSettings } from './settings.ts';
import { hashForScene, sceneFromHash, type SharedScene } from './share.ts';
import { useTask } from './task.ts';

/** Bağlantıdan gelen ama sahne henüz kurulmadığı için bekleyen kamera. */
let pendingCamera: SharedScene['camera'];

/** Paylaşılan sahneyi listeye ve ayarlara yükler; kamerayı sahne hazır olunca uygulanmak üzere saklar. */
export function applySharedScene(scene: SharedScene) {
  useObjects.getState().replaceAll(scene.objects);
  useSettings.getState().load(scene.bounds, scene.equalScale);
  usePresentation.getState().setSteps(scene.steps ?? []);
  pendingCamera = scene.camera;
  if (scene.advanced) useDisplay.getState().set({ advanced: true });
  // Görev metni sahneye aittir: görevsiz bağlantı eski görevi kaldırır
  const task = useTask.getState();
  task.setText(scene.task ?? '');
  task.setEditing(false);
  task.setCollapsed(false);
}

/** Örneğin satırlarını mevcut sahneye ekler; kutu, kamera ve sunum adımları değişmez. */
export function addSharedScene(scene: SharedScene) {
  useObjects.getState().append(scene.objects);
}

/** Açılışta adres çubuğundaki sahneyi yükler; geçerli bir sahne yoksa false. */
export function loadSceneFromUrl(): boolean {
  const scene = sceneFromHash(location.hash);
  if (scene) applySharedScene(scene);
  return scene !== null;
}

/** Bekleyen kamerayı bir kez verir. */
export function takePendingCamera(): SharedScene['camera'] {
  const camera = pendingCamera;
  pendingCamera = undefined;
  return camera;
}

export function currentScene(view: SceneView | null): SharedScene {
  const { boundsText, equalScale } = useSettings.getState();
  const { steps } = usePresentation.getState();
  return {
    objects: toPortable(useObjects.getState().objects),
    bounds: boundsText,
    equalScale,
    ...(view ? { camera: view.getCamera() } : {}),
    ...(steps.length > 0 ? { steps } : {}),
    ...(useDisplay.getState().advanced ? { advanced: true as const } : {}),
    ...(useTask.getState().text.trim() ? { task: useTask.getState().text.trim() } : {}),
  };
}

const WRITE_DELAY_MS = 400;

let activeFlush: (() => void) | null = null;

/** Bekleyen adres çubuğu güncellemesini hemen yapar (Paylaş düğmesi kopyalamadan önce). */
export function flushUrl() {
  activeFlush?.();
}

/**
 * Sahne değiştikçe adres çubuğunu günceller (geçmişe kayıt eklemeden). Böylece sayfa
 * yenilense de sahne kaybolmaz ve adres çubuğundan kopyalanan bağlantı da paylaşılabilir.
 * Kullanıcı adres çubuğuna başka bir bağlantı yapıştırırsa o sahne yüklenir.
 *
 * Dönen nesnenin `flush` metodu bekleyen yazmayı hemen yapar (Paylaş düğmesi için).
 */
export function startUrlSync(view: SceneView, onExternalLoad: () => void) {
  let timer = 0;
  let written = location.hash;

  const write = () => {
    clearTimeout(timer);
    timer = 0;
    const hash = hashForScene(currentScene(view));
    if (hash === written) return;
    history.replaceState(null, '', hash);
    written = hash;
  };
  const schedule = () => {
    clearTimeout(timer);
    timer = window.setTimeout(write, WRITE_DELAY_MS);
  };

  const onHashChange = () => {
    if (location.hash === written) return;
    if (loadSceneFromUrl()) {
      written = location.hash;
      onExternalLoad();
    }
  };

  const unsubscribers = [
    useObjects.subscribe((s, prev) => {
      if (s.objects !== prev.objects) schedule();
    }),
    useSettings.subscribe((s, prev) => {
      if (s.boundsText !== prev.boundsText || s.equalScale !== prev.equalScale) schedule();
    }),
    view.onViewChange(schedule),
    usePresentation.subscribe((s, prev) => {
      if (s.steps !== prev.steps) schedule();
    }),
    useTask.subscribe((s, prev) => {
      if (s.text !== prev.text) schedule();
    }),
  ];
  window.addEventListener('hashchange', onHashChange);
  activeFlush = write;

  return {
    flush: write,
    stop: () => {
      if (activeFlush === write) activeFlush = null;
      clearTimeout(timer);
      unsubscribers.forEach((u) => u());
      window.removeEventListener('hashchange', onHashChange);
    },
  };
}
