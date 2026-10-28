import type { FunctionNode, MathNode, OperatorNode, SymbolNode } from 'mathjs';
import type { Entry } from './classify.ts';
import { compile, type Params } from './compile.ts';
import { ParseIssue } from './issues.ts';

/**
 * Koordinat çerçeveleri (robotik): 4 × 4 homojen dönüşümler T = [R p; 0 1].
 *
 * Satırda yazılabilenler: matris değişmezi (4 × 4, 3 × 4 ya da yalnızca dönme 3 × 3),
 * rotx/roty/rotz(θ), trans(x, y, z), başka çerçeve adları, çarpım (bileşke), T^{-1}, sayıyla
 * çarpım ve toplam (ör. doğrusal karışım (1 − s)A + sB, slerp ile karşılaştırmak için) ve
 * quat(w, x, y, z) (normalleştirilir), rotaxis(x, y, z, θ) (eksen-açı) ve
 * slerp(A, B, s): dönme kuaterniyon küresel aradeğerlemesiyle, öteleme doğrusal — matris
 * elemanları doğrusal karıştırılmaz (karıştırılırsa R dik olmaktan çıkar, eksenler kısalır).
 */
export type Mat4 = readonly number[];

export const FRAME_FUNCTIONS = [
  'rotx',
  'roty',
  'rotz',
  'trans',
  'slerp',
  'quat',
  'rotaxis',
] as const;

export const IDENTITY: Mat4 = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];

export function multiply(a: Mat4, b: Mat4): Mat4 {
  const out = new Array<number>(16).fill(0);
  for (let i = 0; i < 4; i++)
    for (let j = 0; j < 4; j++) {
      let s = 0;
      for (let k = 0; k < 4; k++) s += a[4 * i + k]! * b[4 * k + j]!;
      out[4 * i + j] = s;
    }
  return out;
}

