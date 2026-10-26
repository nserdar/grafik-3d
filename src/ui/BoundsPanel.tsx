import { useEffect, useRef } from 'react';
import { useT } from '../i18n/index.ts';
import { axisValid, useSettings } from '../state/settings.ts';

const AXES = ['x', 'y', 'z'] as const;

/** Görüntü kutusu sınırları ve eksen ölçeği. Dışarı tıklayınca ya da Esc ile kapanır. */
export function BoundsPanel({ onClose }: { onClose: () => void }) {
  const t = useT();
  const boundsText = useSettings((s) => s.boundsText);
  const equalScale = useSettings((s) => s.equalScale);
  const setBoundText = useSettings((s) => s.setBoundText);
  const setEqualScale = useSettings((s) => s.setEqualScale);
  const resetBounds = useSettings((s) => s.resetBounds);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    const onPointer = (e: PointerEvent) => {
      const target = e.target as Node;
      // Açma düğmesine tıklama, düğmenin kendisi tarafından ele alınır.
      if (ref.current?.contains(target) || (target as Element).closest?.('.bounds-toggle')) return;
      onClose();
    };
    document.addEventListener('keydown', onKey);
    document.addEventListener('pointerdown', onPointer);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('pointerdown', onPointer);
    };
  }, [onClose]);

  return (
    <div className="bounds-panel" ref={ref} role="dialog" aria-label={t.bounds.title}>
      <div className="bounds-title">{t.bounds.title}</div>
      {AXES.map((axis) => {
        const valid = axisValid(boundsText[axis]);
        return (
          <div key={axis} className={`bounds-row${valid ? '' : ' bounds-invalid'}`}>
            <input
              className="bounds-input"
              value={boundsText[axis][0]}
              inputMode="decimal"
              spellCheck={false}
              aria-label={t.bounds.min(axis)}
              onChange={(e) => setBoundText(axis, 0, e.target.value)}
            />
            <span className="bounds-axis">≤ {axis} ≤</span>
            <input
              className="bounds-input"
              value={boundsText[axis][1]}
              inputMode="decimal"
              spellCheck={false}
              aria-label={t.bounds.max(axis)}
              onChange={(e) => setBoundText(axis, 1, e.target.value)}
            />
          </div>
        );
      })}
      <label className="bounds-check">
        <input
          type="checkbox"
          checked={equalScale}
          onChange={(e) => setEqualScale(e.target.checked)}
        />
        {t.bounds.equalScale}
      </label>
      <button type="button" className="bounds-reset" onClick={resetBounds}>
        {t.bounds.reset}
      </button>
    </div>
  );
}
