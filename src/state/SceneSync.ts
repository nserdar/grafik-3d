import type { MeshJob } from '../geometry/jobs.ts';
import type { SceneView } from '../scene/SceneView.ts';
import type { SurfaceStyle } from '../scene/objects.ts';
import type { MeshClient } from '../worker/client.ts';
import { jobFor, resolveObjects } from './analyze.ts';
import type { PlotObject } from './objects.ts';

interface Known {
  /** Son tam çözünürlüklü işin özeti; aynıysa yeniden hesaplanmaz. */
  jobKey: string | null;
  /** Ekrandaki ağ kaba çözünürlükte mi (bırakınca tam çözünürlük gerekir)? */
  draft: boolean;
  style: SurfaceStyle;
}

/**
 * Nesne listesini sahneyle eşitler.
 *
 * - Denklem, kullandığı parametreler ya da t aralığı değişince ağ worker'da yeniden üretilir.
 * - Kullanıcı kaydırıcı sürüklerken (`interacting`) yalnızca değişen nesneler kaba
 *   çözünürlükte üretilir; bırakınca yalnızca kaba çizilmiş olanlar tam çözünürlüğe geçer.
 * - Yalnızca renk/görünürlük değişince ağ yeniden kurulmaz, malzeme güncellenir.
 * - Listeden çıkan satırların işleri iptal edilir ve sahneden silinir.
 */
export class SceneSync {
  private readonly known = new Map<string, Known>();

  constructor(
    private readonly view: SceneView,
    private readonly client: MeshClient,
    private readonly onFailed: (id: string, failed: boolean) => void,
    private readonly onMagnitude: (
      id: string,
      range: readonly [number, number] | null,
    ) => void = () => {},
  ) {}

  sync(objects: readonly PlotObject[], interacting: boolean) {
    const resolution = resolveObjects(objects);
    const bounds = this.view.getBounds();
    const scale = this.view.getScale();
    const seen = new Set<string>();

    for (const obj of objects) {
      seen.add(obj.id);
      const prev = this.known.get(obj.id);
      const job = jobFor(obj, bounds, resolution, 'full', scale);
      const jobKey = job ? JSON.stringify(job) : null;
      const style: SurfaceStyle = { color: obj.color, opacity: 1, visible: obj.visible };

      if (!prev || jobKey !== prev.jobKey) {
        const draft = interacting && job !== null;
        this.known.set(obj.id, { jobKey, draft, style });
        this.compute(obj.id, draft ? jobFor(obj, bounds, resolution, 'draft', scale) : job);
      } else if (prev.draft && !interacting) {
        this.known.set(obj.id, { jobKey, draft: false, style });
        this.compute(obj.id, job);
      } else {
        this.known.set(obj.id, { ...prev, style });
        if (!sameStyle(prev.style, style)) this.view.setStyle(obj.id, style);
      }
    }

    for (const id of [...this.known.keys()]) {
      if (seen.has(id)) continue;
      this.known.delete(id);
      this.client.cancel(id);
      this.view.removeObject(id);
      this.onMagnitude(id, null);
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
      this.onMagnitude(id, null);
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
        this.onMagnitude(id, mesh.instances?.magnitude ?? null);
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
