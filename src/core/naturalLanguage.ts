/**
 * Doğal dil → düzenlenebilir satır (yerel kurallar, dış servis yok). TR/EN/DE kalıpları:
 *
 * - Şekiller: küre, silindir, koni, tor, düzlem, paraboloit, eyer, elipsoit, tek/iki yapraklı
 *   hiperboloit, jiroid, helis, çember, dönen/kaynak/kuyu vektör alanı. Yarıçap, çap, merkez,
 *   eksen, yarı eksenler, adım gibi değerler metinden okunur; okunmayanlar varsayılandır.
 * - "kaydırıcılı / with slider / mit Schieberegler": ölçüler sayı yerine parametre olur ve
 *   parametre satırları da önerilir (öğrenci değeri kendisi değiştirir).
 * - Sözle yazılmış formül: "z eşittir x kare artı y kare" → z = x^2 + y^2.
 *
 * Sonuç bir öneridir: satırlar normal satır olarak eklenir ve düzenlenebilir. Ne anlaşıldığı
 * `values` ile açıklamada gösterilir (cevap değil ipucu).
 */

export type Shape =
  | 'sphere'
  | 'cylinder'
  | 'cone'
  | 'torus'
  | 'plane'
  | 'paraboloid'
  | 'saddle'
  | 'ellipsoid'
  | 'hyperboloid1'
  | 'hyperboloid2'
  | 'gyroid'
  | 'helix'
  | 'circle'
  | 'vortex'
  | 'source'
  | 'sink'
  | 'formula';

export interface Suggestion {
  shape: Shape;
  /** Eklenecek satırlar (önce parametreler). */
  rows: string[];
  /** Anlaşılan değerler (açıklama için), ör. { radius: '2', center: '(1, 0, 0)' }. */
  values: Record<string, string>;
}

type Axis = 'x' | 'y' | 'z';

const NUM = String.raw`-?\d+(?:\.\d+)?`;

const NUMBER_WORDS: Record<string, number> = {
  sıfır: 0,
  bir: 1,
  iki: 2,
  üç: 3,
  dört: 4,
  beş: 5,
  altı: 6,
  yedi: 7,
  sekiz: 8,
  dokuz: 9,
  on: 10,
  yarım: 0.5,
  zero: 0,
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ten: 10,
  half: 0.5,
  null: 0,
  eins: 1,
  zwei: 2,
  drei: 3,
  vier: 4,
  fünf: 5,
  sechs: 6,
  sieben: 7,
  acht: 8,
  neun: 9,
  zehn: 10,
};

/** Şekil anahtar sözcükleri (küçük harf, kök); sıra önemli: özel olan önce. */
const SHAPES: [Shape, RegExp][] = [
  ['hyperboloid2', /iki yapraklı|two[- ]sheet|zweischalig/],
  ['hyperboloid1', /hiperboloi|hyperboloi/],
  ['ellipsoid', /elipsoi|ellipsoi/],
  ['paraboloid', /paraboloi/],
  ['saddle', /eyer|saddle|sattel|hiperbolik parabol|hyperbolic parabol/],
  ['torus', /\btor\b|torus|simit|halka yüzey|donut|ring torus/],
  ['sphere', /küre|sphere|kugel|\bball\b/],
  ['cylinder', /silindir|cylinder|zylinder/],
  ['cone', /koni|\bcone\b|kegel/],
  ['gyroid', /jiroid|gyroid/],
  ['helix', /helis|sarmal|helix|schraubenlinie|spirale?\b/],
  ['circle', /çember|circle|kreis/],
  ['vortex', /dönen alan|girdap|döner alan|vortex|rotation field|rotating field|wirbel/],
  ['source', /kaynak alan|kaynak|source|quelle/],
  ['sink', /kuyu|\bsink\b|senke/],
  ['plane', /düzlem|plane|ebene/],
];

const SLIDER = /kaydırıcı|sürgü|parametreli|slider|with parameter|schieberegler|mit parameter/;

/** Küçük harf (Türkçe İ → i) ve tuple dışında ondalık virgül → nokta. */
function normalize(text: string): string {
  const lower = text.replace(/İ/g, 'i').toLowerCase().normalize('NFC').replace(/̇/g, '');
  // Parantez içindeki virgüller ayırıcıdır; dışarıda 2,5 → 2.5
  let depth = 0;
  let out = '';
  for (let i = 0; i < lower.length; i++) {
    const ch = lower[i]!;
    if (ch === '(') depth++;
    if (ch === ')') depth = Math.max(0, depth - 1);
    if (ch === ',' && depth === 0 && /\d/.test(lower[i - 1] ?? '') && /\d/.test(lower[i + 1] ?? ''))
      out += '.';
    else out += ch;
  }
  return out.replace(/\s+/g, ' ').trim();
}

