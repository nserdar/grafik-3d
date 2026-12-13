import { create } from 'zustand';
import type { Issue } from '../core/issues.ts';
import { de } from './de.ts';
import { en } from './en.ts';
import { tr, type Messages } from './tr.ts';

export type Lang = 'tr' | 'en' | 'de';
export const LANGS: readonly Lang[] = ['tr', 'en', 'de'];

/** Dil adları kendi dillerinde (seçicide ve komut paletinde). */
export const LANG_NAMES: Record<Lang, string> = { tr: 'Türkçe', en: 'English', de: 'Deutsch' };
export type { Messages };

export const MESSAGES: Record<Lang, Messages> = { tr, en, de };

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
  setLang: (lang: Lang) => void;
}

export const useLang = create<LangState>((set) => ({
  lang: detectLang(readSaved(), typeof navigator === 'undefined' ? [] : navigator.languages),
  setLang: (lang) => {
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
  return MESSAGES[useLang((s) => s.lang)];
}

export function issueMessage(issue: Issue, t: Messages): string {
  return t.issues[issue.code](issue.detail);
}
