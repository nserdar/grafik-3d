import { describe, expect, it } from 'vitest';
import { fold, matchScore, searchCommands } from './commandSearch.ts';

const items = [
  { title: 'Görüntü aralığı', keywords: 'bounds sınır' },
  { title: 'Video ya da GIF kaydet', keywords: 'record mp4' },
  { title: 'Satır ekle' },
  { title: 'Örnek: Eyer yüzeyi' },
  { title: 'Üstten (xy düzlemi)' },
];

describe('komut araması', () => {
  it('Türkçe harfler katlanır', () => {
    expect(fold('Görüntü IŞIK çağ')).toBe('goruntu isik cag');
  });

  it('başlık başı, kelime başı, anahtar sözcük, alt dizi', () => {
    expect(searchCommands(items, 'goruntu')[0]!.title).toBe('Görüntü aralığı');
    expect(searchCommands(items, 'eyer')[0]!.title).toBe('Örnek: Eyer yüzeyi');
    expect(searchCommands(items, 'mp4')[0]!.title).toBe('Video ya da GIF kaydet');
    expect(searchCommands(items, 'stekl').map((x) => x.title)).toEqual(['Satır ekle']);
    expect(searchCommands(items, 'zzz')).toEqual([]);
  });

  it('boş sorgu: hepsi, özgün sırayla', () => {
    expect(searchCommands(items, '  ').map((x) => x.title)).toEqual(items.map((x) => x.title));
    expect(matchScore(items[0]!, '')).toBe(0);
  });

  it('başlık başı eşleşmesi, ortada geçenden önce gelir', () => {
    const r = searchCommands([{ title: 'Yeni satır' }, { title: 'Satır ekle' }], 'sat');
    expect(r[0]!.title).toBe('Satır ekle');
  });
});
