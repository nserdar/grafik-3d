import { useEffect, useRef, useState } from 'react';
import { useT } from '../i18n/index.ts';
import { useDisplay } from '../state/display.ts';

/** Görünüm tercihleri: büyük yazı, projektör teması. */
export function DisplayMenu() {
  const t = useT();
  const [open, setOpen] = useState(false);
  const { largeText, projector, setLargeText, setProjector } = useDisplay();
  const root = useRef<HTMLDivElement>(null);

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
        </div>
      )}
    </div>
  );
}
