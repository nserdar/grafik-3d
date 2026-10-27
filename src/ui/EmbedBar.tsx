import { useT } from '../i18n/index.ts';
import type { SceneView } from '../scene/SceneView.ts';
import { currentScene } from '../state/sceneUrl.ts';
import { hashForScene } from '../state/share.ts';

/** Gömülü sahnenin köşesindeki düğmeler: ana görünüm ve tam uygulamada açma. */
export function EmbedBar({ view }: { view: SceneView }) {
  const t = useT();
  const open = () => {
    const url = `${location.origin}${location.pathname}${hashForScene(currentScene(view))}`;
    window.open(url, '_blank', 'noopener');
  };
  return (
    <div className="view-toolbar embed-bar" role="toolbar" aria-label={t.views.toolbar}>
      <button
        type="button"
        className="view-button"
        onClick={() => view.setView('home')}
        aria-label={t.views.home}
        title={t.views.home}
      >
        <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
          <path
            d="M3 11.5 12 4l9 7.5M5.5 9.5V20h5v-6h3v6h5V9.5"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinejoin="round"
            strokeLinecap="round"
          />
        </svg>
      </button>
      <button type="button" className="view-button" onClick={open} title={t.present.openFull}>
        {t.present.openFull} ↗
      </button>
    </div>
  );
}
