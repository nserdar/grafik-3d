import { convertLatexToMarkup } from 'mathlive';
import { useEffect, useMemo, useRef, useState } from 'react';
import { interpret } from '../core/naturalLanguage.ts';
import { useT } from '../i18n/index.ts';
import { analyze } from '../state/analyze.ts';
import { useObjects } from '../state/objects.ts';
import { useKeepInView } from './useKeepInView.ts';

const valid = (latex: string) => {
  const k = analyze(latex).entry.kind;
  return k !== 'error' && k !== 'empty';
};

/**
 * Doğal dil → satır önerisi (yerel kurallar, ağ yok). Öneri önizlenir; "Ekle" ile satırlar
 * listenin sonuna normal (düzenlenebilir) satır olarak eklenir.
 */
export function NaturalLanguageMenu() {
  const t = useT();
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  const root = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const menu = useRef<HTMLFormElement>(null);
  useKeepInView(menu, open);
  const objects = useObjects((s) => s.objects);

  const taken = useMemo(() => {
    const names = new Set<string>();
    for (const o of objects) {
      const e = analyze(o.latex).entry;
      if ('name' in e && e.name) names.add(e.name);
    }
    return names;
  }, [objects]);
  const suggestion = useMemo(() => interpret(text, valid, taken), [text, taken]);

  useEffect(() => {
    if (!open) return;
    input.current?.focus();
    const onPointer = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('pointerdown', onPointer);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onPointer);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const insert = () => {
    if (!suggestion) return;
    const { objects: list, add, update } = useObjects.getState();
    // Listenin sonundaki boş satır ilk öneriyle doldurulur; diğerleri ardına eklenir.
    const last = list.at(-1);
    let rows = suggestion.rows;
    let after = last?.id;
    if (last && last.latex.trim() === '') {
      update(last.id, { latex: rows[0]! });
      rows = rows.slice(1);
    }
    for (const row of rows) after = add(after, row, false);
    setText('');
    setOpen(false);
  };

  return (
    <div className="share" ref={root}>
      <button
        type="button"
        className="add-button icon-button"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={t.nl.button}
        title={t.nl.button}
        onClick={() => setOpen(!open)}
      >
        <svg viewBox="0 0 24 24" width="17" height="17" aria-hidden="true">
          <path
            d="M4 6h10M4 11h7M4 16h5M15 13l2-5 2 5m-3.2-2h2.4M13 20l3-3 3 3"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </button>
      {open && (
        <form
          ref={menu}
          className="share-toast share-manual nl-menu"
          role="dialog"
          aria-label={t.nl.button}
          onSubmit={(e) => {
            e.preventDefault();
            insert();
          }}
        >
          <input
            ref={input}
            type="text"
            value={text}
            placeholder={t.nl.placeholder}
            aria-label={t.nl.button}
            onChange={(e) => setText(e.target.value)}
            spellCheck={false}
            autoComplete="off"
          />
          {text.trim() === '' ? (
            <span className="nl-hint">{t.nl.hint}</span>
          ) : suggestion ? (
            <div className="nl-preview" aria-live="polite">
              <div className="nl-shape">
                {t.nl.shapes[suggestion.shape]}
                {Object.entries(suggestion.values)
                  .filter(([k]) => k !== 'formula')
                  .map(([k, v]) => (
                    <span key={k} className="nl-value">
                      {' · '}
                      {t.nl.values[k] ?? k} {v}
                    </span>
                  ))}
              </div>
              {suggestion.rows.map((row) => (
                <div
                  key={row}
                  className="nl-row"
                  dangerouslySetInnerHTML={{ __html: convertLatexToMarkup(row) }}
                />
              ))}
              <button type="submit" className="nl-add">
                {t.nl.add}
              </button>
            </div>
          ) : (
            <span className="nl-hint" aria-live="polite">
              {t.nl.none}
            </span>
          )}
        </form>
      )}
    </div>
  );
}