export function rotation(axis: 'x' | 'y' | 'z', theta: number): Mat4 {
  const c = Math.cos(theta);
  const s = Math.sin(theta);
  switch (axis) {
    case 'x':
      return [1, 0, 0, 0, 0, c, -s, 0, 0, s, c, 0, 0, 0, 0, 1];
    case 'y':
      return [c, 0, s, 0, 0, 1, 0, 0, -s, 0, c, 0, 0, 0, 0, 1];
    case 'z':
      return [c, -s, 0, 0, s, c, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
  }
}

export function translation(x: number, y: number, z: number): Mat4 {
  return [1, 0, 0, x, 0, 1, 0, y, 0, 0, 1, z, 0, 0, 0, 1];
}

/** Genel 4 × 4 ters (Gauss–Jordan, kısmi pivot); tekilse null. */
export function inverse(m: Mat4): Mat4 | null {
  const a = [...m];
  const inv = [...IDENTITY];
  for (let col = 0; col < 4; col++) {
    let pivot = col;
    for (let r = col + 1; r < 4; r++)
      if (Math.abs(a[4 * r + col]!) > Math.abs(a[4 * pivot + col]!)) pivot = r;
    if (Math.abs(a[4 * pivot + col]!) < 1e-12) return null;
    for (const arr of [a, inv])
      for (let k = 0; k < 4; k++) {
        const t = arr[4 * col + k]!;
        arr[4 * col + k] = arr[4 * pivot + k]!;
        arr[4 * pivot + k] = t;
      }
    const d = a[4 * col + col]!;
    for (let k = 0; k < 4; k++) {
      a[4 * col + k]! /= d;
      inv[4 * col + k]! /= d;
    }
    for (let r = 0; r < 4; r++) {
      if (r === col) continue;
      const f = a[4 * r + col]!;
      if (f === 0) continue;
      for (let k = 0; k < 4; k++) {
        a[4 * r + k]! -= f * a[4 * col + k]!;
        inv[4 * r + k]! -= f * inv[4 * col + k]!;
      }
    }
  }
  return inv;
}

export type Quaternion = readonly [w: number, x: number, y: number, z: number];

/** Dönme matrisinden birim kuaterniyon (Shepperd: en büyük köşegen terimden, kararlı). */
export function quaternionOf(m: Mat4): Quaternion {
  const r = (i: number, j: number) => m[4 * i + j]!;
  const tr = r(0, 0) + r(1, 1) + r(2, 2);
  let q: [number, number, number, number];
  if (tr > 0) {
    const s = 2 * Math.sqrt(1 + tr);
    q = [s / 4, (r(2, 1) - r(1, 2)) / s, (r(0, 2) - r(2, 0)) / s, (r(1, 0) - r(0, 1)) / s];
  } else if (r(0, 0) > r(1, 1) && r(0, 0) > r(2, 2)) {
    const s = 2 * Math.sqrt(1 + r(0, 0) - r(1, 1) - r(2, 2));
    q = [(r(2, 1) - r(1, 2)) / s, s / 4, (r(0, 1) + r(1, 0)) / s, (r(0, 2) + r(2, 0)) / s];
  } else if (r(1, 1) > r(2, 2)) {
    const s = 2 * Math.sqrt(1 + r(1, 1) - r(0, 0) - r(2, 2));
    q = [(r(0, 2) - r(2, 0)) / s, (r(0, 1) + r(1, 0)) / s, s / 4, (r(1, 2) + r(2, 1)) / s];
  } else {
    const s = 2 * Math.sqrt(1 + r(2, 2) - r(0, 0) - r(1, 1));
    q = [(r(1, 0) - r(0, 1)) / s, (r(0, 2) + r(2, 0)) / s, (r(1, 2) + r(2, 1)) / s, s / 4];
  }
  const n = Math.hypot(...q);
  return q.map((c) => c / n) as unknown as Quaternion;
}

/** Birim kuaterniyon ve konumdan çerçeve. */
export function frameOf([w, x, y, z]: Quaternion, p: readonly [number, number, number]): Mat4 {
  return [
    1 - 2 * (y * y + z * z),
    2 * (x * y - w * z),
    2 * (x * z + w * y),
    p[0],
    2 * (x * y + w * z),
    1 - 2 * (x * x + z * z),
    2 * (y * z - w * x),
    p[1],
    2 * (x * z - w * y),
    2 * (y * z + w * x),
    1 - 2 * (x * x + y * y),
    p[2],
    0,
    0,
    0,
    1,
  ];
}

/** Kuaterniyon küresel aradeğerlemesi; kısa yol (q ile −q aynı dönme). */
export function slerpQuaternion(a: Quaternion, b: Quaternion, s: number): Quaternion {
  let d = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3];
  let bb = b;
  if (d < 0) {
    d = -d;
    bb = b.map((c) => -c) as unknown as Quaternion;
  }
  let ka: number;
  let kb: number;
  if (d > 0.9995) {
    // Neredeyse aynı: doğrusal + normalleştirme (sin Ω ≈ 0 bölmesinden kaçın)
    ka = 1 - s;
    kb = s;
  } else {
    const omega = Math.acos(Math.min(1, d));
    const sin = Math.sin(omega);
    ka = Math.sin((1 - s) * omega) / sin;
    kb = Math.sin(s * omega) / sin;
  }
  const q = a.map((c, i) => ka * c + kb * bb[i]!);
  const n = Math.hypot(...q);
  return q.map((c) => c / n) as unknown as Quaternion;
}

/** slerp(A, B, s): dönme kuaterniyonla küresel, konum doğrusal. */
export function slerpFrame(a: Mat4, b: Mat4, s: number): Mat4 {
  const q = slerpQuaternion(quaternionOf(a), quaternionOf(b), s);
  const p = [3, 7, 11].map((i) => (1 - s) * a[i]! + s * b[i]!) as [number, number, number];
  return frameOf(q, p);
}

