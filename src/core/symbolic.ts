import type { MathNode } from 'mathjs';
import type { Entry } from './classify.ts';
import { math } from './math.ts';

/** Satırda vektör analizi işleci var mı (sembolik sonucu göstermeye değer mi)? */
export const usesVectorCalculus = (text: string) => /\b(grad|div|curl)\b|\\nabla/.test(text);

function tex(node: MathNode): string {
  const out = math.simplify(node).toTex({ parenthesis: 'auto', implicit: 'hide' });
  // 2⋅y⋅x → 2yx; iki sayı arasındaki nokta kalır (2⋅3).
  return out.replace(/\\cdot(?!\s*[\d.])/g, '\\,');
}

/**
 * Açılmış girdinin sadeleştirilmiş LaTeX'i: alan için = (P, Q, R), açık yüzey için ⇔ z = …,
 * örtük yüzey için ⇔ … = 0. Sadeleştirme başarısızsa ya da çok uzunsa null.
 */
export function symbolicLatex(entry: Entry, maxLength = 200): string | null {
  let out: string;
  try {
    if (entry.kind === 'field') out = `=\\left(${entry.comps.map(tex).join(',\\ ')}\\right)`;
    else if (entry.kind === 'explicit') out = `\\iff ${entry.axis}=${tex(entry.expr)}`;
    else if (entry.kind === 'implicit') out = `\\iff ${tex(entry.expr)}=0`;
    else return null;
  } catch {
    return null;
  }
  return out.length <= maxLength ? out : null;
}
