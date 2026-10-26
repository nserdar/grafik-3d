import { useEffect, useState } from 'react';
import type { SceneView } from '../scene/SceneView.ts';
import { useObjects } from '../state/objects.ts';
import { SceneSync } from '../state/SceneSync.ts';
import { getMeshClient } from '../worker/client.ts';
import { ObjectPanel } from './ObjectPanel.tsx';
import { ViewToolbar } from './ViewToolbar.tsx';
import { Viewport } from './Viewport.tsx';

export function App() {
  const [view, setView] = useState<SceneView | null>(null);

  // Liste → sahne. React'in yeniden çizimine bağlı değil: store'a doğrudan abone olur.
  useEffect(() => {
    if (!view) return;
    const store = useObjects;
    const sync = new SceneSync(view, getMeshClient(), store.getState().setFailed);
    sync.sync(store.getState().objects, store.getState().interacting);
    const unsubscribe = store.subscribe((s, prev) => {
      if (s.objects !== prev.objects || s.interacting !== prev.interacting) {
        sync.sync(s.objects, s.interacting);
      }
    });
    return () => {
      unsubscribe();
      sync.dispose();
    };
  }, [view]);

  return (
    <main className="app">
      <ObjectPanel />
      <div className="stage">
        <Viewport onReady={setView} />
        {view && <ViewToolbar view={view} />}
      </div>
    </main>
  );
}