/** Dönme kısmının dönme açısı (0…π). */
export function rotationAngle(m: Mat4): number {
  const tr = m[0]! + m[5]! + m[10]!;
  return Math.acos(Math.max(-1, Math.min(1, (tr - 1) / 2)));
}

/** Katı dönüşüm denetimi: max |RᵀR − I|, det R ve alt satırın (0 0 0 1)'den sapması. */
export function frameCheck(m: Mat4): { orthoError: number; det: number; rowError: number } {
  const r = (i: number, j: number) => m[4 * i + j]!;
  let orthoError = 0;
  for (let i = 0; i < 3; i++)
    for (let j = 0; j < 3; j++) {
      let s = 0;
      for (let k = 0; k < 3; k++) s += r(k, i) * r(k, j);
      orthoError = Math.max(orthoError, Math.abs(s - (i === j ? 1 : 0)));
    }
  const det =
    r(0, 0) * (r(1, 1) * r(2, 2) - r(1, 2) * r(2, 1)) -
    r(0, 1) * (r(1, 0) * r(2, 2) - r(1, 2) * r(2, 0)) +
    r(0, 2) * (r(1, 0) * r(2, 1) - r(1, 1) * r(2, 0));
  const rowError = Math.max(
    Math.abs(r(3, 0)),
    Math.abs(r(3, 1)),
    Math.abs(r(3, 2)),
    Math.abs(r(3, 3) - 1),
  );
  return { orthoError, det, rowError };
}

/** Katı dönüşüm sayılır mı (ortonormal, det = +1, alt satır 0 0 0 1)? */
export function isRigid(m: Mat4, tolerance = 1e-6): boolean {
  const c = frameCheck(m);
  return c.orthoError < tolerance && Math.abs(c.det - 1) < tolerance && c.rowError < tolerance;
}

// ——— Metin ———

const FRAME_CALL = new RegExp(`(?:${FRAME_FUNCTIONS.join('|')})\\s*\\(`);

/**
 * MathLive pmatrix'i iç içe demet "((a,b,c),(d,e,f),…)" olarak verir: köşeli matris
 * değişmezine "[[a,b,c],[d,e,f],…]" çevrilir (satırlar 3 ya da 4, sütunlar 3 ya da 4).
 */
export function matrixLiterals(text: string): string {
  let out = '';
  let i = 0;
  while (i < text.length) {
    if (text[i] === '(') {
      const end = matching(text, i);
      if (end > 0) {
        const rows = matrixRows(text.slice(i + 1, end));
        if (rows) {
          // "T_2[[…]]" math.js'te dizin erişimi olur: önünde ad ya da ifade varsa açık çarpım
          if (/[\w)\]]\s*$/.test(out)) out += '*';
          out += `[${rows.map((r) => `[${r.join(',')}]`).join(',')}]`;
          i = end + 1;
          continue;
        }
      }
    }
    out += text[i];
    i++;
  }
  return out;
}

function matching(text: string, open: number): number {
  let depth = 0;
  for (let k = open; k < text.length; k++) {
    if (text[k] === '(') depth++;
    else if (text[k] === ')' && --depth === 0) return k;
  }
  return -1;
}

function splitTop(s: string): string[] {
  const parts: string[] = [];
  let depth = 0;
  let start = 0;
  for (let k = 0; k < s.length; k++) {
    const c = s[k];
    if (c === '(' || c === '[') depth++;
    else if (c === ')' || c === ']') depth--;
    else if (c === ',' && depth === 0) {
      parts.push(s.slice(start, k));
      start = k + 1;
    }
  }
  parts.push(s.slice(start));
  return parts.map((p) => p.trim());
}

