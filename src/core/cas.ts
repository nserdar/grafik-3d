/**
 * Sembolik işlemler (CAS) isteği ve sonucunun uygulama tarafı: satırdan istek kurma, CE'nin
 * LaTeX çıktısını ayrıştırıcımızın okuduğu biçime çevirme ve sonuçtan yeni satır yazma.
 * Hesap worker/cas.worker.ts'te (CortexJS Compute Engine, ilk kullanımda yüklenir).
 */
import type { Entry } from './classify.ts';
import { toMathJson, type MathJson } from './mathjson.ts';

export const CAS_OPS = [
  'integrate',
  'derivative',
  'solve',
  'factor',
  'expand',
  'simplify',
] as const;
export type CasOp = (typeof CAS_OPS)[number];

export interface CasRequest {
  op: CasOp;
  /** solve için denklemin sol yanı (= 0); diğerlerinde ifade. */
  expr: MathJson;
  /** integrate, derivative, solve için değişken. */
  variable: string;
}

export type CasResult =
  { ok: true; latex: string[] } | { ok: false; reason: 'unsolved' | 'failed' | 'timeout' };

/** CAS'ın anlamlı olduğu satırlar: açık ve örtük yüzey. */
export type CasEntry = Extract<Entry, { kind: 'explicit' | 'implicit' }>;

export function casCapable(entry: Entry): entry is CasEntry {
  return entry.kind === 'explicit' || entry.kind === 'implicit';
}

/** Satırda kullanılabilen işlemler: örtük yüzeyde integral yok (f = 0'ın integrali anlamsız). */
export function casOps(entry: CasEntry): readonly CasOp[] {
  return entry.kind === 'implicit' ? CAS_OPS.filter((o) => o !== 'integrate') : CAS_OPS;
}

/** İstek; çevrilemeyen ifadede (parçalı, mantık) null. */
export function casRequest(entry: CasEntry, op: CasOp, variable: string): CasRequest | null {
  try {
    const expr = toMathJson(entry.expr);
    // Açık yüzeyde çözülecek denklem: eksen − f = 0
    const equation =
      op === 'solve' && entry.kind === 'explicit' ? ['Subtract', entry.axis, expr] : expr;
    return { op, expr: equation, variable };
  } catch {
    return null;
  }
}

/**
 * CE LaTeX'ini satır diline çevirir: \exponentialE → e, \times → \cdot. Sanal sayı içeren
 * (\imaginaryI) sonuç null: yüzeyler gerçel.
 */
export function cleanCasLatex(latex: string): string | null {
  if (/\\imaginaryI|\\mathrm\{i\}|ComplexInfinity|\\tilde\\infty/.test(latex)) return null;
  return latex
    .replace(/\\exponentialE/g, 'e')
    .replace(/\\times\s*/g, '\\cdot ')
    .replace(/\\mathrm\{([A-Za-z])\}/g, '$1')
    .trim();
}

/** Sonuçtan eklenecek satır: çözümde v = kök, açık yüzeyde eksen = sonuç, örtükte sonuç = 0. */
export function casRow(entry: CasEntry, op: CasOp, variable: string, latex: string): string {
  if (op === 'solve') return `${variable}=${latex}`;
  return entry.kind === 'explicit' ? `${entry.axis}=${latex}` : `${latex}=0`;
}
