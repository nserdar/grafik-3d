import { convertLatexToMarkup } from 'mathlive';
import { useState } from 'react';
import { EXPLICIT_INPUTS } from '../geometry/explicit.ts';
import { casOps, casRequest, casRow, type CasEntry, type CasOp } from '../core/cas.ts';
import { useT } from '../i18n/index.ts';
import { runCas } from '../state/cas.ts';
import { useObjects } from '../state/objects.ts';

/** Varsayılan değişken: açık yüzeyde ilk girdi (z = f(x, y) → x), örtükte z. */
function defaultVariable(entry: CasEntry, op: CasOp): string {
  if (entry.kind === 'explicit') return EXPLICIT_INPUTS[entry.axis][0];
  return op === 'solve' ? 'z' : 'x';
}

type State =
  | { phase: 'idle' }
  | { phase: 'running' }
  | { phase: 'done'; rows: { latex: string; row: string }[] }
  | { phase: 'error'; reason: 'unsupported' | 'unsolved' | 'failed' | 'timeout' };

/**
 * Satırın sembolik işlemleri (CortexJS Compute Engine, CAS worker'ında). Sonuçlar MathLive
 * işaretlemesiyle gösterilir; her biri yeni satır olarak eklenebilir.
 */
export function CasPanel({ id, entry }: { id: string; entry: CasEntry }) {
  const t = useT();
  const c = t.cas;
  const ops = casOps(entry);
  const [op, setOp] = useState<CasOp>(ops[0]!);
  const [variable, setVariable] = useState(() => defaultVariable(entry, ops[0]!));
  const [state, setState] = useState<State>({ phase: 'idle' });
  const variables = ['x', 'y', 'z'];
  const needsVariable = op === 'integrate' || op === 'derivative' || op === 'solve';

  const run = async () => {
    const req = casRequest(entry, op, variable);
    if (!req) {
      setState({ phase: 'error', reason: 'unsupported' });
      return;
    }
    setState({ phase: 'running' });
    const r = await runCas(req);
    if (!r.ok) setState({ phase: 'error', reason: r.reason });
    else
      setState({
        phase: 'done',
        rows: r.latex.map((latex) => ({ latex, row: casRow(entry, op, variable, latex) })),
      });
  };

  return (
    <details className="cas-panel">
      <summary title={c.hint}>{c.label}</summary>
      <div className="field-row">
        <select
          aria-label={c.label}
          value={op}
          onChange={(e) => {
            const next = e.target.value as CasOp;
            setOp(next);
            setVariable(defaultVariable(entry, next));
            setState({ phase: 'idle' });
          }}
        >
          {ops.map((o) => (
            <option key={o} value={o}>
              {c.ops[o]}
            </option>
          ))}
        </select>
        {needsVariable && (
          <select
            aria-label={c.variable}
            value={variable}
            onChange={(e) => {
              setVariable(e.target.value);
              setState({ phase: 'idle' });
            }}
          >
            {variables.map((v) => (
              <option key={v} value={v}>
                {v}
              </option>
            ))}
          </select>
        )}
        <button
          type="button"
          className="text-button"
          disabled={state.phase === 'running'}
          onClick={() => void run()}
        >
          {state.phase === 'running' ? c.running : c.run}
        </button>
      </div>
      {state.phase === 'error' && (
        <p className="cas-note" role="status">
          {c[state.reason]}
        </p>
      )}
      {state.phase === 'done' && (
        <ul className="cas-results" aria-live="polite">
          {state.rows.map(({ row }) => (
            <li key={row}>
              <span
                className="cas-result"
                aria-label={row}
                // MathLive'ın ürettiği işaretleme (kullanıcı girdisi değil, CE çıktısı)
                dangerouslySetInnerHTML={{ __html: convertLatexToMarkup(row) }}
              />
              <button
                type="button"
                className="text-button"
                onClick={() => useObjects.getState().add(id, row, true)}
              >
                {c.add}
              </button>
            </li>
          ))}
        </ul>
      )}
    </details>
  );
}
