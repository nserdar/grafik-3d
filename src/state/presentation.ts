import { create } from 'zustand';
import type { SceneView } from '../scene/SceneView.ts';
import { useObjects } from './objects.ts';
import { currentScene } from './sceneUrl.ts';
import { useSettings } from './settings.ts';
import type { SharedStep } from './share.ts';
import { LIMITS } from './share.ts';

/**
 * Sunum: sahnenin adım adım anlık görüntüleri (satırlar, görüntü aralığı, kamera). Adımlar
 * paylaşım bağlantısına yazılır. Sunum modunda adımlar arasında kamera kayar, aynı ızgaradaki
 * yüzeyler eski biçimden yenisine dönüşür (morph).
 */
interface PresentationState {
  steps: SharedStep[];
  /** Son gidilen adım (sunumda gösterilen); yoksa null. */
  index: number | null;
  presenting: boolean;

  setSteps: (steps: SharedStep[]) => void;
  /** Adımı `at` sırasına (yoksa sona) ekler; eklenen adımın sırası. */
  addStep: (step: SharedStep, at?: number) => number;
  replaceStep: (i: number, step: SharedStep) => void;
  removeStep: (i: number) => void;
  moveStep: (i: number, delta: -1 | 1) => void;
  setIndex: (index: number | null) => void;
  setPresenting: (on: boolean) => void;
}

export const usePresentation = create<PresentationState>((set, get) => ({
  steps: [],
  index: null,
  presenting: false,

  setSteps: (steps) => set({ steps: steps.slice(0, LIMITS.steps), index: null }),

  addStep: (step, at) => {
    const steps = [...get().steps];
    if (steps.length >= LIMITS.steps) return steps.length - 1;
    const i = at === undefined ? steps.length : Math.max(0, Math.min(at, steps.length));
    steps.splice(i, 0, step);
    set({ steps, index: i });
    return i;
  },

  replaceStep: (i, step) =>
    set((s) => ({ steps: s.steps.map((x, k) => (k === i ? step : x)), index: i })),

  removeStep: (i) =>
    set((s) => {
      const steps = s.steps.filter((_, k) => k !== i);
      const index =
        s.index === null || steps.length === 0 ? null : Math.min(s.index, steps.length - 1);
      return { steps, index, presenting: s.presenting && steps.length > 0 };
    }),

  moveStep: (i, delta) =>
    set((s) => {
      const j = i + delta;
      if (j < 0 || j >= s.steps.length) return s;
      const steps = [...s.steps];
      [steps[i], steps[j]] = [steps[j]!, steps[i]!];
      return { steps, index: s.index === i ? j : s.index === j ? i : s.index };
    }),

  setIndex: (index) => set({ index }),
  setPresenting: (presenting) => set({ presenting }),
}));

/** Ekrandaki sahne, adım olarak (sunum adımları hariç). */
export function captureStep(view: SceneView): SharedStep {
  const scene = currentScene(view);
  delete scene.steps;
  return scene;
}

/**
 * Adımı sahneye uygular. Satır kimlikleri sırayla korunur (morph için); aralık değişmediyse
 * kutu yeniden kurulmaz. `animate`: kamera kayarak geçer, gelen ağlar biçim değiştirir.
 */
export function goToStep(view: SceneView, i: number, animate = true) {
  const { steps, setIndex } = usePresentation.getState();
  const step = steps[i];
  if (!step) return;
  setIndex(i);
  if (animate) view.allowMorph();
  useObjects.getState().replaceAll(step.objects, true);
  useSettings.getState().load(step.bounds, step.equalScale);
  if (step.camera) view.flyTo(step.camera.position, step.camera.target, animate);
  else view.setView('home', animate);
}

/** Sunumu başlatır: tam ekran (izin verilirse) ve ilk adım ya da son gidilen adım. */
export function startPresentation(view: SceneView) {
  const { steps, index, setPresenting } = usePresentation.getState();
  if (steps.length === 0) return;
  document.documentElement.requestFullscreen?.().catch(() => {});
  setPresenting(true);
  goToStep(view, index ?? 0);
}
