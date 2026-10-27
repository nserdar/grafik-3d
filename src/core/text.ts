/** Metin düzeyinde ön işleme: Unicode işaretleri, |x|, üst düzeyde bölme. */

const REPLACEMENTS: [RegExp, string][] = [
  [/[−–]/g, '-'],
  [/[·⋅×∙]/g, '*'],
  [/÷/g, '/'],
  [/π/g, 'pi'],
  [/²/g, '^2'],
  [/³/g, '^3'],
  [/≤/g, '<='],
  [/≥/g, '>='],
  [/≠/g, '!='],
  // MathLive süslü parantezi kaçışlı verir: \{x>0\}
  [/\\([{}])/g, '$1'],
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
  // Ad: harfle başlar; alt indisli (C_1) ve Unicode harfli adlar da olabilir.
  const m = /^(\p{L}[\p{L}\w]*)\s*\(/u.exec(t);
  if (!m || !names.includes(m[1]!)) return null;
  const open = m[0].length - 1;
  if (matchingClose(t, open) !== t.length - 1) return null;
  return { name: m[1]!, args: splitTopLevel(t.slice(open + 1, -1), ',').map((a) => a.trim()) };
}

/**
 * Satır sonundaki kısıtları ayırır: "x^2 {0<x<2} {y>0}" → gövde "x^2", koşullar ["0<x<2", "y>0"].
 * Kısıt, iki nokta içermeyen süslü parantez grubudur; parçalı ifade ({x>0: …}) kısıt değildir.
 */
export function extractRestrictions(s: string): { body: string; conditions: string[] } {
  let body = s.trim();
  const conditions: string[] = [];
  while (body.endsWith('}')) {
    const open = matchingOpenBrace(body, body.length - 1);
    if (open < 0) break;
    const content = body.slice(open + 1, -1);
    if (splitTopLevel(content, ':').length > 1) break; // parçalı ifade
    conditions.unshift(content.trim());
    body = body.slice(0, open).trim();
  }
  return { body, conditions };
}

function matchingOpenBrace(s: string, closeIndex: number): number {
  let depth = 0;
  for (let j = closeIndex; j >= 0; j--) {
    const ch = s[j]!;
    if (ch in OPENERS) {
      if (--depth === 0) return ch === '{' ? j : -1;
    } else if (CLOSERS.has(ch)) depth++;
  }
  return -1;
}

/**
 * Parçalı ifadeleri yerleşik çağrıya çevirir (en içteki önce):
 * "{x<0: a, x<1: b, c}" → "piecewise((x<0),(a),(x<1),(b),(c))". Varsayılan yoksa sonuç NaN.
 * İki nokta içermeyen grup ifadenin ortasında kısıt demektir; desteklenmez (null döner).
 */
export function rewritePiecewise(s: string): string | null {
  let out = s;
  for (;;) {
    const m = /\{([^{}]*)\}/.exec(out);
    if (!m) return out;
    const parts = splitTopLevel(m[1]!, ',').map((p) => p.trim());
    const args: string[] = [];
    for (let i = 0; i < parts.length; i++) {
      const pair = splitTopLevel(parts[i]!, ':');
      if (pair.length === 2) args.push(`(${pair[0]!.trim()})`, `(${pair[1]!.trim()})`);
      else if (pair.length === 1 && i === parts.length - 1 && i > 0) args.push(`(${pair[0]})`);
      else return null;
    }
    out = `${out.slice(0, m.index)}piecewise(${args.join(',')})${out.slice(m.index + m[0].length)}`;
  }
}
