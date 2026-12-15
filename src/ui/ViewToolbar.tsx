import { Suspense, useCallback } from 'react';
import { usePanels } from '../state/panels.ts';
import { useT } from '../i18n/index.ts';
import type { SceneView } from '../scene/SceneView.ts';
import type { ViewPreset } from '../scene/views.ts';
import { BoundsPanel } from './BoundsPanel.tsx';
import { lazyNamed } from './lazyNamed.ts';
import { XrButton } from './XrButton.tsx';

// Açılınca yüklenir: kayıt (Mediabunny, GIF), dışa aktarma (GLB/USDZ) ve sunum ilk pakette değil
const ExportPanel = lazyNamed(() => import('./ExportPanel.tsx'), 'ExportPanel');
const PresentationPanel = lazyNamed(() => import('./PresentationPanel.tsx'), 'PresentationPanel');
const RecordPanel = lazyNamed(() => import('./RecordPanel.tsx'), 'RecordPanel');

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
  // Aynı anda tek açılır panel (komut paleti de açabilir)
  const open = usePanels((p) => p.open);
  const toggle = usePanels((p) => p.toggle);
  const setOpen = usePanels((p) => p.setOpen);
  const close = useCallback(() => setOpen(null), [setOpen]);
  const boundsOpen = open === 'bounds';
  const recordOpen = open === 'record';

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
        onClick={() => toggle('bounds')}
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
      <button
        type="button"
        className="view-button record-toggle"
        aria-expanded={recordOpen}
        aria-label={t.record.button}
        title={t.record.button}
        onClick={() => toggle('record')}
      >
        <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
          <rect
            x="3"
            y="6"
            width="13"
            height="12"
            rx="2.5"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.7"
          />
          <path
            d="m16 10.5 5-3v9l-5-3"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.7"
            strokeLinejoin="round"
          />
        </svg>
      </button>
      <button
        type="button"
        className="view-button export-toggle"
        aria-expanded={open === 'export'}
        aria-label={t.export.button}
        title={t.export.button}
        onClick={() => toggle('export')}
      >
        <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
          <path
            d="M12 4v11m-4.5-4.5L12 15l4.5-4.5M5 19h14"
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
        className="view-button present-toggle"
        aria-expanded={open === 'present'}
        aria-label={t.present.button}
        title={t.present.button}
        onClick={() => toggle('present')}
      >
        <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
          <rect
            x="3"
            y="4"
            width="18"
            height="12"
            rx="2"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.7"
          />
          <path
            d="M12 16v4m-4 0h8M10 8l4 2-4 2z"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </button>
      <XrButton view={view} />
      {boundsOpen && <BoundsPanel onClose={close} />}
      <Suspense fallback={null}>
        {open === 'present' && <PresentationPanel view={view} onClose={close} />}
        {recordOpen && <RecordPanel view={view} onClose={close} />}
        {open === 'export' && <ExportPanel view={view} onClose={close} />}
      </Suspense>
    </div>
  );
}
