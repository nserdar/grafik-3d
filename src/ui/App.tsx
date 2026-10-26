import { MathfieldElement } from 'mathlive';
import { useCallback, useEffect, useState } from 'react';
import { displayScale } from '../core/bounds.ts';
import { useLang } from '../i18n/index.ts';
import type { SceneView } from '../scene/SceneView.ts';
import { useObjects } from '../state/objects.ts';
import { startUrlSync, takePendingCamera } from '../state/sceneUrl.ts';
import { useSettings } from '../state/settings.ts';
import { SceneSync } from '../state/SceneSync.ts';
import { getMeshClient } from '../worker/client.ts';
import { ObjectPanel } from './ObjectPanel.tsx';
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
  useEffect(() => {
    if (!view) return;
    const store = useObjects;
    const sync = new SceneSync(
      view,
      getMeshClient(),
      store.getState().setFailed,
      store.getState().setMagnitude,
    );
    const resync = () => sync.sync(store.getState().objects, store.getState().interacting);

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

    const unsubscribeObjects = store.subscribe((s, prev) => {
      if (s.objects !== prev.objects || s.interacting !== prev.interacting) resync();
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
      sync.dispose();
    };
  }, [view]);

  return (
    <main className="app">
      <ObjectPanel onInsetChange={onInsetChange} />
      <div className="stage">
        <Viewport onReady={setView} />
        {view && <ViewToolbar view={view} />}
      </div>
    </main>
  );
}
