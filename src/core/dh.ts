import type { TrajectorySettings } from './trajectory.ts';
import { IDENTITY, multiply, rotation, translation, type Mat4 } from './frames.ts';

/**
 * Denavit–Hartenberg tablosu. Her satır kendi konvansiyonunu taşır:
 *   standart (DH):      A_i = Rz(θ_i) · Tz(d_i) · Tx(a_i) · Rx(α_i)
 *   modifiye (Craig):   A_i = Rx(α_{i−1}) · Tx(a_{i−1}) · Rz(θ_i) · Tz(d_i)
 * Satırdaki α ve a, modifiyede Craig'in α_{i−1}, a_{i−1}'idir (aynı hücrelerde saklanır).
 * Hücreler ifadedir (parametre/kaydırıcı içerebilir). Eklem türü: döner (θ değişken),
 * prizmatik (d değişken) ya da sabit (dönüştürmede eklenen taban/takım satırı).
 */
export type DhConvention = 'std' | 'mdh';
export type JointType = 'R' | 'P' | 'F';

export interface DhRow {
  theta: string;
  d: string;
  a: string;
  alpha: string;
  joint: JointType;
  convention: DhConvention;
}

/**
 * Alıştırma: `table` öğrenci çerçeveleri atayıp kendi tablosunu yazar (`rows` onundur, `answer`
 * hedef); `tip` tablo ve q verilir, uç konumu tahmin edilir (robot gösterilene dek gizli).
 */
export interface DhExercise {
  kind: 'table' | 'tip';
  answer: DhRow[];
}

export interface DhSettings {
  rows: DhRow[];
  /** Uç efektörün izi (eklemler değiştikçe uç noktasının yolu). */
  trace: boolean;
  /** Jacobian okları: J_v (doğrusal) ya da J_ω (açısal); yoksa kapalı. */
  jacobian?: 'v' | 'w';
  /** Uçta elipsoit: hız ({Jq̇ : ‖q̇‖ ≤ 1}) ya da kuvvet ({f : ‖Jᵀf‖ ≤ 1}); yoksa kapalı. */
  ellipsoid?: 'velocity' | 'force';
  /** Monte Carlo çalışma alanı: örnek sayısı; yoksa kapalı. */
  workspace?: number;
  /** Noktadan noktaya eklem yörüngesi. */
  trajectory?: TrajectorySettings;
  /** "Tahmin et, sonra göster" alıştırması. */
  exercise?: DhExercise;
  /** Yerçekimi torku (statik tutma torku) ve uç yükü (kg); yoksa kapalı. */
  gravity?: { payload: number };
}

/** Uç yükü sınırı (kg). */
export const PAYLOAD_LIMIT = 1000;

/** Yeni satırın tablosu: düzlemsel 2R kol (q₁, q₂ kaydırıcıyla). */
export const DEFAULT_DH: DhSettings = {
  rows: [
    { theta: 'q_1', d: '0', a: '1', alpha: '0', joint: 'R', convention: 'std' },
    { theta: 'q_2', d: '0', a: '1', alpha: '0', joint: 'R', convention: 'std' },
  ],
  trace: false,
};

export const DH_LIMIT = 12;
/** Monte Carlo çalışma alanında seçilebilen örnek sayıları. */
export const WORKSPACE_COUNTS: readonly number[] = [5000, 20000, 50000];

/** Sayısal satır (hücreler hesaplanmış). */
export interface DhValues {
  theta: number;
  d: number;
  a: number;
  alpha: number;
  convention: DhConvention;
}

export function linkTransform(r: DhValues): Mat4 {
  const parts =
    r.convention === 'std'
      ? [
          rotation('z', r.theta),
          translation(0, 0, r.d),
          translation(r.a, 0, 0),
          rotation('x', r.alpha),
        ]
      : [
          rotation('x', r.alpha),
          translation(r.a, 0, 0),
          rotation('z', r.theta),
          translation(0, 0, r.d),
        ];
  return parts.reduce(multiply);
}

/** Taban (T₀₀ = I) ve her eklemden sonraki çerçeveler: [T₀₀, T₀₁, …, T₀ₙ]. */
export function chain(rows: readonly DhValues[], base: Mat4 = IDENTITY): Mat4[] {
  const out: Mat4[] = [base];
  for (const r of rows) out.push(multiply(out[out.length - 1]!, linkTransform(r)));
  return out;
}

/** İki dönüşümün en büyük eleman farkı (T₀ₙ eşitlik denetimi). */
export function maxDifference(a: Mat4, b: Mat4): number {
  return a.reduce((m, x, i) => Math.max(m, Math.abs(x - b[i]!)), 0);
}

// ——— Dönüştürücü ———

type Primitive = 'Rz' | 'Tz' | 'Tx' | 'Rx';

const ORDER: Record<DhConvention, readonly Primitive[]> = {
  std: ['Rz', 'Tz', 'Tx', 'Rx'],
  mdh: ['Rx', 'Tx', 'Rz', 'Tz'],
};

const FIELD: Record<Primitive, 'theta' | 'd' | 'a' | 'alpha'> = {
  Rz: 'theta',
  Tz: 'd',
  Tx: 'a',
  Rx: 'alpha',
};

