import { create } from 'zustand';
import { compile, type Params } from '../core/compile.ts';
import { chain, type DhRow, type DhSettings, type DhValues } from '../core/dh.ts';
import { parseDhCell } from './analyze.ts';
import { cellSymbol } from './robotJoints.ts';

/** Tablo denetiminde T₀ₙ eşitlik eşiği (eleman başına). */
const MATCH = 1e-6;
/** Uç tahmininde kabul: kol boyunun %2'si. */
const TIP_TOLERANCE = 0.02;
/** Denetim duruşları: sabit, genel konumlu açılar (tekil duruşta yanlış tablo geçmesin). */
const SAMPLES = [0.73, -1.21, 2.05, 0.37, -2.6, 1.49, -0.58, 1.87, -0.94, 0.21, 1.13];
const CHECKS = 6;

/** Satırları verilen parametrelerle hesaplar; bozuk ya da tanımsız hücrede null. */
export function evaluateRows(rows: readonly DhRow[], params: Params): DhValues[] | null {
  try {
    const cell = (l: string) => compile(parseDhCell(l), [])(params);
    const out = rows.map((r) => ({
      theta: cell(r.theta),
      d: cell(r.d),
      a: cell(r.a),
      alpha: cell(r.alpha),
      convention: r.convention,
    }));
    return out.every((r) => [r.theta, r.d, r.a, r.alpha].every(Number.isFinite)) ? out : null;
  } catch {
    return null;
  }
}

/** Tablonun eklem değişkeni adları (sırayla, tekrarsız). */
export function jointNames(rows: readonly DhRow[]): string[] {
  const names = new Set<string>();
  for (const r of rows) {
    if (r.joint === 'F') continue;
    const name = cellSymbol(r.joint === 'R' ? r.theta : r.d);
    if (name) names.add(name);
  }
  return [...names];
}

export type TableVerdict =
  | { status: 'match'; diff: number }
  /** Uç noktası tutuyor, yönelim farklı (örn. son satırın α'sı). */
  | { status: 'position'; diff: number }
  | { status: 'wrong'; diff: number }
  | { status: 'invalid' };

/**
 * Öğrenci tablosu hedefle aynı robot mu? Çerçeveler farklı atanmış olabilir: ölçüt ara çerçeveler
 * değil T₀ₙ'dir, birkaç genel duruşta karşılaştırılır (tek duruşta rastlantı geçmesin).
 */
export function checkTable(
  student: readonly DhRow[],
  answer: readonly DhRow[],
  params: Params,
): TableVerdict {
  const names = jointNames(answer);
  let diff = 0;
  let position = 0;
  for (let k = 0; k < CHECKS; k++) {
    const p: Record<string, number> = { ...params };
    names.forEach((n, i) => {
      p[n] = SAMPLES[(3 * k + i) % SAMPLES.length]!;
    });
    const a = evaluateRows(answer, p);
    const b = evaluateRows(student, p);
    if (!a || !b) return { status: 'invalid' };
    const Ta = chain(a).at(-1)!;
    const Tb = chain(b).at(-1)!;
    Ta.forEach((x, i) => {
      const d = Math.abs(x - Tb[i]!);
      diff = Math.max(diff, d);
      if (i === 3 || i === 7 || i === 11) position = Math.max(position, d);
    });
  }
  if (diff < MATCH) return { status: 'match', diff };
  return { status: position < MATCH ? 'position' : 'wrong', diff };
}

/** Uç tahmini: uzaklık ve kabul eşiği (kol boyuna göre). */
export function checkTip(
  guess: readonly [number, number, number],
  rows: readonly DhValues[],
): { error: number; tolerance: number; ok: boolean; tip: [number, number, number] } {
  const T = chain(rows).at(-1)!;
  const tip: [number, number, number] = [T[3]!, T[7]!, T[11]!];
  const error = Math.hypot(guess[0] - tip[0], guess[1] - tip[1], guess[2] - tip[2]);
  const size = rows.reduce((s, r) => s + Math.abs(r.a) + Math.abs(r.d), 0);
  const tolerance = TIP_TOLERANCE * (size || 1);
  return { error, tolerance, ok: error <= tolerance, tip };
}

/** Şimdiki tablodan alıştırma kurar; `table`da öğrenciye yalnızca eklem satırları boş kalır. */
export function createExercise(dh: DhSettings, kind: 'table' | 'tip'): DhSettings {
  const answer = dh.rows;
  const rows =
    kind === 'tip'
      ? answer
      : answer
          .filter((r) => r.joint !== 'F')
          .map((r) => ({
            theta: r.joint === 'R' ? r.theta : '0',
            d: r.joint === 'P' ? r.d : '0',
            a: '0',
            alpha: '0',
            joint: r.joint,
            convention: 'std' as const,
          }));
  // Cevabı ele veren yardımcılar kapanır
  return { rows, trace: false, exercise: { kind, answer } };
}

/** Alıştırmayı kaldırır: tablo cevaba döner. */
export function removeExercise(dh: DhSettings): DhSettings {
  const next = { ...dh, rows: dh.exercise?.answer ?? dh.rows };
  delete next.exercise;
  return next;
}

/** Oturumluk durum (paylaşılmaz): gösterildi mi, son tahmin. */
export const useExercise = create<{
  revealed: Record<string, true>;
  guess: Record<string, [number, number, number]>;
  setRevealed: (id: string, on: boolean) => void;
  setGuess: (id: string, guess: [number, number, number] | null) => void;
}>((set) => ({
  revealed: {},
  guess: {},
  setRevealed: (id, on) =>
    set((s) => {
      const revealed = { ...s.revealed };
      if (on) revealed[id] = true;
      else delete revealed[id];
      return { revealed };
    }),
  setGuess: (id, guess) =>
    set((s) => {
      const next = { ...s.guess };
      if (guess) next[id] = guess;
      else delete next[id];
      return { guess: next };
    }),
}));
