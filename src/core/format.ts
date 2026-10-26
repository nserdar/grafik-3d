/** Sayıyı en fazla `decimals` ondalıkla, gereksiz sıfırlar olmadan yazar: 1.50 → "1.5", -0 → "0". */
export function formatNumber(v: number, decimals: number): string {
  const s = v.toFixed(decimals);
  const trimmed = s.includes('.') ? s.replace(/\.?0+$/, '') : s;
  return trimmed === '-0' ? '0' : trimmed;
}
