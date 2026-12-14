import type { MeshJob } from '../geometry/jobs.ts';
import type { SceneView } from '../scene/SceneView.ts';
import type { SurfaceStyle } from '../scene/objects.ts';
import type { MeshClient } from '../worker/client.ts';
import { isSurfaceFunction } from '../core/functions.ts';
import type { Bounds } from '../core/bounds.ts';
import { resolveShading, type ResolvedShading } from '../core/shading.ts';
import { analyze, entryOf, jobFor, resolveObjects, surfaceRanges } from './analyze.ts';
import type { DrawState, PlotObject } from './objects.ts';
import { gpuExplicitSpec, gpuImplicitSpec } from './gpuSurface.ts';
import type { GpuImplicitSpec } from '../scene/gpuMarching.ts';
import type { MeshData } from '../geometry/mesh.ts';

/** Örtük yüzeyi GPU'da üreten (WebGPU marching cubes); araya giren istekte null döner. */
export interface ImplicitGpu {
  run(key: string, spec: GpuImplicitSpec): Promise<MeshData | null>;
}

/** Hatalı satırın son geçerli çiziminin saydamlığı. */
export const STALE_OPACITY = 0.25;

interface Known {
  /** Son istenen tam çözünürlüklü işin özeti; aynıysa yeniden hesaplanmaz. */
  jobKey: string | null;
  /** Ekrandaki ağ kaba çözünürlükte mi (bırakınca tam çözünürlük gerekir)? */
  draft: boolean;
  /** Ekranda bu satırın bir çizimi var mı (güncel ya da soluk)? */
  shown: boolean;
  /** Satır hatalı: ekrandaki çizim son geçerli halidir, soluk gösterilir. */
  stale: boolean;
  color: string;
  visible: boolean;
  shading: ResolvedShading | null;
  /** Satırın kendi opaklığı (yüzey ayarı). */
  opacity: number;
}

/**
 * Nesne listesini sahneyle eşitler.
 *
 * - Denklem, kullandığı parametreler ya da t aralığı değişince ağ worker'da yeniden üretilir.
 * - Kullanıcı kaydırıcı sürüklerken (`interacting`) yalnızca değişen nesneler kaba
 *   çözünürlükte üretilir; bırakınca yalnızca kaba çizilmiş olanlar tam çözünürlüğe geçer.
 * - Yalnızca renk/görünürlük değişince ağ yeniden kurulmaz, malzeme güncellenir.
 * - Satır hatalıyken (yazım hatası, tanımsız ad, geçersiz aralık, hesaplama hatası) son
 *   geçerli çizim silinmez, soluk kalır: yazarken sahne yanıp sönmez. Satır boşaltılır ya da
 *   çizilmeyen bir türe (parametre gibi) dönerse çizim kalkar.
 * - Listeden çıkan satırların işleri iptal edilir ve sahneden silinir.
 */
export class SceneSync {
  private readonly known = new Map<string, Known>();
  /** Nesne başına son istek numarası: geç gelen GPU sonucu yenisinin üstüne yazılmasın. */
  private readonly ticket = new Map<string, number>();

  constructor(
    private readonly view: SceneView,
    private readonly client: MeshClient,
    private readonly onDrawState: (id: string, state: DrawState | null) => void,
    /** Hazırsa WebGPU marching cubes (sürüklemede örtük yüzeyler için). */
    private readonly implicitGpu: () => ImplicitGpu | null = () => null,
  ) {}

  private bump(id: string): number {
    const t = (this.ticket.get(id) ?? 0) + 1;
    this.ticket.set(id, t);
    return t;
  }

  sync(objects: readonly PlotObject[], interacting: boolean) {
    const resolution = resolveObjects(objects);
    const bounds = this.view.getBounds();
    const scale = this.view.getScale();
    const seen = new Set<string>();

    for (const obj of objects) {
      seen.add(obj.id);
      // Integral satırları çizilmez; çizim durumlarını (sonuç) IntegralSync yönetir.
      if (resolution.integrals[obj.id] || analyze(obj.latex).entry.kind === 'integral') continue;
      const prev = this.known.get(obj.id) ?? {
        jobKey: null,
        draft: false,
        shown: false,
        stale: false,
        color: obj.color,
        visible: obj.visible,
        shading: null,
        opacity: 1,
      };
      const job = jobFor(obj, bounds, resolution, 'full', scale);
      const jobKey = job ? JSON.stringify(job) : null;
      const shading = shadingFor(obj, resolution, bounds);
      const next: Known = {
        ...prev,
        color: obj.color,
        visible: obj.visible,
        shading,
        opacity: obj.shading.opacity,
      };
      const restyle =
        prev.color !== next.color ||
        prev.visible !== next.visible ||
        prev.opacity !== next.opacity ||
        JSON.stringify(prev.shading) !== JSON.stringify(shading);
      this.known.set(obj.id, next);

      if (!job) {
        this.client.cancel(obj.id);
        this.bump(obj.id);
        next.jobKey = null;
        next.draft = false;
        if (next.shown && failing(obj)) {
          this.markStale(obj.id, next);
        } else {
          this.clear(obj.id, next);
        }
      } else if (jobKey !== prev.jobKey) {
        next.jobKey = jobKey;
        next.draft = interacting;
        // Sürüklemede açık yüzey GPU'da: worker'a iş gitmez, yalnızca tekdüzeler değişir
        const gpu = interacting ? gpuExplicitSpec(obj, job, resolution, bounds) : null;
        if (gpu) {
          this.client.cancel(obj.id);
          next.shown = true;
          next.stale = false;
          this.view.setGpuSurface(obj.id, gpu, this.style(next));
          continue;
        }
        const draft = interacting ? jobFor(obj, bounds, resolution, 'draft', scale)! : job;
        // Sürüklemede örtük yüzey WebGPU'da (128³); olmazsa kaba worker işi
        const runner = interacting ? this.implicitGpu() : null;
        const implicit = runner ? gpuImplicitSpec(obj, job, resolution, bounds) : null;
        if (runner && implicit) {
          this.client.cancel(obj.id);
          this.runGpu(obj.id, runner, implicit, draft);
          if (restyle) this.applyStyle(obj.id);
          continue;
        }
        this.compute(obj.id, draft);
        // Yeni sonuç gelene kadar eski çizim stilini korur (soluksa soluk).
        if (restyle) this.applyStyle(obj.id);
      } else if (prev.draft && !interacting) {
        next.draft = false;
        this.compute(obj.id, job);
      } else if (restyle) {
        this.applyStyle(obj.id);
      }
    }

    for (const id of [...this.known.keys()]) {
      if (seen.has(id)) continue;
      this.known.delete(id);
      this.client.cancel(id);
      this.bump(id);
      this.view.removeObject(id);
      this.onDrawState(id, null);
    }
  }