interface Op {
  kind: Primitive;
  expr: string;
  /** Eklem değişkeni (döner satırın θ'sı, prizmatiğin d'si): taşıdığı eklem türü. */
  joint?: JointType;
}

/**
 * Tabloyu tek konvansiyona çevirir (karışık tablolar da). Her satır ilkel dönüşümler dizisine
 * açılır (Rz θ, Tz d, Tx a, Rx α — konvansiyonun sırasıyla); sıfır olanlar atılır ve dizi, sıra
 * bozulmadan hedefin kalıbına (DH: Rz Tz Tx Rx, MDH: Rx Tx Rz Tz) açgözlü yerleştirilir: sığmayan
 * ilkel yeni satır açar, boş yuvalar 0 olur. Çarpım sırası değişmediği için T₀ₙ aynen korunur;
 * gerektiğinde başta (MDH → DH: Rx α₀ Tx a₀) ya da sonda (DH → MDH: takım Tx aₙ Rx αₙ) sabit
 * satır çıkar. `isZero` hücrenin her zaman 0 olup olmadığını söyler (ör. "0", "0.0").
 */
export function convertTable(
  rows: readonly DhRow[],
  target: DhConvention,
  isZero: (expr: string) => boolean,
): DhRow[] {
  const ops: Op[] = [];
  for (const r of rows) {
    for (const kind of ORDER[r.convention]) {
      const expr = r[FIELD[kind]];
      const variable =
        (r.joint === 'R' && kind === 'Rz') || (r.joint === 'P' && kind === 'Tz')
          ? r.joint
          : undefined;
      if (!variable && isZero(expr)) continue;
      ops.push({ kind, expr, ...(variable ? { joint: variable } : {}) });
    }
  }
  const order = ORDER[target];
  const out: DhRow[] = [];
  let slot = order.length; // yeni satır açtır
  for (const op of ops) {
    const at = order.indexOf(op.kind);
    // Yuvası geçilmişse yeni satır; aynı türden ardışık ilkeller (Rz·Rz) de yeni satır açar
    // (toplamak sembolik iş olur).
    if (at < slot) {
      out.push({ theta: '0', d: '0', a: '0', alpha: '0', joint: 'F', convention: target });
    }
    const row = out[out.length - 1]!;
    row[FIELD[op.kind]] = op.expr;
    if (op.joint) row.joint = op.joint;
    slot = at + 1;
  }
  return out;
}

/** Tablonun tek bir konvansiyonu varsa o; karışıksa null. */
export function tableConvention(rows: readonly DhRow[]): DhConvention | null {
  const first = rows[0]?.convention;
  return first && rows.every((r) => r.convention === first) ? first : null;
}

// ——— Adım adım animasyon ———

export type DhCell = 'theta' | 'd' | 'a' | 'alpha';

/** Bir adım: satır ve o satırdaki ilkel dönüşüm (konvansiyonun sırasıyla). */
export interface DhStep {
  row: number;
  cell: DhCell;
  kind: Primitive;
}

/** Tablonun ilkel adımları: satır başına 4 (DH: θ → d → a → α, MDH: α → a → θ → d). */
export function dhSteps(conventions: readonly DhConvention[]): DhStep[] {
  return conventions.flatMap((c, row) =>
    ORDER[c].map((kind) => ({ row, cell: FIELD[kind], kind })),
  );
}

function primitive(kind: Primitive, v: number): Mat4 {
  switch (kind) {
    case 'Rz':
      return rotation('z', v);
    case 'Rx':
      return rotation('x', v);
    case 'Tz':
      return translation(0, 0, v);
    case 'Tx':
      return translation(v, 0, 0);
  }
}

/**
 * Adım adım zincir: t ∈ [0, 4n] sürekli ilerleme (tam kısım adım, kesir o adımın oranı; dönme
 * açısı ve öteleme oranla). `done`: tamamlanan satırların çerçeveleri T₀₀…T₀ᵢ, `moving`:
 * hareketteki çerçeve T₀ᵢ · (satırın bitmiş ilkelleri) · ilkel(kesir · değer).
 */
export function partialChain(
  rows: readonly DhValues[],
  t: number,
): { done: Mat4[]; moving: Mat4; step: number; fraction: number } {
  const total = 4 * rows.length;
  const frames = chain(rows);
  if (total === 0) return { done: frames, moving: frames[0]!, step: 0, fraction: 0 };
  const clamped = Math.min(Math.max(t, 0), total);
  const step = Math.min(Math.floor(clamped), total - 1);
  const fraction = clamped - step;
  const row = Math.floor(step / 4);
  const k = step % 4;
  const r = rows[row]!;
  const kinds = ORDER[r.convention];
  let moving = frames[row]!;
  for (let j = 0; j < k; j++) moving = multiply(moving, primitive(kinds[j]!, r[FIELD[kinds[j]!]]));
  moving = multiply(moving, primitive(kinds[k]!, fraction * r[FIELD[kinds[k]!]]));
  return { done: frames.slice(0, row + 1), moving, step, fraction };
}
