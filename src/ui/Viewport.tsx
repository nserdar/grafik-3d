import { useEffect, useRef, useState } from 'react';
import { formatNumber } from '../core/format.ts';
import { useT } from '../i18n/index.ts';
import { SceneView } from '../scene/SceneView.ts';
import { usePresentation } from '../state/presentation.ts';
import { announce } from './announce.ts';
import { canvasAction } from './canvasKeys.ts';
import { probeSpeech } from './probeSpeech.ts';
import { resolveObjects } from '../state/analyze.ts';
import { useObjects } from '../state/objects.ts';
import { probeOf } from '../state/probe.ts';
import { keyboardProbe, stepProbe } from '../state/probeKeys.ts';
import { useSettings } from '../state/settings.ts';
import { SUMMARY_ID } from './SceneSummary.tsx';

const KEYS_ID = 'canvas-keys';
/** Klavyeyle art arda basılan tuşlarda görünüm bir kez, durunca duyurulur. */
const VIEW_ANNOUNCE_MS = 500;

export function Viewport({ onReady }: { onReady: (view: SceneView | null) => void }) {
  const t = useT();
  const ref = useRef<HTMLDivElement>(null);
  const viewRef = useRef<SceneView | null>(null);
  const announceTimer = useRef(0);
  const [focused, setFocused] = useState(false);

  useEffect(() => {
    const view = new SceneView(ref.current!);
    viewRef.current = view;
    // Geliştirirken konsoldan incelemek için.
    if (import.meta.env.DEV) Object.assign(window, { __scene: view });
    onReady(view);
    return () => {
      viewRef.current = null;
      onReady(null);
      view.dispose();
    };
  }, [onReady]);

  const announceView = () => {
    clearTimeout(announceTimer.current);
    announceTimer.current = window.setTimeout(() => {
      const view = viewRef.current;
      if (!view) return;
      const { azimuth, elevation, distance } = view.describeView();
      announce(t.a11y.view(azimuth, elevation, formatNumber(distance, 1)));
    }, VIEW_ANNOUNCE_MS);
  };

  /** Klavyeyle prob: ilk açık probu taşır, durunca yeni değerleri duyurur. */
  const moveProbe = (move: { dx: number; dy: number; turn: number }) => {
    const { objects, update } = useObjects.getState();
    const bounds = useSettings.getState().bounds;
    const resolution = resolveObjects(objects);
    const target = keyboardProbe(objects, resolution, bounds);
    if (!target) {
      announce(t.a11y.noProbe);
      return;
    }
    const next = stepProbe(target.obj, resolution, bounds, move);
    if (!next) return;
    update(target.obj.id, { probe: next });
    clearTimeout(announceTimer.current);
    announceTimer.current = window.setTimeout(() => {
      const objs = useObjects.getState().objects;
      const obj = objs.find((o) => o.id === target.obj.id);
      const p = obj && probeOf(obj, resolveObjects(objs), useSettings.getState().bounds);
      if (p) announce(probeSpeech(p, t));
    }, VIEW_ANNOUNCE_MS);
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    const view = viewRef.current;
    const action = view && canvasAction(e);
    if (!view || !action) return;
    // Sunumda oklar adım değiştirir (sunum çubuğu dinler)
    if (usePresentation.getState().presenting && e.key.startsWith('Arrow')) return;
    e.preventDefault();
    e.stopPropagation();
    if (action.type === 'orbit') view.orbitBy(action.azimuth, action.elevation);
    else if (action.type === 'zoom') view.zoomBy(action.factor);
    else if (action.type === 'pan') view.panBy(action.dx, action.dy);
    else if (action.type === 'view') view.setView(action.preset);
    else if (action.type === 'probe') {
      moveProbe(action);
      return;
    } else {
      // Özet ve tuşlar: gizli özet bölgesinin metni duyurulur
      const summary = document.getElementById(SUMMARY_ID)?.textContent ?? '';
      announce(`${summary} ${t.a11y.keys}`);
      return;
    }
    announceView();
  };

  return (
    <>
      <div
        ref={ref}
        className="viewport"
        tabIndex={0}
        role="application"
        aria-roledescription={t.a11y.canvasRole}
        aria-label={t.a11y.canvasLabel}
        aria-describedby={`${SUMMARY_ID} ${KEYS_ID}`}
        onKeyDown={onKeyDown}
        onFocus={(e) =>
          setFocused(e.target === e.currentTarget && e.currentTarget.matches(':focus-visible'))
        }
        onBlur={() => setFocused(false)}
      />
      <div id={KEYS_ID} className={`canvas-keys${focused ? ' visible' : ''}`}>
        {t.a11y.keys}
      </div>
    </>
  );
}
