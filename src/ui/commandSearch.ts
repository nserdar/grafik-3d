/**
 * Komut paleti araması: büyük/küçük harf ve Türkçe harf farkı gözetmez ("goruntu" →
 * "Görüntü aralığı"). Sıralama: başlık başı > kelime başı > içerir > harf sırası (alt dizi).
 */
export interface Searchable {
  title: string;
  /** Başlıkta geçmeyen arama sözcükleri (eş anlamlılar, İngilizce adlar). */
  keywords?: string;
}

const FOLD: Record<string, string> = {
  ı: 'i',
  i̇: 'i',
  ş: 's',
  ğ: 'g',
  ü: 'u',
  ö: 'o',
  ç: 'c',
  â: 'a',
  î: 'i',
  û: 'u',
};

export function fold(text: string): string {
  return text
    .toLocaleLowerCase('tr')
    .replace(/./gu, (ch) => FOLD[ch] ?? ch)
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '');
}

/** Eşleşme puanı (büyük daha iyi); eşleşmiyorsa null. */
export function matchScore(item: Searchable, query: string): number | null {
  const q = fold(query.trim());
  if (!q) return 0;
  const title = fold(item.title);
  const all = `${title} ${fold(item.keywords ?? '')}`;
  if (title.startsWith(q)) return 400 - title.length / 100;
  const word = all.split(/[\s:·(),=]+/).some((w) => w.startsWith(q));
  if (word) return 300 - title.length / 100;
  if (all.includes(q)) return 200 - all.indexOf(q) / 100;
  // Alt dizi: harfler sırayla (aradaki atlamalar az olsun)
  let at = -1;
  let gaps = 0;
  for (const ch of q) {
    const next = all.indexOf(ch, at + 1);
    if (next < 0) return null;
    if (next > at + 1) gaps++;
    at = next;
  }
  return 100 - gaps;
}

/** Sorguya uyanlar, puana göre (eşitlikte özgün sıra korunur). */
export function searchCommands<T extends Searchable>(items: readonly T[], query: string): T[] {
  return items
    .map((item, i) => ({ item, i, score: matchScore(item, query) }))
    .filter((x): x is { item: T; i: number; score: number } => x.score !== null)
    .sort((a, b) => b.score - a.score || a.i - b.i)
    .map((x) => x.item);
}
