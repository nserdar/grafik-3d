import { create } from 'zustand';
import { isEmbed } from './embed.ts';
import { sceneFromHash } from './share.ts';

const STORAGE_KEY = 'grafik3d.welcomed';

/** Karşılamadaki örnekler: yüzey, eğri, alan, robot (her alandan biri). */
export const WELCOME_EXAMPLES = ['torus', 'frenet', 'charges', 'dh-3r'] as const;

/**
 * Karşılama kartı yalnızca ilk ziyarette ve boş açılışta görünür: paylaşılan bir sahneyle
 * gelen (bağlantıyı açan öğrenci) ya da gömülü sahnede gösterilmez.
 */
export function shouldWelcome(hash: string, embed: boolean, seen: boolean): boolean {
  return !seen && !embed && sceneFromHash(hash) === null;
}

function seen(): boolean {
  try {
    return localStorage.getItem(STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

interface WelcomeState {
  open: boolean;
  show: () => void;
  /** Kapatır ve bir daha kendiliğinden açılmaz. */
  dismiss: () => void;
}

export const useWelcome = create<WelcomeState>((set) => ({
  open: typeof location !== 'undefined' && shouldWelcome(location.hash, isEmbed(), seen()),
  show: () => set({ open: true }),
  dismiss: () => {
    try {
      localStorage.setItem(STORAGE_KEY, '1');
    } catch {
      // Gizli pencere: yalnızca bu oturumda kapalı kalır.
    }
    set({ open: false });
  },
}));