  dispose() {
    for (const id of this.known.keys()) {
      this.client.cancel(id);
      this.view.removeObject(id);
    }
    this.known.clear();
  }

  private style(k: Known): SurfaceStyle {
    return {
      color: k.color,
      opacity: (k.stale ? STALE_OPACITY : 1) * k.opacity,
      visible: k.visible,
      ...(k.shading ? { shading: k.shading } : {}),
    };
  }

  private applyStyle(id: string) {
    const k = this.known.get(id);
    if (k?.shown) this.view.setStyle(id, this.style(k));
  }

  private markStale(id: string, k: Known) {
    if (!k.stale) {
      k.stale = true;
      this.view.setStyle(id, this.style(k));
    } else {
      this.applyStyle(id);
    }
    this.onDrawState(id, { stale: true });
  }

  private clear(id: string, k: Known) {
    k.shown = false;
    k.stale = false;
    this.view.removeObject(id);
    this.onDrawState(id, null);
  }

  private runGpu(id: string, runner: ImplicitGpu, spec: GpuImplicitSpec, fallback: MeshJob) {
    const ticket = this.bump(id);
    void runner.run(id, spec).then((mesh) => {
      if (this.ticket.get(id) !== ticket) return;
      const k = this.known.get(id);
      if (!k) return;
      if (!mesh) {
        this.compute(id, fallback);
        return;
      }
      k.shown = true;
      k.stale = false;
      this.view.setSurface(id, mesh, this.style(k));
      this.onDrawState(id, null);
    });
  }

  private compute(id: string, job: MeshJob) {
    this.bump(id);
    this.client.request(
      id,
      job,
      ({ mesh }) => {
        // Sonuç gelene kadar renk ya da görünürlük değişmiş olabilir: güncel stili kullan.
        const k = this.known.get(id);
        if (!k) return;
        k.shown = true;
        k.stale = false;
        this.view.setSurface(id, mesh, this.style(k));
        // Renk ölçeği: okların |F| aralığı, ok yoksa akım çizgilerininki.
        const stream = mesh.extras?.find((e) => e.role === 'stream');
        const map = mesh.extras?.find((e) => e.role === 'map');
        const magnitude = mesh.instances?.count ? mesh.instances.magnitude : stream?.range;
        const state = {
          ...(mesh.particle ? { particle: mesh.particle } : {}),
          ...(mesh.frenet ? { frenet: mesh.frenet } : {}),
          ...(magnitude ? { magnitude } : {}),
          ...(map?.range ? { mapRange: map.range } : {}),
          ...(map?.contourStep ? { mapStep: map.contourStep } : {}),
          ...(mesh.curvatureRange ? { curvature: mesh.curvatureRange } : {}),
          ...(mesh.curvatureStats ? { curvatureStats: mesh.curvatureStats } : {}),
          ...(mesh.distance ? { distance: mesh.distance } : {}),
          ...(mesh.range && !mesh.role ? { flowRange: mesh.range } : {}),
        };
        this.onDrawState(id, Object.keys(state).length ? state : null);
      },
      () => {
        const k = this.known.get(id);
        if (!k) return;
        // Hesaplanamadı: önceki çizim varsa soluk kalır. İş anahtarı kalır, aynı iş tekrar denenmez.
        if (k.shown) {
          k.stale = true;
          this.view.setStyle(id, this.style(k));
        }
        this.onDrawState(id, k.shown ? { failed: true, stale: true } : { failed: true });
      },
    );
  }
}

/** Satırın boyama değerleri (yüzey ve eğrilerde); girdi hatalıysa null. */
function shadingFor(
  obj: PlotObject,
  resolution: ReturnType<typeof resolveObjects>,
  bounds: Bounds,
): ResolvedShading | null {
  const entry = entryOf(obj, resolution);
  if (entry.kind === 'function' && !isSurfaceFunction(entry)) return null;
  return resolveShading(
    obj.shading,
    entry,
    bounds,
    surfaceRanges(obj, entry, resolution.values, bounds) ?? undefined,
  );
}

/** Satır çizilebilir bir türdeyken hatalı mı (yoksa boş ya da çizilmeyen bir tür mü)? */
function failing(obj: PlotObject): boolean {
  const raw = analyze(obj.latex).entry;
  if (raw.kind === 'error') return true;
  if (raw.kind === 'empty' || raw.kind === 'parameter') return false;
  // f(x, y) yüzey olarak çizilir; diğer fonksiyon tanımları çizilmez.
  if (raw.kind === 'function') return isSurfaceFunction(raw);
  // Çizilebilir tür ama iş yok: tanımsız ad, açılım hatası, geçersiz aralık ya da dilim.
  return true;
}
