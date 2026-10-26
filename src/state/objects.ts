import { create } from 'zustand';
import { DEFAULT_FIELD, type FieldSettings } from '../geometry/field.ts';
import { OBJECT_COLORS } from '../scene/objects.ts';

/** Listedeki bir satır: kullanıcının yazdığı LaTeX ve görünüm ayarları. */
export interface PlotObject {
  id: string;
  latex: string;
  color: string;
  visible: boolean;
  /** Eğriler için t aralığı; ifade olarak yazılır ("2pi" gibi). */
  tRange: [string, string];
  /** Parametrik yüzeyler için u ve v aralıkları. */
  uRange: [string, string];
  vRange: [string, string];
  /** Kaydırıcının alt ve üst sınırı (LaTeX). */
  slider: [string, string];
  /** Vektör alanı çizim ayarları. */
  field: FieldSettings;
}

interface ObjectsState {
  objects: PlotObject[];
  /** Klavye odağının taşınacağı satır (yeni eklenen satır gibi). */
  focusId: string | null;
  /** Worker'da hesaplanamayan satırlar. */
  failed: Record<string, true>;
  /** Kaydırıcı sürükleniyor: bu sırada kaba çözünürlük kullanılır. */
  interacting: boolean;
  /** Çizilmiş vektör alanlarında |F| aralığı (renk ölçeği göstergesi için). */
  magnitude: Record<string, readonly [number, number]>;

  add: (afterId?: string, latex?: string, focus?: boolean) => string;
  update: (id: string, patch: Partial<Omit<PlotObject, 'id'>>) => void;
  remove: (id: string) => void;
  setFocus: (id: string | null) => void;
  setFailed: (id: string, failed: boolean) => void;
  setInteracting: (interacting: boolean) => void;
  setMagnitude: (id: string, range: readonly [number, number] | null) => void;
  /** Tüm listeyi değiştirir (paylaşılan bağlantıdan yükleme). */
  replaceAll: (objects: Omit<PlotObject, 'id'>[]) => void;
}

let counter = 0;

export function newObject(latex = ''): PlotObject {
  const n = counter++;
  return {
    id: `o${n}`,
    latex,
    color: OBJECT_COLORS[n % OBJECT_COLORS.length]!,
    visible: true,
    tRange: ['0', '2\\pi'],
    uRange: ['0', '2\\pi'],
    vRange: ['0', '\\pi'],
    slider: ['-10', '10'],
    field: DEFAULT_FIELD,
  };
}

export const useObjects = create<ObjectsState>((set) => ({
  objects: [newObject('z=\\sin x\\cos y')],
  focusId: null,
  failed: {},
  interacting: false,
  magnitude: {},

  add: (afterId, latex = '', focus = true) => {
    const obj = newObject(latex);
    set((s) => {
      const at = afterId ? s.objects.findIndex((o) => o.id === afterId) + 1 : s.objects.length;
      const objects = [...s.objects];
      objects.splice(at > 0 ? at : objects.length, 0, obj);
      return focus ? { objects, focusId: obj.id } : { objects };
    });
    return obj.id;
  },

  update: (id, patch) =>
    set((s) => ({ objects: s.objects.map((o) => (o.id === id ? { ...o, ...patch } : o)) })),

  remove: (id) =>
    set((s) => {
      const index = s.objects.findIndex((o) => o.id === id);
      const objects = s.objects.filter((o) => o.id !== id);
      // Silinen satırın yerine (ya da bir üstüne) odaklan.
      const next = objects[Math.min(index, objects.length - 1)];
      const failed = { ...s.failed };
      delete failed[id];
      return { objects, focusId: next?.id ?? null, failed };
    }),

  setFocus: (focusId) => set({ focusId }),

  setFailed: (id, value) =>
    set((s) => {
      if (Boolean(s.failed[id]) === value) return s;
      const failed = { ...s.failed };
      if (value) failed[id] = true;
      else delete failed[id];
      return { failed };
    }),

  setInteracting: (interacting) => set({ interacting }),

  setMagnitude: (id, range) =>
    set((s) => {
      const old = s.magnitude[id];
      if (old === range || (old && range && old[0] === range[0] && old[1] === range[1])) return s;
      const magnitude = { ...s.magnitude };
      if (range) magnitude[id] = range;
      else delete magnitude[id];
      return { magnitude };
    }),

  replaceAll: (list) =>
    set({
      objects: list.length > 0 ? list.map((o) => ({ ...newObject(), ...o })) : [newObject()],
      focusId: null,
      failed: {},
      magnitude: {},
    }),
}));
