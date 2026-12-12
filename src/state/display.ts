import { create } from 'zustand';

/**
 * Görünüm tercihleri (cihaza kayıtlı, paylaşılmaz): büyük yazı, projektör teması ve derinlik
 * ipuçları. Projektör teması işletim sisteminin koyu/açık tercihinden bağımsız açık ve yüksek
 * karşıtlıklıdır (projektörler koyu zeminleri soldurur).
 */
export interface DisplayPrefs {
  largeText: boolean;
  projector: boolean;
  /** Kutu tabanında yumuşak temas gölgesi. */
  shadow: boolean;
  /** Noktalardan z = 0 düzlemine (ya da tabana) kesikli düşüş çizgisi. */
  dropLines: boolean;
  /** Uzaktaki parçalar zemine doğru solar. */
  fog: boolean;
  /** Ağırlıklı karışımlı sıradan bağımsız saydamlık (WBOIT). */
  oit: boolean;
  /** Adlı nokta, çerçeve ve robotların sahnede ad etiketi. */
  labels: boolean;
  /**
   * İleri araçlar (diferansiyel geometri: eğrilik boyaması, prob şekli, Gauss haritası, RMF,
   * eğri ekleri, jeodezik). Kapalıyken Temel (Calc III) düzey: yalnızca açık olanlar görünür.
   */
  advanced: boolean;
}

export const DEFAULT_DISPLAY: DisplayPrefs = {
  largeText: false,
  projector: false,
  shadow: true,
  dropLines: true,
  fog: false,
  oit: true,
  labels: true,
  advanced: false,
};

interface DisplayState extends DisplayPrefs {
  set: (patch: Partial<DisplayPrefs>) => void;
  setLargeText: (on: boolean) => void;
  setProjector: (on: boolean) => void;
}

const STORAGE_KEY = 'grafik3d.display';

/** Kayıtlı tercihler; eksik ya da bozuk alanlar varsayılana döner. */
export function parseDisplay(raw: unknown): DisplayPrefs {
  const s = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const out = { ...DEFAULT_DISPLAY };
  for (const k of Object.keys(DEFAULT_DISPLAY) as (keyof DisplayPrefs)[]) {
    if (typeof s[k] === 'boolean') out[k] = s[k];
  }
  return out;
}

function load(): DisplayPrefs {
  try {
    return parseDisplay(JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null'));
  } catch {
    return DEFAULT_DISPLAY;
  }
}

export const useDisplay = create<DisplayState>((set, get) => {
  const save = () => {
    try {
      const prefs = parseDisplay(get());
      localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs));
    } catch {
      // depolama kapalı
    }
  };
  const update = (patch: Partial<DisplayPrefs>) => {
    set(patch);
    save();
  };
  return {
    ...load(),
    set: update,
    setLargeText: (largeText) => update({ largeText }),
    setProjector: (projector) => update({ projector }),
  };
});

/** Eksen etiketlerinin büyütme katı. */
export function labelScaleOf(s: Pick<DisplayPrefs, 'largeText' | 'projector'>): number {
  return (s.largeText ? 1.4 : 1) * (s.projector ? 1.15 : 1);
}

/** Tercihleri belgeye uygular (CSS sınıfı ve tema özniteliği). */
export function applyDisplayToDocument(s: Pick<DisplayPrefs, 'largeText' | 'projector'>) {
  const root = document.documentElement;
  root.classList.toggle('large-text', s.largeText);
  if (s.projector) root.dataset.theme = 'projector';
  else delete root.dataset.theme;
}
