import { MathfieldElement } from 'mathlive';
import { useCallback, useEffect, useState } from 'react';
import { displayScale } from '../core/bounds.ts';
import { useLang } from '../i18n/index.ts';
import type { SceneView } from '../scene/SceneView.ts';
import { useObjects } from '../state/objects.ts';
import { startUrlSync, takePendingCamera } from '../state/sceneUrl.ts';
import { useSettings } from '../state/settings.ts';
import { isManualClock, onManualClockChange, startClock } from '../state/clock.ts';
import { onHistoryKey, startHistory } from '../state/history.ts';
import { ProbeSync } from '../state/ProbeSync.ts';
import { CurlSync } from '../state/CurlSync.ts';
import { FluxSync } from '../state/FluxSync.ts';
import { IntegralSync } from '../state/IntegralSync.ts';
import { PointDragSync } from '../state/PointDragSync.ts';
import { StreamSync } from '../state/StreamSync.ts';
import { SceneSync } from '../state/SceneSync.ts';
import { getMeshClient } from '../worker/client.ts';
import { ObjectPanel } from './ObjectPanel.tsx';
import { ProbeHud } from './ProbeHud.tsx';
import { ViewToolbar } from './ViewToolbar.tsx';
import { Viewport } from './Viewport.tsx';

export function App() {
  const [view, setView] = useState<SceneView | null>(null);
  const lang = useLang((s) => s.lang);
  // Telefonda panel sahnenin altını kaplar; sahne görünen kısma ortalanır.
  const onInsetChange = useCallback((px: number) => view?.setBottomInset(px), [view]);

  // Ekran okuyucular ve MathLive doğru dili kullansın.
  useEffect(() => {
    document.documentElement.lang = lang;
    // MathLive'ın kendi metinleri (sanal klavye ipuçları vb.)
    MathfieldElement.locale = lang;
  }, [lang]);

  // Liste → sahne. React'in yeniden çizimine bağlı değil: store'a doğrudan abone olur.
  // Geri al / yinele: açılıştaki sahne (bağlantıdan yüklenmiş olabilir) ilk adımdır.
  useEffect(() => {
    const stop = startHistory();
    window.addEventListener('keydown', onHistoryKey);
    return () => {
      window.removeEventListener('keydown', onHistoryKey);
      stop();
    };
  }, []);

  useEffect(() => {
    if (!view) return;
    const store = useObjects;
    const sync = new SceneSync(view, getMeshClient(), store.getState().setDrawState);
    // Sürükleme ya da oynatma sırasında kaba çözünürlük (video kaydında oynatma tam çözünürlükte).
    const resync = () => {
      const { objects, interacting, playing } = store.getState();
      sync.sync(objects, interacting || (Object.keys(playing).length > 0 && !isManualClock()));
    };

    // Görüntü kutusu → sahne; ardından tüm nesneler yeni kutuda yeniden üretilir.
    const applyBounds = () => {
      const { bounds, equalScale } = useSettings.getState();
      view.setBounds(bounds, displayScale(bounds, equalScale));
    };
    // Bağlantıdan gelen kamera, kutu kurulduktan sonra (setBounds kamerayı yeniden sığdırır).
    const applyPendingCamera = () => {
      const camera = takePendingCamera();
      if (camera) view.setCamera(camera.position, camera.target);
    };
    applyBounds();
    applyPendingCamera();
    resync();
    const urlSync = startUrlSync(view, applyPendingCamera);
    const stopClock = startClock();
    const offManualClock = onManualClockChange(resync);
    const probes = new ProbeSync(view);
    const streams = new StreamSync(view);
    const fluxes = new FluxSync(view);
    const curls = new CurlSync(view);
    const pointDrags = new PointDragSync(view);
    const integrals = new IntegralSync(getMeshClient(), () => view.getBounds());

    const unsubscribeObjects = store.subscribe((s, prev) => {
      if (
        s.objects !== prev.objects ||
        s.interacting !== prev.interacting ||
        s.playing !== prev.playing
      ) {
        resync();
      }
    });
    const unsubscribeSettings = useSettings.subscribe((s, prev) => {
      if (s.bounds !== prev.bounds || s.equalScale !== prev.equalScale) {
        applyBounds();
        resync();
      }
    });
    return () => {
      unsubscribeObjects();
      unsubscribeSettings();
      urlSync.stop();
      stopClock();
      offManualClock();
      probes.dispose();
      streams.dispose();
      fluxes.dispose();
      curls.dispose();
      pointDrags.dispose();
      integrals.dispose();
      sync.dispose();
    };
  }, [view]);

  return (
    <main className="app">
      <ObjectPanel onInsetChange={onInsetChange} />
      <div className="stage">
        <Viewport onReady={setView} />
        {view && <ViewToolbar view={view} />}
        {view && <ProbeHud />}
      </div>
    </main>
  );
}
