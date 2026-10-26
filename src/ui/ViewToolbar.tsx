import { useCallback, useState } from 'react';
import { tr } from '../i18n/tr.ts';
import type { SceneView } from '../scene/SceneView.ts';
import type { ViewPreset } from '../scene/views.ts';
import { BoundsPanel } from './BoundsPanel.tsx';

const PRESETS: { preset: Exclude<ViewPreset, 'home'>; label: string; title: string }[] = [
  { preset: 'top', label: tr.views.top, title: tr.views.topTitle },
  { preset: 'front', label: tr.views.front, title: tr.views.frontTitle },
  { preset: 'side', label: tr.views.side, title: tr.views.sideTitle },
  { preset: 'iso', label: tr.views.iso, title: tr.views.isoTitle },
];

/** Sahnenin köşesindeki görünüm düğmeleri ve görüntü aralığı ayarı. */
export function ViewToolbar({ view }: { view: SceneView }) {
  const [boundsOpen, setBoundsOpen] = useState(false);
  const closeBounds = useCallback(() => setBoundsOpen(false), []);

  return (
    <div className="view-toolbar" role="toolbar" aria-label={tr.views.toolbar}>
      <button
        type="button"
        className="view-button view-home"
        onClick={() => view.setView('home')}
        aria-label={tr.views.home}
        title={tr.views.home}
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
      {PRESETS.map(({ preset, label, title }) => (
        <button
          key={preset}
          type="button"
          className="view-button"
          onClick={() => view.setView(preset)}
          title={title}
        >
          {label}
        </button>
      ))}
      <span className="toolbar-sep" aria-hidden="true" />
      <button
        type="button"
        className="view-button bounds-toggle"
        aria-expanded={boundsOpen}
        aria-label={tr.bounds.title}
        title={tr.bounds.title}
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
