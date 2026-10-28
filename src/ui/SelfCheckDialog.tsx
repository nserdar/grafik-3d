import { useEffect, useRef, useState } from 'react';
import { formatNumber } from '../core/format.ts';
import { useT } from '../i18n/index.ts';
import { toPortable, useObjects } from '../state/objects.ts';
import {
  runSelfCheck,
  SELF_CHECKS,
  selfCheckRow,
  type SelfCheckResult,
} from '../state/selfCheck.ts';

/**
 * Yerleşik sayısal öz-denetimler (komut paletinden): bilinen yanıtlı yüzeyler sırayla çizim
 * hattından geçirilir; her durum arasında tarayıcıya nefes aldırılır.
 */
export function SelfCheckDialog({ onClose }: { onClose: () => void }) {
  const t = useT();
  const s = t.selfCheck;
  const close = useRef<HTMLButtonElement>(null);
  const [results, setResults] = useState<(SelfCheckResult | undefined)[]>([]);
  const [run, setRun] = useState(0);

  useEffect(() => {
    const back = document.activeElement;
    close.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      if (back instanceof HTMLElement && document.contains(back)) back.focus();
    };
  }, [onClose]);

  useEffect(() => {
    let cancelled = false;
    let timer = 0;
    const step = (i: number) => {
      if (cancelled || i >= SELF_CHECKS.length) return;
      const r = runSelfCheck(SELF_CHECKS[i]!);
      setResults((prev) => {
        const next = [...prev];
        next[i] = r;
        return next;
      });
      timer = window.setTimeout(() => step(i + 1), 0);
    };
    timer = window.setTimeout(() => step(0), 0);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [run]);

  const done = results.filter(Boolean).length;
  const passed = results.filter((r) => r?.pass).length;

  return (
    <div
      className="palette-backdrop"
      onPointerDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <div
        className="palette shortcuts self-check"
        role="dialog"
        aria-modal="true"
        aria-label={s.title}
      >
        <div className="shortcuts-head">
          <h2>{s.title}</h2>
          <button
            ref={close}
            type="button"
            className="present-icon"
            aria-label={t.shortcuts.close}
            onClick={onClose}
          >
            ✕
          </button>
        </div>
        <p className="self-check-intro">{s.intro}</p>
        <table className="self-check-table">
          <thead>
            <tr>
              <th scope="col">{s.case}</th>
              <th scope="col">{s.expected}</th>
              <th scope="col">{s.computed}</th>
              <th scope="col">
                <span className="sr-only">{s.result}</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {SELF_CHECKS.map((c, i) => {
              const r = results[i];
              return (
                <tr key={c.id}>
                  <th scope="row">
                    {s.cases[c.id]}
                    <button
                      type="button"
                      className="self-check-add"
                      title={s.add}
                      aria-label={`${s.add}: ${s.cases[c.id]}`}
                      onClick={() => useObjects.getState().append(toPortable([selfCheckRow(c)]))}
                    >
                      +
                    </button>
                  </th>
                  <td>
                    {c.quantity} = {c.expectedText}
                    {c.chi !== undefined && `, χ = ${c.chi}`}
                  </td>
                  <td>
                    {r ? `${formatValue(r.value)}${r.chi !== null ? `, χ = ${r.chi}` : ''}` : '…'}
                  </td>
                  <td
                    className={r ? (r.pass ? 'self-check-pass' : 'self-check-fail') : undefined}
                    aria-label={r ? (r.pass ? s.pass : s.fail) : s.running}
                    title={r ? `${formatNumber(r.ms, 0)} ms` : undefined}
                  >
                    {r ? (r.pass ? '✓' : '✗') : ''}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        <div className="self-check-foot">
          <span role="status">
            {done < SELF_CHECKS.length ? s.running : s.summary(passed, SELF_CHECKS.length)}
          </span>
          <button
            type="button"
            className="text-button"
            disabled={done < SELF_CHECKS.length}
            onClick={() => {
              setResults([]);
              setRun((n) => n + 1);
            }}
          >
            {s.rerun}
          </button>
        </div>
      </div>
    </div>
  );
}

function formatValue(v: number) {
  if (!Number.isFinite(v)) return '—';
  return v !== 0 && Math.abs(v) < 1e-3 ? v.toExponential(1) : formatNumber(v, 4);
}
