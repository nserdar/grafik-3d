import { create } from 'zustand';
import type { Issue } from '../core/issues.ts';
import { en } from './en.ts';
import { tr, type Messages } from './tr.ts';

export type Lang = 'tr' | 'en';
export type { Messages };

export const MESSAGES: Record<Lang, Messages> = { tr, en };

const STORAGE_KEY = 'grafik3d.lang';

/**
 * Başlangıç dili: önce kullanıcının önceki seçimi, yoksa tarayıcı dili
 * (Türkçe değilse İngilizce). Dil paylaşılan bağlantıya girmez; kişisel bir tercihtir.
 */
export function detectLang(saved: string | null, browser: readonly string[]): Lang {
  if (saved === 'tr' || saved === 'en') return saved;
  return browser.some((l) => l.toLowerCase().startsWith('tr')) ? 'tr' : 'en';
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
