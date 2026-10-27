import { create } from 'zustand';
import { DEFAULT_BOUNDS, type Bounds } from '../core/bounds.ts';
import { evaluateText } from '../core/boundsText.ts';

type AxisName = 'x' | 'y' | 'z';
export type BoundsText = Record<AxisName, readonly [string, string]>;

interface SettingsState {
  /** Kullanıcının yazdığı haliyle sınırlar ("-2pi" gibi). */
  boundsText: BoundsText;
  /** Son geçerli sınırlar; yazı geçersizken sahne bununla çizilmeye devam eder. */
  bounds: Bounds;
  /** true: eksenler 1:1; false: kutu küp olacak şekilde eksenler ayrı ölçeklenir. */
  equalScale: boolean;

  setBoundText: (axis: AxisName, index: 0 | 1, text: string) => void;
  setEqualScale: (equal: boolean) => void;
  resetBounds: () => void;
  /** Paylaşılan bağlantıdan yükleme; geçersiz eksenler varsayılanda kalır. */
  load: (boundsText: BoundsText, equalScale: boolean) => void;
}

const DEFAULT_TEXT: BoundsText = { x: ['-5', '5'], y: ['-5', '5'], z: ['-5', '5'] };

/** Eksenin yazılı sınırları geçerli mi (ikisi de sayı ve min < max)? */
export function axisValid(text: readonly [string, string]): boolean {
  return evaluateText(text[0]) < evaluateText(text[1]);
}

export const useSettings = create<SettingsState>((set) => ({
  boundsText: DEFAULT_TEXT,
  bounds: DEFAULT_BOUNDS,
  equalScale: false,

  setBoundText: (axis, index, text) =>
    set((s) => {
      const pair = [...s.boundsText[axis]] as [string, string];
      pair[index] = text;
      const boundsText = { ...s.boundsText, [axis]: pair };
      if (!axisValid(pair)) return { boundsText };
      const interval = [evaluateText(pair[0]), evaluateText(pair[1])] as const;
      return { boundsText, bounds: { ...s.bounds, [axis]: interval } };
    }),

  setEqualScale: (equalScale) => set({ equalScale }),

  resetBounds: () => set({ boundsText: DEFAULT_TEXT, bounds: DEFAULT_BOUNDS }),

  load: (boundsText, equalScale) => {
    const bounds = { ...DEFAULT_BOUNDS };
    for (const axis of ['x', 'y', 'z'] as const) {
      const pair = boundsText[axis];
      if (axisValid(pair)) bounds[axis] = [evaluateText(pair[0]), evaluateText(pair[1])];
    }
    // Değişmeyen aralık aynı nesne kalsın: sahne kutuyu yeniden kurmasın (kamera yerinde kalır).
    set((s) => ({
      boundsText: sameText(s.boundsText, boundsText) ? s.boundsText : boundsText,
      bounds: sameBounds(s.bounds, bounds) ? s.bounds : bounds,
      equalScale,
    }));
  },
}));

const AXES = ['x', 'y', 'z'] as const;

function sameText(a: BoundsText, b: BoundsText) {
  return AXES.every((k) => a[k][0] === b[k][0] && a[k][1] === b[k][1]);
}

function sameBounds(a: Bounds, b: Bounds) {
  return AXES.every((k) => a[k][0] === b[k][0] && a[k][1] === b[k][1]);
}
