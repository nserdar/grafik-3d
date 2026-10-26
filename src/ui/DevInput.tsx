import { useEffect, useMemo, useState } from 'react';
import type { Bounds } from '../core/bounds.ts';
import { classify } from '../core/classify.ts';
import { jobFromEntry, type MeshJob } from '../geometry/jobs.ts';
import type { SceneView } from '../scene/SceneView.ts';
import { OBJECT_COLORS } from '../scene/objects.ts';
import { getMeshClient } from '../worker/client.ts';

const ID = 'dev';

/** Satırı sınıflandırıp worker işine çevirir; çizilemiyorsa nedenini döndürür. */
function prepare(text: string, bounds: Bounds): { job: MeshJob | null; status: string } {
  const entry = classify(text);
  if (entry.kind === 'error') {
    const { code, detail } = entry.issue;
    return { job: null, status: `hata: ${code}${detail ? ` (${detail})` : ''}` };
  }
  if ('deps' in entry && entry.deps.length > 0) {
    return { job: null, status: `parametreler 8. adımda: ${entry.deps.join(', ')}` };
  }
  const job = jobFromEntry(entry, bounds, {});
  if (!job) return { job, status: entry.kind === 'empty' ? '' : `${entry.kind}: henüz çizilmiyor` };
  return { job, status: '' };
}

/**
 * Geçici giriş kutusu: 7. adımdaki nesne listesi gelene kadar tek bir satırı çizer.
 */
export function DevInput({ view }: { view: SceneView }) {
  const [text, setText] = useState('z = sin(x)cos(y)');
  const [result, setResult] = useState('');
  const { job, status } = useMemo(() => prepare(text, view.getBounds()), [text, view]);

  useEffect(() => {
    const client = getMeshClient();
    if (!job) {
      client.cancel(ID);
      view.removeObject(ID);
      return;
    }
    client.request(
      ID,
      job,
      ({ mesh, ms }) => {
        view.setSurface(ID, mesh, { color: OBJECT_COLORS[0]!, opacity: 1 });
        setResult(`${job.kind} · ${mesh.indices.length / 3} üçgen · worker ${ms.toFixed(1)} ms`);
      },
      (e) => setResult(`worker hatası: ${e instanceof Error ? e.message : String(e)}`),
    );
  }, [job, view]);

  useEffect(
    () => () => {
      getMeshClient().cancel(ID);
      view.removeObject(ID);
    },
    [view],
  );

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
      <output>{job ? result : status}</output>
    </div>
  );
}
