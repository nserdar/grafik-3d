/**
 * Satırdaki adın sahnede okunan biçimi: Yunan harf adları sembole (alpha → α), alt indis
 * rakamları Unicode alt simgeye (T_1 → T₁, q_{12} → q₁₂). Rakam olmayan alt indis olduğu gibi
 * "_" ile kalır (alt simge harfleri Unicode'da eksik).
 */
const GREEK: Record<string, string> = {
  alpha: 'α',
  beta: 'β',
  gamma: 'γ',
  delta: 'δ',
  epsilon: 'ε',
  zeta: 'ζ',
  eta: 'η',
  theta: 'θ',
  iota: 'ι',
  kappa: 'κ',
  lambda: 'λ',
  mu: 'μ',
  nu: 'ν',
  xi: 'ξ',
  rho: 'ρ',
  sigma: 'σ',
  tau: 'τ',
  upsilon: 'υ',
  phi: 'φ',
  chi: 'χ',
  psi: 'ψ',
  omega: 'ω',
  Gamma: 'Γ',
  Delta: 'Δ',
  Theta: 'Θ',
  Lambda: 'Λ',
  Xi: 'Ξ',
  Pi: 'Π',
  Sigma: 'Σ',
  Phi: 'Φ',
  Psi: 'Ψ',
  Omega: 'Ω',
};

const SUBSCRIPT = '₀₁₂₃₄₅₆₇₈₉';

export function displayName(name: string): string {
  const at = name.indexOf('_');
  const base = at < 0 ? name : name.slice(0, at);
  const sub = at < 0 ? '' : name.slice(at + 1).replace(/^\{(.*)\}$/, '$1');
  const head = GREEK[base] ?? base;
  if (!sub) return head;
  return /^\d+$/.test(sub)
    ? head + [...sub].map((d) => SUBSCRIPT[Number(d)]).join('')
    : `${head}_${GREEK[sub] ?? sub}`;
}