const wordNumber = Object.keys(NUMBER_WORDS).join('|');
const VALUE = `(${NUM}|${wordNumber})`;

function toNumber(s: string): number {
  return s in NUMBER_WORDS ? NUMBER_WORDS[s]! : Number(s);
}

/** Anahtar sözcükten sonra (ya da önce: "2 yarıçaplı") gelen sayı. */
function numberNear(text: string, keywords: string): number | null {
  const after = new RegExp(
    `(?:${keywords})[\\p{L}]*\\s*(?:=|:|olan|of|von|is|ist|ile|with|mit|değeri)?\\s*${VALUE}(?![\\p{L}\\d])`,
    'u',
  ).exec(text);
  if (after) return toNumber(after[1]!);
  const before = new RegExp(
    `${VALUE}\\s*(?:birim\\s*|units?\\s*|einheiten\\s*)?(?:${keywords})`,
    'u',
  ).exec(text);
  return before ? toNumber(before[1]!) : null;
}

const TUPLE = String.raw`\(\s*(${NUM})\s*[,;]\s*(${NUM})\s*[,;]\s*(${NUM})\s*\)`;

/** Anahtar sözcüğün yanındaki (a, b, c) üçlüsü: sonra ("normal (1, 2, 3)") ya da önce ("(0, 0, 1) noktasından"). */
function tupleNear(text: string, keywords: string): [number, number, number] | null {
  const m =
    new RegExp(`(?:${keywords})[\\p{L}]*[^(]{0,20}${TUPLE}`, 'u').exec(text) ??
    new RegExp(`${TUPLE}\\s*(?:${keywords})`, 'u').exec(text);
  return m ? [Number(m[1]), Number(m[2]), Number(m[3])] : null;
}

function axisOf(text: string): Axis | null {
  const m = /\b([xyz])[\s-]*(?:eksen|axis|achse)/.exec(text);
  return m ? (m[1] as Axis) : null;
}

const fmt = (n: number) => String(Number(n.toPrecision(12)));

/** v − a (a = 0 → v; negatifte v + |a|), LaTeX. */
function shifted(v: string, a: number): string {
  if (a === 0) return v;
  return a > 0 ? `\\left(${v}-${fmt(a)}\\right)` : `\\left(${v}+${fmt(-a)}\\right)`;
}

/** Ölçü: sayı ya da (kaydırıcı kipinde) parametre adı. */
interface Measures {
  slider: boolean;
  taken: Set<string>;
  params: string[];
}

function measure(m: Measures, base: string, value: number): string {
  if (!m.slider) return fmt(value);
  let name = base;
  for (let i = 1; m.taken.has(name); i++) name = `${base}_${i}`;
  m.taken.add(name);
  m.params.push(`${name}=${fmt(value)}`);
  return name;
}

/** Eksene göre koordinat sırası: [eksen, diğer1, diğer2]. */
const ORDER: Record<Axis, [Axis, Axis, Axis]> = {
  z: ['z', 'x', 'y'],
  x: ['x', 'y', 'z'],
  y: ['y', 'z', 'x'],
};

const sq = (s: string) =>
  /^-?\d/.test(s) ? fmt(Number(s) ** 2) : /^[a-zA-Z]$/.test(s) ? `${s}^2` : `${s}^{2}`;

function radiusOf(text: string, fallback: number): number {
  const d = numberNear(text, 'çap|diameter|durchmesser');
  const r = numberNear(text, 'yarıçap|radius|radien|\\br\\b');
  if (r !== null) return Math.abs(r);
  return d !== null ? Math.abs(d) / 2 : fallback;
}

