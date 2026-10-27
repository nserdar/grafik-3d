import { useEffect } from 'react';
import { useT } from '../i18n/index.ts';
import type { SceneView } from '../scene/SceneView.ts';
import { goToStep, usePresentation } from '../state/presentation.ts';

/**
 * Sunum çubuğu (sahnenin altında): ◀ k / N ▶ ve çıkış. Klavye: → Boşluk PageDown ileri,
 * ← PageUp geri, Home / End baş / son, Esc çıkış. Gömme kipinde çıkış yoktur.
 */
export function PresentationBar({ view, embedded }: { view: SceneView; embedded: boolean }) {
  const t = useT();
  const steps = usePresentation((s) => s.steps);
  const index = usePresentation((s) => s.index);
  const presenting = usePresentation((s) => s.presenting);
  const n = steps.length;
  const go = (i: number) => {
    if (n > 0) goToStep(view, Math.max(0, Math.min(n - 1, i)));
  };
  const exit = () => {
    usePresentation.getState().setPresenting(false);
    if (document.fullscreenElement) void document.exitFullscreen().catch(() => {});
  };

  // Klavye: güncel adım her tuşta store'dan okunur
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as Element | null;
      if (target?.closest?.('input, textarea, math-field, [contenteditable]')) return;
      const i = usePresentation.getState().index ?? -1;
      const len = usePresentation.getState().steps.length;
      let next: number | null = null;
      if (['ArrowRight', 'PageDown', ' '].includes(e.key)) next = i + 1;
      else if (['ArrowLeft', 'PageUp'].includes(e.key)) next = i - 1;
      else if (e.key === 'Home') next = 0;
      else if (e.key === 'End') next = len - 1;
      else if (e.key === 'Escape' && !embedded) {
        usePresentation.getState().setPresenting(false);
        return;
      }
      if (next === null || len === 0) return;
      e.preventDefault();
      const clamped = Math.max(0, Math.min(len - 1, next));
      // Uçta tekrar basmak adımı yeniden uygulamasın (döndürülmüş kamera yerinde kalsın)
      if (clamped !== i) goToStep(view, clamped);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [embedded, view]);

  // Tarayıcı tam ekrandan (Esc ile) çıkınca sunum da biter.
  useEffect(() => {
    if (embedded || !presenting) return;
    let wasFull = Boolean(document.fullscreenElement);
    const onChange = () => {
      if (wasFull && !document.fullscreenElement) usePresentation.getState().setPresenting(false);
      wasFull = Boolean(document.fullscreenElement);
    };
    document.addEventListener('fullscreenchange', onChange);
    return () => document.removeEventListener('fullscreenchange', onChange);
  }, [embedded, presenting]);

  if (n === 0) return null;
  const k = index === null ? 0 : index + 1;
  return (
    <div className="present-bar" role="toolbar" aria-label={t.present.title}>
      <button
        type="button"
        className="view-button"
        aria-label={t.present.prev}
        title={t.present.prev}
        disabled={k <= 1}
        onClick={() => go((index ?? 0) - 1)}
      >
        ◀
      </button>
      <span className="present-counter" aria-live="polite">
        {t.present.counter(k, n)}
      </span>
      <button
        type="button"
        className="view-button"
        aria-label={t.present.next}
        title={t.present.next}
        disabled={k >= n}
        onClick={() => go(index === null ? 0 : index + 1)}
      >
        ▶
      </button>
      {!embedded && (
        <>
          <span className="toolbar-sep" aria-hidden="true" />
          <button
            type="button"
            className="view-button"
            aria-label={t.present.exit}
            title={`${t.present.exit} (${t.present.keys})`}
            onClick={exit}
          >
            ✕
          </button>
        </>
      )}
    </div>
  );
}
