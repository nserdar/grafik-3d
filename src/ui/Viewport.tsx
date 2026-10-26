import { useEffect, useRef } from 'react';
import { SceneView } from '../scene/SceneView.ts';

export function Viewport({ onReady }: { onReady: (view: SceneView | null) => void }) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const view = new SceneView(ref.current!);
    // Geliştirirken konsoldan incelemek için.
    if (import.meta.env.DEV) Object.assign(window, { __scene: view });
    onReady(view);
    return () => {
      onReady(null);
      view.dispose();
    };
  }, [onReady]);

  return <div ref={ref} className="viewport" />;
}
