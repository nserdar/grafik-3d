import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useLang, useT } from '../i18n/index.ts';
import { EXAMPLES, type ExampleGroup } from '../state/examples.ts';

const GROUPS: readonly ExampleGroup[] = [
  'surfaces',
  'classics',
  'calculus',
  'em',
  'dynamics',
  'robotics',
  'traps',
];
import { addSharedScene, applySharedScene } from '../state/sceneUrl.ts';
import { useKeepInView } from './useKeepInView.ts';

/** Örnek galerisi: seçilen sahne listenin yerini alır (geri al ile dönülür). */
export function ExamplesMenu() {
  const t = useT();
  const lang = useLang((s) => s.lang);
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const firstItem = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  // Yükseklik aşağıdaki etkide (en az 160, en çok 480 px)
  useKeepInView(menu, open, { height: false });

  // Menü ekranın altından taşmasın (telefonda panel ekranın alt yarısında).
  useLayoutEffect(() => {
    const el = menu.current;
    if (!open || !el) return;
    const space = window.innerHeight - el.getBoundingClientRect().top - 12;
    el.style.maxHeight = `${Math.max(160, Math.min(480, space))}px`;
  }, [open]);

  // Dışarı tıklayınca ya da Esc ile kapanır; açılınca ilk örnek odaklanır.
  useEffect(() => {
    if (!open) return;
    firstItem.current?.focus();
    const onPointer = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
      if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
      // Ok tuşlarıyla örnekler arasında gezinme (döngüsel).
      const items = [...(root.current?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? [])];
      const at = items.indexOf(document.activeElement as HTMLElement);
      const next = (at + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length;
      items[next]?.focus();
      e.preventDefault();
    };
    document.addEventListener('pointerdown', onPointer);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onPointer);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <div className="share" ref={root}>
      <button
        type="button"
        className="add-button icon-button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={t.examples.button}
        title={t.examples.button}
        onClick={() => setOpen(!open)}
      >
        <svg viewBox="0 0 24 24" width="17" height="17" aria-hidden="true">
          <path
            d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
        </svg>
      </button>
      {open && (
        <div
          ref={menu}
          className="share-toast share-manual examples-menu"
          role="menu"
          aria-label={t.examples.button}
        >
          <span className="examples-hint">{t.examples.hint}</span>
          {GROUPS.map((group) => (
            <div key={group} role="group" aria-label={t.examples.groups[group]}>
              <div className="examples-group">{t.examples.groups[group]}</div>
              {EXAMPLES.filter((ex) => ex.group === group).map((ex) => (
                <div key={ex.id} className="examples-row">
                  <button
                    ref={ex === EXAMPLES[0] ? firstItem : undefined}
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      applySharedScene(ex.scene);
                      setOpen(false);
                    }}
                  >
                    {ex.title[lang]}
                  </button>
                  {group === 'classics' && (
                    <button
                      type="button"
                      role="menuitem"
                      className="examples-add"
                      aria-label={t.examples.add(ex.title[lang])}
                      title={t.examples.add(ex.title[lang])}
                      onClick={() => {
                        addSharedScene(ex.scene);
                        setOpen(false);
                      }}
                    >
                      +
                    </button>
                  )}
                </div>
              ))}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