function matrixRows(inner: string): string[][] | null {
  const parts = splitTop(inner);
  if (parts.length < 3 || parts.length > 4) return null;
  const rows: string[][] = [];
  for (const p of parts) {
    if (!p.startsWith('(') || matching(p, 0) !== p.length - 1) return null;
    const cells = splitTop(p.slice(1, -1));
    if (cells.length < 3 || cells.length > 4 || cells.some((c) => !c)) return null;
    rows.push(cells.map(matrixLiterals));
  }
  return rows.every((r) => r.length === rows[0]!.length) ? rows : null;
}

/** Satır bir çerçeve ifadesi mi (çerçeve fonksiyonu ya da matris değişmezi içeriyor)? */
export function looksLikeFrame(text: string): boolean {
  return FRAME_CALL.test(text) || matrixLiterals(text).includes('[[');
}

// ——— Değerlendirme ———

type Value = number | Mat4;

/**
 * Çerçeve ifadesini hesaplar: `frames` adlı çerçeveler, `values` sayı parametreleri.
 * Sonuç matris değilse (yalnızca sayı) ya da tanımsızsa ParseIssue fırlatır.
 */
export function evaluateFrame(
  node: MathNode,
  values: Params,
  frames: Readonly<Record<string, Mat4>>,
): Mat4 {
  const v = evaluate(node, values, frames);
  if (typeof v === 'number') throw new ParseIssue('frame-not-matrix');
  if (!v.every(Number.isFinite)) throw new ParseIssue('invalid-value', 'frame');
  return v;
}

function hasFrame(node: MathNode, frames: Readonly<Record<string, Mat4>>): boolean {
  let found = false;
  node.traverse((n) => {
    if (n.type === 'ArrayNode') found = true;
    else if (n.type === 'SymbolNode' && (n as SymbolNode).name in frames) found = true;
    else if (
      n.type === 'FunctionNode' &&
      (FRAME_FUNCTIONS as readonly string[]).includes((n as FunctionNode).fn.name)
    )
      found = true;
  });
  return found;
}

function evaluate(node: MathNode, values: Params, frames: Readonly<Record<string, Mat4>>): Value {
  if (!hasFrame(node, frames)) return compile(node, [])(values);
  const rec = (n: MathNode) => evaluate(n, values, frames);
  switch (node.type) {
    case 'SymbolNode':
      return frames[(node as SymbolNode).name]!;
    case 'ParenthesisNode':
      return rec((node as unknown as { content: MathNode }).content);
    case 'ArrayNode':
      return matrixFrom(node, values);
    case 'FunctionNode': {
      const fn = node as FunctionNode;
      const num = (i: number) => {
        const v = rec(fn.args[i]!);
        if (typeof v !== 'number') throw new ParseIssue('frame-argument', fn.fn.name);
        return v;
      };
      const mat = (i: number) => {
        const v = rec(fn.args[i]!);
        if (typeof v === 'number') throw new ParseIssue('frame-argument', fn.fn.name);
        return v;
      };
      switch (fn.fn.name) {
        case 'rotx':
          return rotation('x', num(0));
        case 'roty':
          return rotation('y', num(0));
        case 'rotz':
          return rotation('z', num(0));
        case 'trans':
          return translation(num(0), num(1), num(2));
        case 'slerp':
          return slerpFrame(mat(0), mat(1), num(2));
        case 'quat': {
          // Birim kuaterniyona normalleştirilir; sıfırda tanımsız
          const q = [num(0), num(1), num(2), num(3)];
          const n = Math.hypot(...q);
          if (n === 0) throw new ParseIssue('invalid-value', 'quat');
          return frameOf(q.map((c) => c / n) as unknown as Quaternion, [0, 0, 0]);
        }
        case 'rotaxis': {
          // Rodrigues: (x, y, z) ekseni çevresinde θ
          const k = [num(0), num(1), num(2)];
          const n = Math.hypot(...k);
          if (n === 0) throw new ParseIssue('invalid-value', 'rotaxis');
          const s = Math.sin(num(3) / 2) / n;
          const q = [Math.cos(num(3) / 2), k[0]! * s, k[1]! * s, k[2]! * s];
          return frameOf(q as unknown as Quaternion, [0, 0, 0]);
        }
      }
      throw new ParseIssue('unsupported', fn.fn.name);
    }
    case 'OperatorNode': {
      const op = node as OperatorNode;
      const args = op.args.map(rec);
      const [a, b] = args;
      switch (op.fn) {
        case 'unaryPlus':
          return a!;
        case 'unaryMinus':
          return scale(a!, -1);
        case 'multiply':
          if (typeof a === 'number') return scale(b!, a);
          if (typeof b === 'number') return scale(a!, b);
          return multiply(a!, b!);
        case 'divide':
          if (typeof b !== 'number') throw new ParseIssue('frame-argument', '/');
          return scale(a!, 1 / b);
        case 'add':
        case 'subtract': {
          if (typeof a === 'number' || typeof b === 'number')
            throw new ParseIssue('frame-argument', op.op);
          const k = op.fn === 'add' ? 1 : -1;
          return a!.map((x, i) => x + k * b![i]!);
        }
        case 'pow': {
          if (typeof a === 'number' || typeof b !== 'number' || !Number.isInteger(b))
            throw new ParseIssue('frame-argument', '^');
          let base = a!;
          if (b < 0) {
            const inv = inverse(base);
            if (!inv) throw new ParseIssue('invalid-value', 'frame');
            base = inv;
          }
          let out: Mat4 = IDENTITY;
          for (let k = 0; k < Math.abs(b); k++) out = multiply(out, base);
          return out;
        }
      }
      throw new ParseIssue('unsupported', op.fn);
    }
  }
  throw new ParseIssue('unsupported', node.type);
}

