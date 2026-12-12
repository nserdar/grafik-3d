/**
 * y aralığı: sonlu değerlerden, sıfırı içerecek biçimde. `robust` ise uçtaki %2'lik dilimler
 * atılır (κ → 0 yakınında τ'nun sıçraması ekseni ezmesin); aralık dışı noktalar kesilir.
 */
export function plotRange(values: readonly number[], robust = false): [number, number] {
  const finite = values.filter(Number.isFinite).sort((a, b) => a - b);
  if (finite.length === 0) return [-1, 1];
  const at = (q: number) => finite[Math.min(finite.length - 1, Math.floor(q * finite.length))]!;
  const lo = Math.min(robust ? at(0.02) : finite[0]!, 0);
  const hi = Math.max(robust ? at(0.98) : finite[finite.length - 1]!, 0);
  if (hi - lo < 1e-9) return [lo - 1, hi + 1];
  const pad = robust ? 0.05 * (hi - lo) : 0;
  return [lo - pad, hi + pad];
}
