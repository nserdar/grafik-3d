import { useEffect, useRef } from 'react';
import { SceneView } from '../scene/SceneView.ts';

export function Viewport() {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const view = new SceneView(ref.current!);
    // Geliştirirken konsoldan incelemek için.
    if (import.meta.env.DEV) Object.assign(window, { __scene: view });
    return () => view.dispose();
  }, []);

  return <div ref={ref} className="viewport" />;
}
