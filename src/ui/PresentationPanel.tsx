import { useEffect, useRef, useState } from 'react';
import { useT } from '../i18n/index.ts';
import type { SceneView } from '../scene/SceneView.ts';
import { embedCode } from '../state/embed.ts';
import { captureStep, goToStep, usePresentation } from '../state/presentation.ts';
import { currentScene } from '../state/sceneUrl.ts';

/** Sunumu başlatır: tam ekran (izin verilirse) ve ilk adım ya da son gidilen adım. */
export function startPresentation(view: SceneView) {
  const { steps, index, setPresenting } = usePresentation.getState();
  if (steps.length === 0) return;
  document.documentElement.requestFullscreen?.().catch(() => {});
  setPresenting(true);
  goToStep(view, index ?? 0);
}

/** Sunum adımlarının listesi: ekle, güncelle, sırala, sil; sunumu başlat; gömme kodu. */
export function PresentationPanel({ view, onClose }: { view: SceneView; onClose: () => void }) {
  const t = useT();
  const steps = usePresentation((s) => s.steps);
  const index = usePresentation((s) => s.index);
  const { addStep, replaceStep, removeStep, moveStep } = usePresentation.getState();
  const [copied, setCopied] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    const onPointer = (e: PointerEvent) => {
      const target = e.target as Element;
      if (ref.current?.contains(target) || target.closest?.('.present-toggle')) return;
      onClose();
    };
    document.addEventListener('keydown', onKey);
    document.addEventListener('pointerdown', onPointer);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('pointerdown', onPointer);
    };
  }, [onClose]);

  const code = embedCode(currentScene(view), `${location.origin}${location.pathname}`);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // pano izni yok: kullanıcı alandan kopyalar
    }
  };

  return (
    <div className="bounds-panel record-panel" ref={ref} role="dialog" aria-label={t.present.title}>
      <div className="bounds-title">{t.present.title}</div>
      <p className="record-hint">{t.present.hint}</p>
      {steps.length === 0 ? (
        <p className="record-hint">{t.present.empty}</p>
      ) : (
        <ol className="present-steps">
          {steps.map((_, i) => (
            <li key={i} className={i === index ? 'active' : ''}>
              <button type="button" className="present-go" onClick={() => goToStep(view, i)}>
                {t.present.step(i + 1)}
              </button>
              <IconButton label={t.present.up} disabled={i === 0} onClick={() => moveStep(i, -1)}>
                ↑
              </IconButton>
              <IconButton
                label={t.present.down}
                disabled={i === steps.length - 1}
                onClick={() => moveStep(i, 1)}
              >
                ↓
              </IconButton>
              <IconButton
                label={t.present.replace}
                onClick={() => replaceStep(i, captureStep(view))}
              >
                ⟳
              </IconButton>
              <IconButton label={t.present.remove} onClick={() => removeStep(i)}>
                ✕
              </IconButton>
            </li>
          ))}
        </ol>
      )}
      <button
        type="button"
        className="record-link"
        onClick={() => addStep(captureStep(view), index === null ? undefined : index + 1)}
      >
        + {t.present.add}
      </button>
      <button
        type="button"
        className="record-start"
        disabled={steps.length === 0}
        onClick={() => {
          onClose();
          startPresentation(view);
        }}
      >
        ▶ {t.present.start}
      </button>

      <div className="bounds-title export-section">{t.present.embed}</div>
      <p className="record-hint">{t.present.embedHint}</p>
      <textarea
        className="present-code"
        readOnly
        rows={3}
        value={code}
        onFocus={(e) => e.target.select()}
        aria-label={t.present.embed}
      />
      <button type="button" className="record-link" onClick={() => void copy()}>
        {copied ? t.present.copied : t.present.copy}
      </button>
    </div>
  );
}

function IconButton({
  label,
  disabled,
  onClick,
  children,
}: {
  label: string;
  disabled?: boolean;
  onClick: () => void;
  children: string;
}) {
  return (
    <button
      type="button"
      className="present-icon"
      aria-label={label}
      title={label}
      disabled={disabled}
      onClick={onClick}
    >
      {children}
    </button>
  );
}
