import { describe, expect, it } from 'vitest';
import type { IssueCode } from '../core/issues.ts';
import { detectLang, issueMessage, MESSAGES } from './index.ts';

/** Nesnenin tüm yaprak yolları: "views.top", "issues.cycle" … */
function paths(obj: object, prefix = ''): string[] {
  return Object.entries(obj).flatMap(([k, v]) =>
    v && typeof v === 'object' ? paths(v, `${prefix}${k}.`) : [`${prefix}${k}`],
  );
}

describe('dil dosyaları', () => {
  it('TR ve EN aynı anahtarlara sahip', () => {
    expect(paths(MESSAGES.en).sort()).toEqual(paths(MESSAGES.tr).sort());
  });

  it.each(['tr', 'en'] as const)('%s: her hata kodu boş olmayan bir mesaj üretir', (lang) => {
    const codes = Object.keys(MESSAGES.tr.issues) as IssueCode[];
    for (const code of codes) {
      const text = issueMessage({ code, detail: 'a,b' }, MESSAGES[lang]);
      expect(text.trim().length).toBeGreaterThan(0);
      expect(text).not.toContain('undefined');
    }
  });

  it('EN metinlerinde Türkçe harf yok (dil düğmesinin "Türkçeye geç" yazısı hariç)', () => {
    const texts = paths(MESSAGES.en)
      .filter((p) => p !== 'language.switch')
      .map((p) => {
        const v = p
          .split('.')
          .reduce<unknown>((o, k) => (o as Record<string, unknown>)[k], MESSAGES.en);
        return typeof v === 'function' ? (v as (d: string) => string)('x') : String(v);
      });
    for (const text of texts) expect(text).not.toMatch(/[çğıöşüÇĞİÖŞÜ]/);
  });
});

describe('detectLang', () => {
  it.each([
    ['en', ['tr-TR'], 'en'],
    ['tr', ['en-US'], 'tr'],
    [null, ['tr-TR', 'en'], 'tr'],
    [null, ['en-GB', 'tr'], 'tr'],
    [null, ['de-DE'], 'en'],
    [null, [], 'en'],
    ['fr', ['TR'], 'tr'],
  ] as const)('kayıtlı=%s, tarayıcı=%j → %s', (saved, browser, expected) => {
    expect(detectLang(saved, browser)).toBe(expected);
  });
});
