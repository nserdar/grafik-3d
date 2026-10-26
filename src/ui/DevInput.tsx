import { useEffect, useMemo, useState } from 'react';
import type { Bounds } from '../core/bounds.ts';
import { classify } from '../core/classify.ts';
import { buildMesh } from '../geometry/build.ts';
import type { MeshData } from '../geometry/mesh.ts';
import type { SceneView } from '../scene/SceneView.ts';
import { OBJECT_COLORS } from '../scene/objects.ts';

const ID = 'dev';

/** Satırı sınıflandırıp ağı üretir; durum satırında süreyi de gösterir. */
function plot(text: string, bounds: Bounds): { mesh: MeshData | null; status: string } {
  const entry = classify(text);
  if (entry.kind === 'error') {
    const { code, detail } = entry.issue;
    return { mesh: null, status: `hata: ${code}${detail ? ` (${detail})` : ''}` };
  }
  if ('deps' in entry && entry.deps.length > 0) {
    return { mesh: null, status: `parametreler 8. adımda: ${entry.deps.join(', ')}` };
  }
  const t0 = performance.now();
  const mesh = buildMesh(entry, bounds, {});
  const ms = performance.now() - t0;
  if (!mesh) {
    return { mesh, status: entry.kind === 'empty' ? '' : `${entry.kind}: henüz çizilmiyor` };
  }
  return {
    mesh,
    status: `${entry.kind} · ${mesh.indices.length / 3} üçgen · ${ms.toFixed(1)} ms`,
  };
}

/**
 * Geçici giriş kutusu: 7. adımdaki nesne listesi gelene kadar tek bir satırı çizer.
 */
export function DevInput({ view }: { view: SceneView }) {
  const [text, setText] = useState('z = sin(x)cos(y)');
  const { mesh, status } = useMemo(() => plot(text, view.getBounds()), [text, view]);

  useEffect(() => {
    if (mesh) view.setSurface(ID, mesh, { color: OBJECT_COLORS[0]!, opacity: 1 });
    else view.removeObject(ID);
  }, [mesh, view]);

  useEffect(() => () => view.removeObject(ID), [view]);

  return (
    <div className="dev-input">
      <input
        value={text}
        onChange={(e) => setText(e.target.value)}
        spellCheck={false}
        autoCapitalize="off"
        autoCorrect="off"
        aria-label="Denklem"
      />
      <output>{status}</output>
    </div>
  );
}
