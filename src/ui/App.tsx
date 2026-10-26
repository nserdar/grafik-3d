import { useState } from 'react';
import type { SceneView } from '../scene/SceneView.ts';
import { DevInput } from './DevInput.tsx';
import { Viewport } from './Viewport.tsx';

export function App() {
  const [view, setView] = useState<SceneView | null>(null);

  return (
    <main className="app">
      <Viewport onReady={setView} />
      {view && <DevInput view={view} />}
    </main>
  );
}
