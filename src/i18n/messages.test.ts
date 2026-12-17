import { describe, expect, it } from 'vitest';
import type { IssueCode } from '../core/issues.ts';
import { de } from './de.ts';
import { en } from './en.ts';
import { detectLang, issueMessage, LANGS, loadLang, messages } from './index.ts';
import { tr } from './tr.ts';

const MESSAGES = { tr, en, de };

/** Nesnenin tüm yaprak yolları: "views.top", "issues.cycle" … */
function paths(obj: object, prefix = ''): string[] {
  return Object.entries(obj).flatMap(([k, v]) =>
    v && typeof v === 'object' ? paths(v, `${prefix}${k}.`) : [`${prefix}${k}`],
  );
}

describe('dil dosyaları', () => {
  it.each(['en', 'de'] as const)('%s, TR ile aynı anahtarlara sahip', (lang) => {
    expect(paths(MESSAGES[lang]).sort()).toEqual(paths(MESSAGES.tr).sort());
  });

  it.each(['tr', 'en', 'de'] as const)('%s: her hata kodu boş olmayan bir mesaj üretir', (lang) => {
    const codes = Object.keys(MESSAGES.tr.issues) as IssueCode[];
    for (const code of codes) {
      const text = issueMessage({ code, detail: 'a,b' }, MESSAGES[lang]);
      expect(text.trim().length).toBeGreaterThan(0);
      expect(text).not.toContain('undefined');
    }
  });

  const texts = (lang: 'en' | 'de') =>
    paths(MESSAGES[lang]).map((p) => {
      const v = p
        .split('.')
        .reduce<unknown>((o, k) => (o as Record<string, unknown>)[k], MESSAGES[lang]);
      return typeof v === 'function' ? (v as (d: string) => string)('x') : String(v);
    });

  it('EN metinlerinde Türkçe harf yok', () => {
    for (const text of texts('en')) expect(text).not.toMatch(/[çğıöşüÇĞİÖŞÜ]/);
  });

  it('DE metinlerinde Türkçeye özgü harf yok (ü, ö Almancada da var)', () => {
    for (const text of texts('de')) expect(text).not.toMatch(/[çğışÇĞİŞ]/);
  });
});

describe('detectLang', () => {
  it.each([
    ['en', ['tr-TR'], 'en'],
    ['tr', ['en-US'], 'tr'],
    ['de', ['tr-TR'], 'de'],
    [null, ['tr-TR', 'en'], 'tr'],
    [null, ['en-GB', 'tr'], 'en'],
    [null, ['de-DE'], 'de'],
    [null, ['fr-FR', 'de-AT', 'en'], 'de'],
    [null, ['fr-FR'], 'en'],
    [null, [], 'en'],
    ['fr', ['TR'], 'tr'],
  ] as const)('kayıtlı=%s, tarayıcı=%j → %s', (saved, browser, expected) => {
    expect(detectLang(saved, browser)).toBe(expected);
  });
});

describe('dil yükleme', () => {
  it('yüklenmeyen dil istenirse hata, yüklenince aynı metinler', async () => {
    expect(() => messages('de')).toThrow('lang-not-loaded');
    for (const lang of LANGS) expect(await loadLang(lang)).toBe(MESSAGES[lang]);
    expect(messages('de')).toBe(de);
  });
});