function scale(v: Value, k: number): Value {
  return typeof v === 'number' ? v * k : v.map((x) => x * k);
}

/** [[…]] değişmezi: 3 × 3 (dönme), 3 × 4 (alt satır 0 0 0 1) ya da 4 × 4. */
function matrixFrom(node: MathNode, values: Params): Mat4 {
  const rows = (node as unknown as { items: MathNode[] }).items.map((r) => {
    if (r.type !== 'ArrayNode') throw new ParseIssue('frame-matrix-size');
    return (r as unknown as { items: MathNode[] }).items.map((c) => compile(c, [])(values));
  });
  const n = rows.length;
  const m = rows[0]!.length;
  if (rows.some((r) => r.length !== m) || n < 3 || n > 4 || m < 3 || m > 4 || (n === 4 && m === 3))
    throw new ParseIssue('frame-matrix-size', `${n}×${m}`);
  const out = [...IDENTITY];
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) out[4 * i + j] = rows[i]![j]!;
  return out;
}

// ——— Liste düzeyi ———

/**
 * "T₃ = T₁ T₂" ya da "T = A^{-1}" gibi yalnızca çerçeve adlarından oluşan satırlar sınıflandırmada
 * parametre görünür (satır tek başına okunurken T₁'in çerçeve olduğu bilinmez). Listede bir
 * çerçeve adına bağlı parametreler çerçeveye çevrilir (zincirleme: T₄ = T₃ T₁ de).
 */
export function promoteFrames<R extends { id: string; entry: Entry }>(rows: readonly R[]): R[] {
  const names = new Set<string>();
  for (const r of rows)
    if ((r.entry.kind === 'frame' || r.entry.kind === 'robot') && r.entry.name)
      names.add(r.entry.name);
  if (names.size === 0) return [...rows];
  const out = [...rows];
  let changed = true;
  while (changed) {
    changed = false;
    out.forEach((r, i) => {
      const e = r.entry;
      if (e.kind !== 'parameter' || !e.deps.some((d) => names.has(d))) return;
      out[i] = { ...r, entry: { kind: 'frame', name: e.name, expr: e.expr, deps: e.deps } };
      names.add(e.name);
      changed = true;
    });
  }
  return out;
}
