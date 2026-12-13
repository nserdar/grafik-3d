import type { IntegralResult } from '../geometry/integralJob.ts';

type Sweep = NonNullable<IntegralResult['sweep']>;

/** Eşit aralıklı örneklerde doğrusal aradeğer; aralık dışında uç değer. */
export function sampleAt(s: Sweep, key: 'flux' | 'emf', T: number): number {
  const n = s.at.length;
  const t0 = s.at[0]!;
  const h = (s.at[n - 1]! - t0) / (n - 1);
  const f = Math.min(n - 1, Math.max(0, (T - t0) / h));
  const i = Math.min(n - 2, Math.floor(f));
  const w = f - i;
  return s[key][i]! * (1 - w) + s[key][i + 1]! * w;
}

/** ε'nin işaretinden Lenz yönü: +1 sınır yönünde, −1 ters, 0 akım yok. */
export function lenzSign(s: Sweep, emf: number): -1 | 0 | 1 {
  const scale = Math.max(...s.emf.filter(Number.isFinite).map(Math.abs), 1e-12);
  return Math.abs(emf) < 1e-3 * scale ? 0 : emf > 0 ? 1 : -1;
}
