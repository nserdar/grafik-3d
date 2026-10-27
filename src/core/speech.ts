/**
 * Satırın metin biçimini ekran okuyucu için sadeleştirir: x^2 → x², pi → π, sqrt → √,
 * * → ·, <= → ≤. Okuyucular bu işaretleri doğal dilde seslendirir.
 */
const GREEK: Record<string, string> = {
  pi: 'π',
  theta: 'θ',
  phi: 'φ',
  rho: 'ρ',
  alpha: 'α',
  beta: 'β',
  gamma: 'γ',
  lambda: 'λ',
  omega: 'ω',
  tau: 'τ',
  sigma: 'σ',
  mu: 'μ',
};
const SUPERSCRIPT: Record<string, string> = { '2': '²', '3': '³', '4': '⁴' };

export function speakable(text: string): string {
  return text
    .replace(/\^\(?([234])\)?(?![\d.])/g, (_, d: string) => SUPERSCRIPT[d]!)
    .replace(/\*/g, ' · ')
    .replace(/<=/g, ' ≤ ')
    .replace(/>=/g, ' ≥ ')
    .replace(/\bsqrt\b/g, '√')
    .replace(/\b([a-z]+)\b/g, (w) => GREEK[w] ?? w)
    .replace(/\s*=\s*/g, ' = ')
    .replace(/\s+/g, ' ')
    .trim();
}
