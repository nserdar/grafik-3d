import type { DistanceInfo } from '../geometry/heatGeodesic.ts';
import type { CurvatureStats } from '../geometry/curvatureMap.ts';
import { create } from 'zustand';
import { DEFAULT_ANIMATION, type AnimationSettings } from '../core/animate.ts';
import { DEFAULT_DH, type DhSettings } from '../core/dh.ts';
import { DEFAULT_GEODESIC, type GeodesicSettings } from '../core/geodesicSettings.ts';
import { DEFAULT_PROBE, type ProbeSettings } from '../core/probe.ts';
import { DEFAULT_SECTIONS, type SectionSettings } from '../core/sections.ts';
import { DEFAULT_SHADING, type ShadingSettings } from '../core/shading.ts';
import { DEFAULT_FIELD, type FieldSettings } from '../geometry/field.ts';
import type { IntegralResult } from '../geometry/integralJob.ts';
import type { FrenetInfo, ParticleInfo } from '../geometry/mesh.ts';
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
  /** Yüzey boyaması: yükseklik rengi, kontur, ızgara çizgileri. */
  shading: ShadingSettings;
  /** Kaydırıcı oynatma kipi ve hızı. */
  animation: AnimationSettings;
  /** Yüzey probu: nokta, teğet düzlem, yönlü türev. */
  probe: ProbeSettings;
  /** Kesit, kesişim (satır kimliği), izdüşüm. */
  sections: SectionSettings;
  /** Jeodezik atışı ve jeodezik çemberler (yüzeylerde). */
  geodesic: GeodesicSettings;
  /** Robot satırının DH tablosu ("R = dh" satırlarında). */
  dh: DhSettings;
}

/** Paylaşım/örnek biçimi: kesişim hedefi satır sırasıyla. */
export type PortableObject = Omit<PlotObject, 'id' | 'sections'> & {
  sections: SectionSettings<number>;
};

export interface DrawState {
  /** Worker'da hesaplanamadı. */
  failed?: true;
  /** Satır hatalı; sahnedeki çizim son geçerli halidir ve soluk gösterilir. */
  stale?: true;
  /** Vektör alanında sonlu |F| değerlerinin aralığı (renk ölçeği göstergesi). */
  magnitude?: readonly [number, number];
  /** Dilim renk haritasının değer aralığı. */
  mapRange?: readonly [number, number];
  /** Dilim haritası konturlarının aralığı */
  mapStep?: number;
  /** Eğriliğe göre boyamada renk ölçeğinin aralığı. */
  curvature?: readonly [number, number];
  /** Eğriliğe göre boyamada sayısal öz-denetim (∫∫K dA, max |H|, χ). */
  curvatureStats?: CurvatureStats;
  /** Jeodezik uzaklık boyaması bilgisi. */
  distance?: DistanceInfo;
  /** Yüzey LIC renginin |F_teğet| aralığı. */
  flowRange?: readonly [number, number];
  /** Integral satırının sonucu; hesaplanırken `pending`. */
  integral?: IntegralResult;
  pending?: true;
  /** Parçacık yörüngesinin enerji bilgisi. */
  particle?: ParticleInfo;
  /** frenet(κ, τ) eğrisinin bilgisi. */
  frenet?: FrenetInfo;
}

interface ObjectsState {
  objects: PlotObject[];
  /** Klavye odağının taşınacağı satır (yeni eklenen satır gibi). */
  focusId: string | null;
  /** Satırların sahnedeki durumu (hesaplanamadı, soluk, |F| aralığı); boşsa kayıt yok. */
  drawState: Record<string, DrawState>;
  /** Kaydırıcı sürükleniyor: bu sırada kaba çözünürlük kullanılır. */
  interacting: boolean;
  /** Oynatılan kaydırıcılar (paylaşılmaz; saat bunları ilerletir). */
  playing: Record<string, true>;

  add: (afterId?: string, latex?: string, focus?: boolean) => string;
  update: (id: string, patch: Partial<Omit<PlotObject, 'id'>>) => void;
  remove: (id: string) => void;
  setFocus: (id: string | null) => void;
  setDrawState: (id: string, state: DrawState | null) => void;
  setInteracting: (interacting: boolean) => void;
  setPlaying: (id: string, playing: boolean) => void;
  /** Birden çok satırın LaTeX'ini tek güncellemede değiştirir (saat karesi). */
  setLatex: (latex: Readonly<Record<string, string>>) => void;
  /**
   * Tüm listeyi değiştirir (paylaşılan bağlantıdan yükleme). `keepIds`: aynı sıradaki satır
   * kimliğini korur (sunum adımı: sahne aynı satırın yeni ağını eskisinden biçimlendirerek geçer).
   */
  replaceAll: (objects: PortableObject[], keepIds?: boolean) => void;
  /** Satırları listenin sonuna ekler (hazır yüzeyi mevcut sahneye katmak); ilki odaklanır. */
  append: (objects: PortableObject[]) => void;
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
    shading: DEFAULT_SHADING,
    animation: DEFAULT_ANIMATION,
    probe: DEFAULT_PROBE,
    sections: DEFAULT_SECTIONS,
    geodesic: DEFAULT_GEODESIC,
    dh: DEFAULT_DH,
  };
}

