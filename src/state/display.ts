import { create } from 'zustand';

/**
 * Görünüm tercihleri (cihaza kayıtlı, paylaşılmaz): büyük yazı ve projektör teması. Projektör
 * teması işletim sisteminin koyu/açık tercihinden bağımsız açık ve yüksek karşıtlıklıdır
 * (projektörler koyu zeminleri soldurur).
 */
interface DisplayState {
  largeText: boolean;
  projector: boolean;
  setLargeText: (on: boolean) => void;
  setProjector: (on: boolean) => void;
}

const STORAGE_KEY = 'grafik3d.display';

function load(): Pick<DisplayState, 'largeText' | 'projector'> {
  try {
    const s = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null') as Record<
      string,
      unknown
    > | null;
    return { largeText: s?.largeText === true, projector: s?.projector === true };
  } catch {
    return { largeText: false, projector: false };
  }
}

export const useDisplay = create<DisplayState>((set, get) => {
  const save = () => {
    try {
      const { largeText, projector } = get();
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ largeText, projector }));
    } catch {
      // depolama kapalı
    }
  };
  return {
    ...load(),
    setLargeText: (largeText) => {
      set({ largeText });
      save();
    },
    setProjector: (projector) => {
      set({ projector });
      save();
    },
  };
});

/** Eksen etiketlerinin büyütme katı. */
export function labelScaleOf(s: Pick<DisplayState, 'largeText' | 'projector'>): number {
  return (s.largeText ? 1.4 : 1) * (s.projector ? 1.15 : 1);
}

/** Tercihleri belgeye uygular (CSS sınıfı ve tema özniteliği). */
export function applyDisplayToDocument(s: Pick<DisplayState, 'largeText' | 'projector'>) {
  const root = document.documentElement;
  root.classList.toggle('large-text', s.largeText);
  if (s.projector) root.dataset.theme = 'projector';
  else delete root.dataset.theme;
}
