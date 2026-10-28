import { formatNumber } from './format.ts';
import type { Mat4 } from './frames.ts';

/**
 * Dönme gösterimlerinden çerçeve satırının LaTeX'i (iki yönlü düzenleme: paneldeki bir gösterim
 * değişince satır bu kanonik biçimle yeniden yazılır). Konum korunur; sıfırsa trans yazılmaz.
 */
export type FrameForm = 'zyx' | 'zyz' | 'axis' | 'quat';

const DIGITS = 6;
const n = (v: number) => formatNumber(Math.abs(v) < 1e-12 ? 0 : v, DIGITS);
const call = (name: string, args: number[]) =>
  `\\operatorname{${name}}\\left(${args.map(n).join(',')}\\right)`;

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
      ? call('rotz', [v[0]!]) + call('roty', [v[1]!]) + call('rotx', [v[2]!])
      : form === 'zyz'
        ? call('rotz', [v[0]!]) + call('roty', [v[1]!]) + call('rotz', [v[2]!])
        : form === 'axis'
          ? call('rotaxis', [...v])
          : call('quat', [...v]);
  return translationPart(p) + body;
}

/** Matris değişmezi (4 × 4 pmatrix). */
export function matrixLatex(m: Mat4): string {
  const rows = [0, 1, 2, 3].map((i) => [0, 1, 2, 3].map((j) => n(m[4 * i + j]!)).join('&'));
  return `\\begin{pmatrix}${rows.join('\\\\')}\\end{pmatrix}`;
}