export const useObjects = create<ObjectsState>((set) => ({
  objects: [newObject('z=\\sin x\\cos y')],
  focusId: null,
  drawState: {},
  interacting: false,
  playing: {},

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
      const drawState = { ...s.drawState };
      delete drawState[id];
      const playing = { ...s.playing };
      delete playing[id];
      return { objects, focusId: next?.id ?? null, drawState, playing };
    }),

  setFocus: (focusId) => set({ focusId }),

  setDrawState: (id, state) =>
    set((s) => {
      if (sameDrawState(s.drawState[id], state ?? undefined)) return s;
      const drawState = { ...s.drawState };
      if (state) drawState[id] = state;
      else delete drawState[id];
      return { drawState };
    }),

  setInteracting: (interacting) => set({ interacting }),

  setPlaying: (id, value) =>
    set((s) => {
      if (Boolean(s.playing[id]) === value) return s;
      const playing = { ...s.playing };
      if (value) playing[id] = true;
      else delete playing[id];
      return { playing };
    }),

  setLatex: (latex) =>
    set((s) => ({
      objects: s.objects.map((o) => {
        const l = latex[o.id];
        return l === undefined || l === o.latex ? o : { ...o, latex: l };
      }),
    })),

  replaceAll: (list, keepIds = false) =>
    set((s) => ({
      objects:
        list.length > 0
          ? fromPortable(list, keepIds ? s.objects.map((o) => o.id) : [])
          : [newObject()],
      focusId: null,
      drawState: keepIds ? s.drawState : {},
      playing: {},
    })),

  append: (list) =>
    set((s) => {
      const added = fromPortable(list);
      return added.length > 0 ? { objects: [...s.objects, ...added], focusId: added[0]!.id } : s;
    }),
}));

function sameDrawState(a: DrawState | undefined, b: DrawState | undefined) {
  if (!a || !b) return a === b;
  return (
    a.failed === b.failed &&
    a.stale === b.stale &&
    a.magnitude?.[0] === b.magnitude?.[0] &&
    a.magnitude?.[1] === b.magnitude?.[1] &&
    a.mapRange?.[0] === b.mapRange?.[0] &&
    a.mapRange?.[1] === b.mapRange?.[1] &&
    a.mapStep === b.mapStep &&
    a.flowRange?.[0] === b.flowRange?.[0] &&
    a.flowRange?.[1] === b.flowRange?.[1] &&
    a.curvature?.[0] === b.curvature?.[0] &&
    a.curvature?.[1] === b.curvature?.[1] &&
    a.pending === b.pending &&
    JSON.stringify(a.integral) === JSON.stringify(b.integral) &&
    JSON.stringify(a.curvatureStats) === JSON.stringify(b.curvatureStats) &&
    JSON.stringify(a.distance) === JSON.stringify(b.distance) &&
    JSON.stringify(a.particle) === JSON.stringify(b.particle) &&
    JSON.stringify(a.frenet) === JSON.stringify(b.frenet)
  );
}

/**
 * Paylaşım biçiminden satırlar: yeni kimlikler (ya da `ids`'teki aynı sıradaki kimlik);
 * kesişim hedefi sıradan kimliğe çevrilir.
 */
export function fromPortable(
  list: readonly PortableObject[],
  ids: readonly string[] = [],
): PlotObject[] {
  const objects: PlotObject[] = list.map((o, i) => ({
    ...newObject(),
    ...o,
    ...(ids[i] ? { id: ids[i] } : {}),
    sections: { ...o.sections, intersect: null },
  }));
  list.forEach((o, i) => {
    const target = o.sections.intersect === null ? undefined : objects[o.sections.intersect];
    if (target && target !== objects[i]) objects[i]!.sections.intersect = target.id;
  });
  return objects;
}

/** Satırlardan paylaşım biçimi: kesişim hedefi kimlikten sıraya. */
export function toPortable(objects: readonly PlotObject[]): PortableObject[] {
  return objects.map((obj) => {
    const { sections } = obj;
    const index =
      sections.intersect === null ? -1 : objects.findIndex((x) => x.id === sections.intersect);
    const portable: Partial<PlotObject> = { ...obj };
    delete portable.id;
    return {
      ...(portable as Omit<PlotObject, 'id'>),
      sections: { ...sections, intersect: index < 0 ? null : index },
    };
  });
}
