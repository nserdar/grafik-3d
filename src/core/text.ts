/** Metin düzeyinde ön işleme: Unicode işaretleri, |x|, üst düzeyde bölme. */

const REPLACEMENTS: [RegExp, string][] = [
  [/[−–]/g, '-'],
  [/[·⋅×∙]/g, '*'],
  [/÷/g, '/'],
  [/π/g, 'pi'],
  [/²/g, '^2'],
  [/³/g, '^3'],
];

export function preprocess(text: string): string {
  let s = text;
  for (const [re, to] of REPLACEMENTS) s = s.replace(re, to);
  return replaceAbsBars(s.trim());
}

/**
 * |…| → abs(…). Bir çubuk, öncesinde değer yoksa (başta, operatörden ya da açılıştan
 * sonra) açılış, aksi halde kapanış sayılır. ||x|-1| gibi iç içe yazımlar da çalışır.
 */
function replaceAbsBars(s: string): string {
  if (!s.includes('|')) return s;
  let out = '';
  let open = 0;
  let prev = ''; // son boşluk olmayan karakter (çıktıda)
  for (const ch of s) {
    if (ch === '|') {
      const opens = open === 0 || prev === '' || '(+-*/^,=['.includes(prev);
      if (opens) {
        out += 'abs(';
        open++;
        prev = '(';
      } else {
        out += ')';
        open--;
        prev = ')';
      }
      continue;
    }
    out += ch;
    if (ch.trim()) prev = ch;
  }
  return out;
}

const OPENERS: Record<string, string> = { '(': ')', '[': ']', '{': '}' };
const CLOSERS = new Set(Object.values(OPENERS));

/** `s`'yi parantez içinde olmayan `sep` karakterlerinden böler. */
export function splitTopLevel(s: string, sep: string): string[] {
  const parts: string[] = [];
  let depth = 0;
  let start = 0;
  for (let i = 0; i < s.length; i++) {
    const ch = s[i]!;
    if (ch in OPENERS) depth++;
    else if (CLOSERS.has(ch)) depth--;
    else if (ch === sep && depth === 0) {
      parts.push(s.slice(start, i));
      start = i + 1;
    }
  }
  parts.push(s.slice(start));
  return parts;
}

/**
 * `(a, b, c)` ya da `<a, b, c>` biçimindeyse bileşenleri döndürür.
 * Dıştaki parantez tüm ifadeyi sarmıyorsa — ör. `(x+1)(x-1)` — null döner.
 */
export function splitTuple(s: string): { brackets: '()' | '<>'; parts: string[] } | null {
  const t = s.trim();
  if (t.startsWith('<') && t.endsWith('>')) {
    return { brackets: '<>', parts: splitTopLevel(t.slice(1, -1), ',') };
  }
  if (!t.startsWith('(') || !t.endsWith(')') || matchingClose(t, 0) !== t.length - 1) return null;
  const parts = splitTopLevel(t.slice(1, -1), ',');
  return parts.length > 1 ? { brackets: '()', parts } : null;
}

function matchingClose(s: string, openIndex: number): number {
  let depth = 0;
  for (let i = openIndex; i < s.length; i++) {
    const ch = s[i]!;
    if (ch in OPENERS) depth++;
    else if (CLOSERS.has(ch) && --depth === 0) return i;
  }
  return -1;
}

/**
 * `ad(a, b, …)` biçiminde, adı `names` içinde olan ve parantezi tüm ifadeyi saran bir çağrı ise
 * adı ve üst düzey argümanları döndürür: "segment(p, (1,2,3))" → segment, ["p", "(1,2,3)"].
 */
export function splitCall(
  s: string,
  names: readonly string[],
): { name: string; args: string[] } | null {
  const t = s.trim();
  const m = /^([A-Za-z]+)\s*\(/.exec(t);
  if (!m || !names.includes(m[1]!)) return null;
  const open = m[0].length - 1;
  if (matchingClose(t, open) !== t.length - 1) return null;
  return { name: m[1]!, args: splitTopLevel(t.slice(open + 1, -1), ',').map((a) => a.trim()) };
}