function shapeSuggestion(
  shape: Shape,
  text: string,
  original: string,
  m: Measures,
): Suggestion | null {
  const axis = axisOf(text) ?? 'z';
  const [h, u, v] = ORDER[axis];
  const values: Record<string, string> = {};
  const rows = (main: string[]) => ({ shape, rows: [...m.params, ...main], values });

  switch (shape) {
    case 'sphere': {
      const R = radiusOf(text, 1);
      const c = tupleNear(text, 'merkez|center|centre|mittelpunkt|zentrum') ?? [0, 0, 0];
      values.radius = fmt(R);
      values.center = `(${c.map(fmt).join(', ')})`;
      const r = measure(m, 'r', R);
      return rows([
        `${sq(shifted('x', c[0]))}+${sq(shifted('y', c[1]))}+${sq(shifted('z', c[2]))}=${sq(r)}`,
      ]);
    }
    case 'cylinder': {
      const R = radiusOf(text, 1);
      values.radius = fmt(R);
      values.axis = axis;
      const r = measure(m, 'r', R);
      return rows([`${u}^2+${v}^2=${sq(r)}`]);
    }
    case 'cone': {
      values.axis = axis;
      // Eğim k: yarıçap/yükseklik oranı ("eğim 2", "slope 2", "açı" yok)
      const k = numberNear(text, 'eğim|slope|steigung|oran|ratio') ?? 1;
      values.slope = fmt(k);
      const s = measure(m, 'k', k);
      return rows([`${u}^2+${v}^2=${s === '1' ? '' : sq(s)}${h}^2`]);
    }
    case 'torus': {
      const big =
        numberIn(original, /\bR\s*=\s*(-?\d+(?:[.,]\d+)?)/) ??
        numberNear(text, 'büyük yarıçap|major radius|großer radius|großen radius|ana yarıçap') ??
        2;
      const small =
        numberIn(original, /\br\s*=\s*(-?\d+(?:[.,]\d+)?)/) ??
        numberNear(
          text,
          'küçük yarıçap|minor radius|tube radius|kleiner radius|kleinen radius|tüp yarıçap|boru yarıçap',
        ) ??
        0.5;
      values.major = fmt(big);
      values.minor = fmt(small);
      values.axis = axis;
      const R = measure(m, 'R', Math.abs(big));
      const r = measure(m, 'r', Math.abs(small));
      return rows([`\\left(\\sqrt{${u}^2+${v}^2}-${R}\\right)^2+${h}^2=${sq(r)}`]);
    }
    case 'plane': {
      const pair = /\b(xy|yx|xz|zx|yz|zy)[\s-]*(?:düzlem|plane|ebene)/.exec(text);
      const normal = tupleNear(text, 'normal');
      if (normal) {
        const p = tupleNear(text, 'nokta|noktasından|point|punkt|geçen|through|durch') ?? [0, 0, 0];
        values.normal = `(${normal.map(fmt).join(', ')})`;
        values.point = `(${p.map(fmt).join(', ')})`;
        const terms = (['x', 'y', 'z'] as const)
          .map((c, i) =>
            normal[i] === 0
              ? ''
              : `${normal[i] === 1 ? '' : normal[i] === -1 ? '-' : fmt(normal[i]!)}${shifted(c, p[i]!)}`,
          )
          .filter(Boolean)
          .join('+')
          .replace(/\+-/g, '-');
        return terms ? rows([`${terms}=0`]) : null;
      }
      const off = numberNear(text, '(?:x|y|z)\\s*=') ?? 0;
      if (pair) {
        const missing = (['x', 'y', 'z'] as const).find((c) => !pair[1]!.includes(c))!;
        values.equation = `${missing} = ${fmt(off)}`;
        return rows([`${missing}=${fmt(off)}`]);
      }
      const eq = /\b([xyz])\s*=\s*(-?\d+(?:\.\d+)?)/.exec(text);
      if (eq) {
        values.equation = `${eq[1]} = ${eq[2]}`;
        return rows([`${eq[1]}=${fmt(Number(eq[2]))}`]);
      }
      return null;
    }
    case 'paraboloid': {
      const a = numberNear(text, 'katsayı|coefficient|koeffizient|\\ba\\b') ?? 1;
      values.axis = axis;
      values.coefficient = fmt(a);
      const s = measure(m, 'a', a);
      return rows([s === '1' ? `${h}=${u}^2+${v}^2` : `${h}=${s}\\left(${u}^2+${v}^2\\right)`]);
    }
    case 'saddle':
      values.axis = axis;
      return rows([`${h}=${u}^2-${v}^2`]);
    case 'ellipsoid': {
      const t = tupleNear(
        text,
        'yarı eksen|yarıeksen|semi-?axes|semiaxes|halbachsen|eksen|axes|achsen',
      );
      const [a, b, c] = t ?? [
        numberIn(text, /\ba\s*=\s*(\d+(?:\.\d+)?)/) ?? 3,
        numberIn(text, /\bb\s*=\s*(\d+(?:\.\d+)?)/) ?? 2,
        numberIn(text, /\bc\s*=\s*(\d+(?:\.\d+)?)/) ?? 1,
      ];
      values.semiAxes = `${fmt(a)}, ${fmt(b)}, ${fmt(c)}`;
      const [A, B, C] = [measure(m, 'a', a), measure(m, 'b', b), measure(m, 'c', c)];
      return rows([`\\frac{x^2}{${sq(A)}}+\\frac{y^2}{${sq(B)}}+\\frac{z^2}{${sq(C)}}=1`]);
    }
    case 'hyperboloid1':
      values.axis = axis;
      return rows([`${u}^2+${v}^2-${h}^2=1`]);
    case 'hyperboloid2':
      values.axis = axis;
      return rows([`${h}^2-${u}^2-${v}^2=1`]);
    case 'gyroid':
      return rows(['\\sin x\\cos y+\\sin y\\cos z+\\sin z\\cos x=0']);
    case 'helix': {
      const R = radiusOf(text, 2);
      const p = numberNear(text, 'adım|hatve|pitch|ganghöhe|steigung') ?? 1;
      values.radius = fmt(R);
      values.pitch = fmt(p);
      const r = measure(m, 'r', R);
      const c = measure(m, 'p', p);
      const z = c === '1' ? '\\frac{t}{2\\pi}' : `\\frac{${c}t}{2\\pi}`;
      return rows([`\\left(${r}\\cos t,${r}\\sin t,${z}\\right)`]);
    }
    case 'circle': {
      const R = radiusOf(text, 1);
      const c = tupleNear(text, 'merkez|center|centre|mittelpunkt|zentrum') ?? [0, 0, 0];
      values.radius = fmt(R);
      values.center = `(${c.map(fmt).join(', ')})`;
      const r = measure(m, 'r', R);
      const plus = (a: number, s: string) =>
        a === 0 ? s : `${fmt(a)}${s.startsWith('-') ? '' : '+'}${s}`;
      const comp: Record<Axis, string> = { x: '', y: '', z: '' };
      comp[u] = plus(c[ORDER_INDEX[u]]!, `${r}\\cos t`);
      comp[v] = plus(c[ORDER_INDEX[v]]!, `${r}\\sin t`);
      comp[h] = fmt(c[ORDER_INDEX[h]]!);
      return rows([`\\left(${comp.x},${comp.y},${comp.z}\\right)`]);
    }
    case 'vortex': {
      values.axis = axis;
      const comp: Record<Axis, string> = { x: '0', y: '0', z: '0' };
      comp[u] = `-${v}`;
      comp[v] = u;
      return rows([`${fieldName(m)}=\\left(${comp.x},${comp.y},${comp.z}\\right)`]);
    }
    case 'source':
      return rows([`${fieldName(m)}=\\left(x,y,z\\right)`]);
    case 'sink':
      return rows([`${fieldName(m)}=\\left(-x,-y,-z\\right)`]);
    case 'formula':
      return null;
  }
}

