import { useEffect, useMemo, useRef, useState } from 'react';
import { useT } from '../i18n/index.ts';
import type { SceneView } from '../scene/SceneView.ts';
import { buildCommands, type Command } from './commands.ts';
import { searchCommands } from './commandSearch.ts';

/**
 * Komut paleti (⌘K / Ctrl+K): ara, ↑ ↓ ile seç, Enter ile çalıştır, Esc ile kapat.
 * Komutlar açılış anına göre kurulur (satırlar, açık/kapalı ayarlar).
 */
export function CommandPalette({
  view,
  onClose,
  openShortcuts,
}: {
  view: SceneView;
  onClose: () => void;
  openShortcuts: () => void;
}) {
  const t = useT();
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLUListElement>(null);
  // Açılıştaki odak: kapanınca oraya dönülür
  const returnFocus = useRef<Element | null>(document.activeElement);
  const commands = useMemo(() => buildCommands(view, t, openShortcuts), [view, t, openShortcuts]);
  const results = useMemo(() => searchCommands(commands, query), [commands, query]);

  useEffect(() => {
    input.current?.focus();
    const back = returnFocus.current;
    return () => {
      if (back instanceof HTMLElement && document.contains(back)) back.focus();
    };
  }, []);

  useEffect(() => {
    list.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' });
  }, [active, results]);

  const run = (c: Command | undefined) => {
    if (!c) return;
    onClose();
    // Kapandıktan (odak döndükten) sonra: satıra ya da sahneye odaklanan komutlar ezilmesin
    setTimeout(c.run, 0);
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      const n = results.length;
      if (n) setActive((a) => (a + (e.key === 'ArrowDown' ? 1 : -1) + n) % n);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      run(results[active]);
    } else if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
    }
  };

  return (
    <div
      className="palette-backdrop"
      onPointerDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <div className="palette" role="dialog" aria-modal="true" aria-label={t.palette.title}>
        <input
          ref={input}
          className="palette-input"
          role="combobox"
          aria-expanded="true"
          aria-controls="palette-list"
          aria-activedescendant={results[active] ? `cmd-${results[active].id}` : undefined}
          placeholder={t.palette.placeholder}
          value={query}
          spellCheck={false}
          onChange={(e) => {
            setQuery(e.target.value);
            setActive(0);
          }}
          onKeyDown={onKeyDown}
        />
        <ul id="palette-list" ref={list} className="palette-list" role="listbox">
          {results.length === 0 && <li className="palette-empty">{t.palette.empty}</li>}
          {results.map((c, i) => {
            // Arama yokken grup başlıkları; aramada puan sırası gruplara bölünmez
            const header =
              !query.trim() && c.group !== results[i - 1]?.group ? t.palette.groups[c.group] : null;
            return (
              <li key={c.id} role="presentation">
                {header && <div className="palette-group">{header}</div>}
                <div
                  id={`cmd-${c.id}`}
                  role="option"
                  aria-selected={i === active}
                  className={`palette-item${i === active ? ' active' : ''}`}
                  onPointerMove={() => setActive(i)}
                  onClick={() => run(c)}
                >
                  <span className="palette-title">{c.title}</span>
                  {c.shortcut && <kbd>{c.shortcut}</kbd>}
                </div>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
