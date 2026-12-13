/**
 * MathLive LaTeX'i → uygulamanın metin sözdizimi.
 *
 * Asıl çeviriyi MathLive'ın convertLatexToAsciiMath'i yapar; burada yalnızca onun
 * bizim sözdizimimize uymayan çıktıları düzeltilir. Dönüştürücü dışarıdan verilir:
 * tarayıcıda `mathlive`, testlerde `mathlive/ssr` kullanılır.
 */
export type AsciiConverter = (latex: string) => string;

/** Bir harften uzun olup MathLive'ın tanımadığı ya da harf harf yazdığı fonksiyon adları. */
const TEXT_FUNCTIONS = ['sgn', 'tg', 'ctg', 'cotg', 'cosec', 'arcsinh', 'arccosh', 'arctanh'];

/**
 * Uygulamanın çok harfli anahtar kelimeleri. MathLive harf harf yazılanı "s e g m e n t"
 * diye verir; bunlar tek kelimeye birleştirilir.
 */
export const KEYWORDS = [
  'segment',
  'vector',
  'grad',
  'div',
  'curl',
  'lineint',
  'flux',
  'stokes',
  'gauss',
  'faraday',
  'charges',
  'dipole',
  'biotsavart',
  'particle',
  'flow',
  'frenet',
];

/** Üs alabilen fonksiyon adları: sin²x → (sin(x))^2 */
const POWERABLE = [
  'sin',
  'cos',
  'tan',
  'sec',
  'csc',
  'cot',
  'tg',
  'ctg',
  'sinh',
  'cosh',
  'tanh',
  'arcsin',
  'arccos',
  'arctan',
  'ln',
  'log',
];

export function latexToText(latex: string, convert: AsciiConverter): string {
  const prepared = latex
    // MathLive ∇·F ile ∇×F'yi aynı "∇ * F" diye verir; önceden ayır.
    .replace(/\\nabla\s*\\cdot/g, '\\text{div}')
    .replace(/\\nabla\s*\\times/g, '\\text{curl}')
    .replace(/\\nabla/g, '\\text{grad}')
    // \vec{F}, \vec F → F
    .replace(/\\vec\s*\{([^{}]*)\}/g, '$1')
    .replace(/\\vec\s*/g, '')
    // φ'nin iki yazımı aynı ad: küresel giriş ρ = f(θ, φ)
    .replace(/\\varphi/g, '\\phi')
    // \operatorname{arctan} gibi çok harfli adlar MathLive'da "a r c t a n" olur; \text ad olarak kalır.
    .replace(/\\(?:operatorname|mathrm|text)\{([A-Za-z]{2,})\}/g, '\\text{$1}')
    .replace(new RegExp(`\\\\(${TEXT_FUNCTIONS.join('|')})(?![A-Za-z])`, 'g'), '\\text{$1}');

  let s = convert(prepared);
  s = s
    .replace(/"([A-Za-z]+)"/g, '$1') // \text{arctan} → "arctan"
    .replace(/\(:/g, '<') // ⟨ ⟩ → (: :)
    .replace(/:\)/g, '>')
    .replace(/_\((\w+)\)/g, '_$1'); // a_(12) → a_12
  s = collapseKeywords(s);
  s = wrapFractions(s);
  s = rewriteRoot(s);
  s = rewriteLogBase(s);
  s = rewriteFunctionPower(s);
  return s.trim();
}

/**
 * \frac{a}{b} MathLive'da "(a)/(b)" olur. math.js "(1)/(2)x"'i 1/(2x) diye okur;
 * kesir tek bir çarpan olsun diye "((1)/(2))" yapılır.
 */
function wrapFractions(s: string): string {
  let out = s;
  let from = 0;
  for (;;) {
    const mid = out.indexOf(')/(', from);
    if (mid < 0) return out;
    const open = matchingOpen(out, mid);
    const close = readGroup(out, mid + 2)?.end;
    if (open < 0 || close === undefined) {
      from = mid + 1;
      continue;
    }
    out = `${out.slice(0, open)}(${out.slice(open, close)})${out.slice(close)}`;
    from = mid + 2; // bir karakter sağa kaydı; iç içe kesirler de taransın
  }
}

