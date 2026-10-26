import { useCallback, useState } from 'react';
import { useT } from '../i18n/index.ts';
import type { SceneView } from '../scene/SceneView.ts';
import type { ViewPreset } from '../scene/views.ts';
import { BoundsPanel } from './BoundsPanel.tsx';

const PRESETS = ['top', 'front', 'side', 'iso'] as const satisfies readonly ViewPreset[];

/** Sahnenin köşesindeki görünüm düğmeleri ve görüntü aralığı ayarı. */
export function ViewToolbar({ view }: { view: SceneView }) {
  const t = useT();
  const labels = {
    top: [t.views.top, t.views.topTitle],
    front: [t.views.front, t.views.frontTitle],
    side: [t.views.side, t.views.sideTitle],
    iso: [t.views.iso, t.views.isoTitle],
  } as const;
  const [boundsOpen, setBoundsOpen] = useState(false);
  const closeBounds = useCallback(() => setBoundsOpen(false), []);

  return (
    <div className="view-toolbar" role="toolbar" aria-label={t.views.toolbar}>
      <button
        type="button"
        className="view-button view-home"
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
      {PRESETS.map((preset) => (
        <button
          key={preset}
          type="button"
          className="view-button"
          onClick={() => view.setView(preset)}
          title={labels[preset][1]}
        >
          {labels[preset][0]}
        </button>
      ))}
      <span className="toolbar-sep" aria-hidden="true" />
      <button
        type="button"
        className="view-button bounds-toggle"
        aria-expanded={boundsOpen}
        aria-label={t.bounds.title}
        title={t.bounds.title}
        onClick={() => setBoundsOpen((o) => !o)}
      >
        <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
          <path
            d="M4 8 12 4l8 4v8l-8 4-8-4zM4 8l8 4 8-4M12 12v8"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.7"
            strokeLinejoin="round"
          />
        </svg>
      </button>
      {boundsOpen && <BoundsPanel onClose={closeBounds} />}
    </div>
  );
}
