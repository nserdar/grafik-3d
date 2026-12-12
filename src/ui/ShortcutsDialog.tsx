import { useEffect, useRef } from 'react';
import { useT } from '../i18n/index.ts';
import { MOD } from './commands.ts';

/** Klavye kısayolları listesi (? ya da komut paletinden). */
export function ShortcutsDialog({ onClose }: { onClose: () => void }) {
  const t = useT();
  const s = t.shortcuts;
  const close = useRef<HTMLButtonElement>(null);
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

  const sections: [string, [string, string][]][] = [
    [
      s.general,
      [
        [`${MOD}K`, s.palette],
        [`${MOD}Z`, s.undo],
        [`${MOD}⇧Z`, s.redo],
        ['?', s.help],
      ],
    ],
    [
      s.scene,
      [
        ['← → ↑ ↓', s.rotate],
        ['+ −', s.zoom],
        ['W A S D', s.pan],
        ['0 · 1–4', s.views],
        ['J L I K', s.probeMove],
        ['[ ]', s.probeTurn],
        ['Shift', s.fine],
        ['?', s.describe],
      ],
    ],
    [
      s.presentation,
      [
        ['← →', s.steps],
        ['Home End', s.ends],
        ['Esc', s.exit],
      ],
    ],
  ];

  return (
    <div
      className="palette-backdrop"
      onPointerDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <div className="palette shortcuts" role="dialog" aria-modal="true" aria-label={s.title}>
        <div className="shortcuts-head">
          <h2>{s.title}</h2>
          <button
            ref={close}
            type="button"
            className="present-icon"
            aria-label={s.close}
            onClick={onClose}
          >
            ✕
          </button>
        </div>
        {sections.map(([title, rows]) => (
          <section key={title}>
            <h3>{title}</h3>
            <dl>
              {rows.map(([keys, label]) => (
                <div key={label} className="shortcut-row">
                  <dt>
                    <kbd>{keys}</kbd>
                  </dt>
                  <dd>{label}</dd>
                </div>
              ))}
            </dl>
          </section>
        ))}
      </div>
    </div>
  );
}