function matchingOpen(s: string, closeIndex: number): number {
  let depth = 0;
  for (let j = closeIndex; j >= 0; j--) {
    if (s[j] === ')') depth++;
    else if (s[j] === '(' && --depth === 0) return j;
  }
  return -1;
}

/** "s e g m e n t" → "segment" (yalnızca bilinen anahtar kelimeler, kelime sınırında). */
function collapseKeywords(s: string): string {
  for (const word of KEYWORDS) {
    const spaced = word.split('').join(' ?');
    s = s.replace(new RegExp(`(?<![A-Za-z])${spaced}(?![A-Za-z])`, 'g'), word);
  }
  // ∇·∇f: MathLive işleçleri bitişik yazar ("divgrad f") → div(grad f)
  return s.replace(/(div|curl) ?(grad|curl) ?([A-Za-z]\w*)/g, '$1($2 $3)');
}

/** root(n)(x) → nthRoot(x, n) */
function rewriteRoot(s: string): string {
  const at = findWord(s, 'root');
  if (at < 0) return s;
  let i = skipSpaces(s, at + 4);
  const n = readGroup(s, i);
  if (!n) return s;
  i = skipSpaces(s, n.end);
  const x = readGroup(s, i);
  if (!x) return s;
  const replaced = `nthRoot(${rewriteRoot(x.inner)}, ${rewriteRoot(n.inner)})`;
  return s.slice(0, at) + replaced + rewriteRoot(s.slice(x.end));
}

/** log _2(x), log _(b)(x) → log(x, 2), log(x, b) */
function rewriteLogBase(s: string): string {
  const re = /\blog\s*_/g;
  const m = re.exec(s);
  if (!m) return s;
  let i = skipSpaces(s, m.index + m[0].length);
  const base = readGroup(s, i) ?? readToken(s, i);
  if (!base) return s;
  i = skipSpaces(s, base.end);
  const arg = readGroup(s, i) ?? readToken(s, i);
  if (!arg) return s;
  return (
    s.slice(0, m.index) +
    `log(${rewriteLogBase(arg.inner)}, ${base.inner})` +
    rewriteLogBase(s.slice(arg.end))
  );
}

/** sin ^2x, sin ^(2)(x+1) → (sin(x))^(2), (sin(x+1))^(2) */
function rewriteFunctionPower(s: string): string {
  const re = new RegExp(`(?<![A-Za-z])(${POWERABLE.join('|')})\\s*\\^`, 'g');
  const m = re.exec(s);
  if (!m) return s;
  let i = skipSpaces(s, m.index + m[0].length);
  const exp = readGroup(s, i) ?? readToken(s, i);
  if (!exp) return s;
  i = skipSpaces(s, exp.end);
  const arg = readGroup(s, i) ?? readToken(s, i);
  if (!arg) return s;
  return (
    s.slice(0, m.index) +
    `(${m[1]}(${rewriteFunctionPower(arg.inner)}))^(${exp.inner})` +
    rewriteFunctionPower(s.slice(arg.end))
  );
}

interface Group {
  inner: string;
  end: number;
}

/** s[i] '(' ise eşleşen ')' ile birlikte okur. */
function readGroup(s: string, i: number): Group | null {
  if (s[i] !== '(') return null;
  let depth = 0;
  for (let j = i; j < s.length; j++) {
    if (s[j] === '(') depth++;
    else if (s[j] === ')' && --depth === 0) return { inner: s.slice(i + 1, j), end: j + 1 };
  }
  return null;
}

/** Tek bir sayı ya da tek bir harf (alt indisiyle): 2, 1.5, x, a_1, theta */
function readToken(s: string, i: number): Group | null {
  const m = /^(\d+(\.\d+)?|[A-Za-z]+(_\w+)?|[A-Za-z])/.exec(s.slice(i));
  if (!m) return null;
  // Sayıdan sonra harf gelmez; harf dizisi tek değişken sayılır (x, theta).
  return { inner: m[0], end: i + m[0].length };
}

function findWord(s: string, word: string): number {
  const m = new RegExp(`(?<![A-Za-z])${word}(?![A-Za-z])`).exec(s);
  return m ? m.index : -1;
}

function skipSpaces(s: string, i: number): number {
  while (s[i] === ' ') i++;
  return i;
}