const ORDER_INDEX: Record<Axis, number> = { x: 0, y: 1, z: 2 };

function numberIn(text: string, re: RegExp): number | null {
  const m = re.exec(text);
  return m ? Number(m[1]!.replace(',', '.')) : null;
}

/** Boş vektör alanı adı: F, G, H, … */
function fieldName(m: Measures): string {
  for (const n of ['F', 'G', 'H', 'E', 'B', 'V', 'W']) if (!m.taken.has(n)) return n;
  return `F_${m.taken.size}`;
}

/** Sözle yazılmış formül sözcükleri → işaretler (uzun kalıp önce). */
const WORDS: [RegExp, string][] = [
  [/kare ?kök(?:ü)?|square root of|square root|wurzel aus|quadratwurzel aus|wurzel/g, ' sqrt '],
  [/is equal to|ist gleich|eşittir|equals|gleich|eşit/g, ' = '],
  [/divided by|geteilt durch|bölü|durch|over/g, ' / '],
  [/to the power of|üzeri|üssü|hoch/g, ' ^ '],
  [/squared|kare|quadrat/g, ' ^2 '],
  [/cubed|küp/g, ' ^3 '],
  [/artı|plus/g, ' + '],
  [/eksi|minus/g, ' - '],
  [/çarpı|times|mal/g, ' * '],
  [/kosinüs|cosine|kosinus|cosinus/g, ' cos '],
  [/sinüs|sine|sinus/g, ' sin '],
  [/tanjant|tangent|tangens/g, ' tan '],
  [/üstel|exponential/g, ' exp '],
  [/doğal logaritma|natural log(?:arithm)?|logarithmus|logaritma/g, ' ln '],
  [/mutlak değer(?:i)?|absolute value of|betrag von/g, ' abs '],
];

