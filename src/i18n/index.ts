import { create } from 'zustand';
import type { Issue } from '../core/issues.ts';
import type { Messages } from './tr.ts';

export type Lang = 'tr' | 'en' | 'de';
export const LANGS: readonly Lang[] = ['tr', 'en', 'de'];

/** Dil adları kendi dillerinde (seçicide ve komut paletinde). */
export const LANG_NAMES: Record<Lang, string> = { tr: 'Türkçe', en: 'English', de: 'Deutsch' };
export type { Messages };

/**
 * Dil dosyaları ayrı parçalardır: açılışta yalnızca seçili dil iner (üçü birlikte ~66 kB
 * sıkıştırılmış). Diğerleri seçilince yüklenir; çevrimdışı kullanım için hepsi yine de
 * service worker önbelleğindedir.
 */
const LOADERS: Record<Lang, () => Promise<Messages>> = {
  tr: () => import('./tr.ts').then((m) => m.tr),
  en: () => import('./en.ts').then((m) => m.en),
  de: () => import('./de.ts').then((m) => m.de),
};

const loaded: Partial<Record<Lang, Messages>> = {};

/** Dilin metinlerini yükler (bir kez). */
export async function loadLang(lang: Lang): Promise<Messages> {
  return (loaded[lang] ??= await LOADERS[lang]());
}

/** Yüklenmiş dilin metinleri; geçerli dil her zaman yüklüdür (açılışta ve setLang'de). */
export function messages(lang: Lang): Messages {
  const m = loaded[lang];
  if (!m) throw new Error(`lang-not-loaded:${lang}`);
  return m;
}

const STORAGE_KEY = 'grafik3d.lang';

/**
 * Başlangıç dili: önce kullanıcının önceki seçimi, yoksa tarayıcı dili
 * (tercih sırasındaki ilk desteklenen dil; yoksa İngilizce). Dil paylaşılan bağlantıya girmez; kişisel bir tercihtir.
 */
export function detectLang(saved: string | null, browser: readonly string[]): Lang {
  if (LANGS.includes(saved as Lang)) return saved as Lang;
  // Tarayıcının tercih sırasındaki ilk desteklenen dil; yoksa İngilizce.
  for (const l of browser) {
    const code = l.toLowerCase().slice(0, 2);
    if (LANGS.includes(code as Lang)) return code as Lang;
  }
  return 'en';
}

function readSaved(): string | null {
  try {
    return localStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}

interface LangState {
  lang: Lang;
  /** Dili değiştirir: metinler yüklenince geçer. */
  setLang: (lang: Lang) => void;
  /** Yüklenmiş dile geçiş (iç kullanım). */
  commit: (lang: Lang) => void;
}

export const useLang = create<LangState>((set) => ({
  lang: detectLang(readSaved(), typeof navigator === 'undefined' ? [] : navigator.languages),
  setLang: (lang) => {
    void loadLang(lang).then(() => useLang.getState().commit(lang));
  },
  commit: (lang) => {
    try {
      localStorage.setItem(STORAGE_KEY, lang);
    } catch {
      // Gizli pencere vb.: seçim yalnızca bu oturumda geçerli kalır.
    }
    set({ lang });
  },
}));

/** Geçerli dilin metinleri. */
export function useT(): Messages {
  return messages(useLang((s) => s.lang));
}

export function issueMessage(issue: Issue, t: Messages): string {
  return t.issues[issue.code](issue.detail);
}
