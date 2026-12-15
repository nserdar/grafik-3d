import { useEffect, useRef, useState } from 'react';
import { useT } from '../i18n/index.ts';
import { useDisplay } from '../state/display.ts';
import { useKeepInView } from './useKeepInView.ts';

/** Görünüm tercihleri: büyük yazı, projektör teması. */
export function DisplayMenu() {
  const t = useT();
  const [open, setOpen] = useState(false);
  const display = useDisplay();
  const { largeText, projector, setLargeText, setProjector } = display;
  const cues = [
    ['shadow', t.a11y.shadow],
    ['dropLines', t.a11y.dropLines],
    ['fog', t.a11y.fog],
    ['oit', t.a11y.oit],
    ['labels', t.a11y.labels],
  ] as const;
  const root = useRef<HTMLDivElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  useKeepInView(menu, open);

  useEffect(() => {
    if (!open) return;
    const onPointer = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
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
        className="add-button display-button"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={t.a11y.display}
        title={t.a11y.display}
        onClick={() => setOpen(!open)}
      >
        Aa
      </button>
      {open && (
        <div
          ref={menu}
          className="share-toast share-manual display-menu"
          role="dialog"
          aria-label={t.a11y.display}
        >
          <label className="bounds-check">
            <input
              type="checkbox"
              checked={largeText}
              onChange={(e) => setLargeText(e.target.checked)}
            />
            {t.a11y.largeText}
          </label>
          <label className="bounds-check">
            <input
              type="checkbox"
              checked={projector}
              onChange={(e) => setProjector(e.target.checked)}
            />
            {t.a11y.projector}
          </label>
          <label className="bounds-check" title={t.level.hint}>
            <input
              type="checkbox"
              checked={display.advanced}
              onChange={(e) => display.set({ advanced: e.target.checked })}
            />
            {t.level.advanced}
          </label>
          <div className="display-section">{t.a11y.depthCues}</div>
          {cues.map(([key, label]) => (
            <label key={key} className="bounds-check">
              <input
                type="checkbox"
                checked={display[key]}
                onChange={(e) => display.set({ [key]: e.target.checked })}
              />
              {label}
            </label>
          ))}
        </div>
      )}
    </div>
  );
}