const FUNCS = new Set(['sin', 'cos', 'tan', 'exp', 'ln', 'sqrt', 'abs', 'pi']);

/**
 * Sözle ya da düz yazılmış formül. Matematik dışı sözcükler atılır; sonuç `isValid` ile
 * denetlenir (ayrıştırıcı bu modülün dışında, döngüsel bağımlılık olmasın).
 */
function formula(text: string, isValid: (latex: string) => boolean): Suggestion | null {
  let s = ` ${text} `;
  for (const [re, rep] of WORDS)
    s = s.replace(new RegExp(`(?<![\\p{L}])(?:${re.source})\\p{L}*`, 'gu'), rep);
  for (const [w, n] of Object.entries(NUMBER_WORDS))
    if (w !== 'bir' && w !== 'on' && w !== 'null' && w !== 'one')
      s = s.replace(new RegExp(`(?<![\\p{L}])${w}(?![\\p{L}])`, 'gu'), ` ${n} `);
  // Belirteçler: sayı, tek harf değişken, işleç, parantez, bilinen fonksiyon
  const tokens = s.match(/\d+(?:\.\d+)?|[a-zçğıöşü]+|[=+\-*/^()]/gu) ?? [];
  const kept: string[] = [];
  for (const tok of tokens) {
    if (/^\d/.test(tok) || /^[=+\-*/^()]$/.test(tok)) kept.push(tok);
    else if (/^[xyztuv]$/.test(tok)) kept.push(tok);
    else if (FUNCS.has(tok)) kept.push(tok);
  }
  // Baştaki/sondaki işleçleri ve '=' içermeyen kısa artıkları ayıkla
  while (kept.length && /^[=+*/^)]$/.test(kept[0]!)) kept.shift();
  while (kept.length && /^[=+\-*/^(]$/.test(kept.at(-1)!)) kept.pop();
  if (!kept.some((t) => /^[xyz]$/.test(t))) return null;
  let latex = '';
  for (let i = 0; i < kept.length; i++) {
    const tok = kept[i]!;
    if (tok === 'sqrt') {
      // Kök: ardından parantez gelirse o, yoksa '=' ya da sona kadar
      if (kept[i + 1] === '(') {
        let depth = 0;
        let j = i + 1;
        for (; j < kept.length; j++) {
          if (kept[j] === '(') depth++;
          if (kept[j] === ')' && --depth === 0) break;
        }
        latex += `\\sqrt{${kept.slice(i + 2, j).join('')}}`;
        i = j;
      } else {
        let j = i + 1;
        while (j < kept.length && kept[j] !== '=') j++;
        latex += `\\sqrt{${kept.slice(i + 1, j).join('')}}`;
        i = j - 1;
      }
    } else if (tok === 'pi') latex += '\\pi ';
    else if (FUNCS.has(tok)) latex += `\\${tok} `;
    else if (tok === '*') latex += '\\cdot ';
    else latex += tok;
  }
  latex = latex.replace(/\s+/g, ' ').trim();
  if (!latex.includes('=')) latex = `z=${latex}`;
  return isValid(latex) ? { shape: 'formula', rows: [latex], values: { formula: latex } } : null;
}

/**
 * Metni yoruma çevirir; anlaşılmazsa null. `taken`: listede kullanılan adlar (parametre ve
 * alan adları çakışmasın). `isValid`: formül satırının çizilebilir olup olmadığı.
 */
export function interpret(
  text: string,
  isValid: (latex: string) => boolean,
  taken: ReadonlySet<string> = new Set(),
): Suggestion | null {
  const t = normalize(text);
  if (!t) return null;
  const m: Measures = { slider: SLIDER.test(t), taken: new Set(taken), params: [] };
  for (const [shape, re] of SHAPES) {
    if (!re.test(t)) continue;
    const s = shapeSuggestion(shape, t, text, m);
    if (s) return s;
  }
  return formula(t, isValid);
}
