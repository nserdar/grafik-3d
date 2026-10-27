import { useT } from '../i18n/index.ts';
import { redo, undo, useHistory } from '../state/history.ts';

/** Geri al / yinele düğmeleri (klavyede ⌘/Ctrl+Z, ⌘/Ctrl+Shift+Z). */
export function HistoryButtons() {
  const t = useT();
  const { canUndo, canRedo } = useHistory();
  return (
    <>
      <button
        type="button"
        className="add-button icon-button"
        onClick={undo}
        disabled={!canUndo}
        aria-label={t.history.undo}
        title={t.history.undo}
      >
        <svg viewBox="0 0 24 24" width="17" height="17" aria-hidden="true">
          <path
            d="M9 14 4 9l5-5M4 9h10.5a5.5 5.5 0 0 1 0 11H11"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </button>
      <button
        type="button"
        className="add-button icon-button"
        onClick={redo}
        disabled={!canRedo}
        aria-label={t.history.redo}
        title={t.history.redo}
      >
        <svg viewBox="0 0 24 24" width="17" height="17" aria-hidden="true">
          <path
            d="m15 14 5-5-5-5M20 9H9.5a5.5 5.5 0 0 0 0 11H13"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </button>
    </>
  );
}
