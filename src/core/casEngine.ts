/**
 * CortexJS Compute Engine ile sembolik işlem (CAS worker'ında çalışır; testte doğrudan).
 * CE API'sine yalnızca bu dosya dokunur; girdi MathJSON (core/mathjson.ts), çıktı satır
 * diline çevrilmiş LaTeX.
 */
import { ComputeEngine } from '@cortex-js/compute-engine';
import { cleanCasLatex, type CasRequest, type CasResult } from './cas.ts';
import type { MathJson } from './mathjson.ts';

const ce = new ComputeEngine();

/** Sonuç hâlâ çözülmemiş işlem içeriyor mu (CE çözemeyince ifadeyi olduğu gibi döndürür)? */
function contains(json: unknown, head: string): boolean {
  return Array.isArray(json) && (json[0] === head || json.some((j) => contains(j, head)));
}

export function runCasSync(req: CasRequest): CasResult {
  try {
    const expr = req.expr as Parameters<typeof ce.box>[0];
    let results: { latex: string; json: unknown }[];
    switch (req.op) {
      case 'integrate': {
        const r = ce.box(['Integrate', expr, req.variable] as MathJson as never).evaluate();
        if (contains(r.json, 'Integrate')) return { ok: false, reason: 'unsolved' };
        results = [r];
        break;
      }
      case 'derivative':
        results = [ce.box(['D', expr, req.variable] as MathJson as never).evaluate()];
        break;
      case 'solve': {
        const roots = ce.box(['Equal', expr, 0] as MathJson as never).solve(req.variable);
        if (!Array.isArray(roots) || roots.length === 0) return { ok: false, reason: 'unsolved' };
        results = roots as unknown as { latex: string; json: unknown }[];
        break;
      }
      case 'factor':
        results = [ce.box(['Factor', expr] as MathJson as never).evaluate()];
        break;
      case 'expand':
        results = [ce.box(['Expand', expr] as MathJson as never).evaluate()];
        break;
      case 'simplify':
        results = [ce.box(expr).simplify()];
        break;
    }
    const latex = results.flatMap((r) => {
      const l = cleanCasLatex(r.latex);
      return l ? [l] : [];
    });
    return latex.length ? { ok: true, latex } : { ok: false, reason: 'unsolved' };
  } catch {
    return { ok: false, reason: 'failed' };
  }
}
