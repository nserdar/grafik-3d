import type { MeshJob } from '../geometry/jobs.ts';
import type { SceneView } from '../scene/SceneView.ts';
import type { SurfaceStyle } from '../scene/objects.ts';
import type { MeshClient } from '../worker/client.ts';
import { jobFor } from './analyze.ts';
import type { PlotObject } from './objects.ts';

interface Known {
  /** Son gönderilen işin özeti; aynıysa yeniden hesaplanmaz. */
  jobKey: string | null;
  style: SurfaceStyle;
}

/**
 * Nesne listesini sahneyle eşitler.
 *
 * - Denklem ya da t aralığı değişince (iş özeti farklıysa) ağ worker'da yeniden üretilir.
 * - Yalnızca renk/görünürlük değişince ağ yeniden kurulmaz, malzeme güncellenir.
 * - Listeden çıkan satırların işleri iptal edilir ve sahneden silinir.
 */
export class SceneSync {
  private readonly known = new Map<string, Known>();

  constructor(
    private readonly view: SceneView,
    private readonly client: MeshClient,
    private readonly onFailed: (id: string, failed: boolean) => void,
  ) {}

  sync(objects: readonly PlotObject[]) {
    const seen = new Set<string>();
    for (const obj of objects) {
      seen.add(obj.id);
      const prev = this.known.get(obj.id);
      const job = jobFor(obj, this.view.getBounds());
      const jobKey = job ? JSON.stringify(job) : null;
      const style: SurfaceStyle = { color: obj.color, opacity: 1, visible: obj.visible };
      this.known.set(obj.id, { jobKey, style });

      if (jobKey !== (prev?.jobKey ?? null) || !prev) {
        this.compute(obj.id, job);
      } else if (!sameStyle(prev.style, style)) {
        this.view.setStyle(obj.id, style);
      }
    }

    for (const id of [...this.known.keys()]) {
      if (seen.has(id)) continue;
      this.known.delete(id);
      this.client.cancel(id);
      this.view.removeObject(id);
    }
  }

  dispose() {
    for (const id of this.known.keys()) {
      this.client.cancel(id);
      this.view.removeObject(id);
    }
    this.known.clear();
  }

  private compute(id: string, job: MeshJob | null) {
    if (!job) {
      this.client.cancel(id);
      this.view.removeObject(id);
      this.onFailed(id, false);
      return;
    }
    this.client.request(
      id,
      job,
      ({ mesh }) => {
        // Sonuç gelene kadar renk ya da görünürlük değişmiş olabilir: güncel stili kullan.
        const style = this.known.get(id)?.style;
        if (!style) return;
        this.view.setSurface(id, mesh, style);
        this.onFailed(id, false);
      },
      () => {
        this.view.removeObject(id);
        this.onFailed(id, true);
      },
    );
  }
}

function sameStyle(a: SurfaceStyle, b: SurfaceStyle) {
  return a.color === b.color && a.opacity === b.opacity && a.visible === b.visible;
}
