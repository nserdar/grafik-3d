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

export interface DhSettings {
  rows: DhRow[];
}

/** Yeni satırın tablosu: düzlemsel 2R kol (q₁, q₂ kaydırıcıyla). */
export const DEFAULT_DH: DhSettings = {
  rows: [
    { theta: 'q_1', d: '0', a: '1', alpha: '0', joint: 'R', convention: 'std' },
    { theta: 'q_2', d: '0', a: '1', alpha: '0', joint: 'R', convention: 'std' },
  ],
};

export const DH_LIMIT = 12;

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
