import { formatNumber } from './format.ts';
import type { Mat4 } from './frames.ts';

/**
 * Dönme gösterimlerinden çerçeve satırının LaTeX'i (iki yönlü düzenleme: paneldeki bir gösterim
 * değişince satır bu kanonik biçimle yeniden yazılır). Konum korunur; sıfırsa trans yazılmaz.
 */
export type FrameForm = 'zyx' | 'zyz' | 'axis' | 'quat';

const DIGITS = 6;
const n = (v: number) => formatNumber(Math.abs(v) < 1e-12 ? 0 : v, DIGITS);
/** Açı: π'nin küçük paydalı bir katına yakınsa sembolik (π/2, −3π/4), değilse sayı. */
export function angleLatex(v: number): string {
  for (const q of [1, 2, 3, 4, 6, 8, 12]) {
    const p = Math.round((v * q) / Math.PI);
    if (Math.abs(v - (p * Math.PI) / q) > ANGLE_TOLERANCE) continue;
    if (p === 0) return '0';
    const g = gcd(Math.abs(p), q);
    const [num, den] = [p / g, q / g];
    const sign = num < 0 ? '-' : '';
    const top = Math.abs(num) === 1 ? '\\pi' : `${Math.abs(num)}\\pi`;
    return den === 1 ? `${sign}${top}` : `${sign}\\frac{${top}}{${den}}`;
  }
  return n(v);
}

/** Bu kadar yakınsa π katı sayılır (paneldeki derece alanı 2 ondalıklı). */
const ANGLE_TOLERANCE = 1e-6;

const gcd = (a: number, b: number): number => (b === 0 ? a : gcd(b, a % b));

/** Bağımsız değişkenler sayı (n) ya da hazır LaTeX (açılar) olabilir. */
const call = (name: string, args: (number | string)[]) =>
  `\\operatorname{${name}}\\left(${args.map((a) => (typeof a === 'string' ? a : n(a))).join(',')}\\right)`;

function translationPart(p: readonly [number, number, number]): string {
  return p.every((c) => Math.abs(c) < 1e-12) ? '' : call('trans', [...p]);
}

/** ZYX: [ψ, θ, φ], ZYZ: [φ, θ, ψ], eksen-açı: [x, y, z, θ], kuaterniyon: [w, x, y, z] (açılar radyan). */
export function formLatex(
  form: FrameForm,
  values: readonly number[],
  p: readonly [number, number, number],
): string {
  const v = values;
  const body =
    form === 'zyx'
      ? call('rotz', [angleLatex(v[0]!)]) +
        call('roty', [angleLatex(v[1]!)]) +
        call('rotx', [angleLatex(v[2]!)])
      : form === 'zyz'
        ? call('rotz', [angleLatex(v[0]!)]) +
          call('roty', [angleLatex(v[1]!)]) +
          call('rotz', [angleLatex(v[2]!)])
        : form === 'axis'
          ? call('rotaxis', [v[0]!, v[1]!, v[2]!, angleLatex(v[3]!)])
          : call('quat', [...v]);
  return translationPart(p) + body;
}

/** Matris değişmezi (4 × 4 pmatrix). */
export function matrixLatex(m: Mat4): string {
  const rows = [0, 1, 2, 3].map((i) => [0, 1, 2, 3].map((j) => n(m[4 * i + j]!)).join('&'));
  return `\\begin{pmatrix}${rows.join('\\\\')}\\end{pmatrix}`;
}
