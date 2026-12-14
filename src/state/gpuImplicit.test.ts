import { describe, expect, it } from 'vitest';
import { DEFAULT_BOUNDS, UNIT_SCALE } from '../core/bounds.ts';
import type { MeshJob } from '../geometry/jobs.ts';
import type { MeshData } from '../geometry/mesh.ts';
import { marchingShader, splitVertices, type GpuImplicitSpec } from '../scene/gpuMarching.ts';
import type { SceneView } from '../scene/SceneView.ts';
import type { MeshClient } from '../worker/client.ts';
import { jobFor, resolveObjects } from './analyze.ts';
import { gpuImplicitSpec } from './gpuSurface.ts';
import { newObject, type PlotObject } from './objects.ts';
import { SceneSync } from './SceneSync.ts';

function rows(...latex: string[]): PlotObject[] {
  return latex.map((l, i) => ({ ...newObject(l), id: `r${i}` }));
}

function specOf(objects: PlotObject[], i = objects.length - 1) {
  const resolution = resolveObjects(objects);
  const job = jobFor(objects[i]!, DEFAULT_BOUNDS, resolution, 'full') as MeshJob;
  return gpuImplicitSpec(objects[i]!, job, resolution, DEFAULT_BOUNDS);
}

const tick = () => new Promise((r) => setTimeout(r, 0));

describe('WebGPU marching cubes önizlemesi', () => {
  it('uygunluk: parametreli örtük yüzey evet; açık yüzey ve eğrilik boyaması hayır', () => {
    const s = specOf(rows('r=2', 'x^2+y^2+z^2=r^2'))!;
    expect(s.params).toEqual([2]);
    expect(s.body).toContain('u_p[0][0]');
    expect(specOf(rows('z=x^2'))).toBeNull();
    const curved = rows('x^2+y^2+z^2=4');
    curved[0] = { ...curved[0]!, shading: { ...curved[0]!.shading, colorMode: 'K' } };
    expect(specOf(curved)).toBeNull();
  });

  it('gölgelendirici gövdeyi ve WGSL yardımcılarını içerir; köşe verisi bölünür', () => {
    const code = marchingShader('(x-1.0)');
    expect(code).toContain('f32((x-1.0))');
    expect(code).toContain('fn g_finite');
    expect(code).not.toContain('BODY');
    const m = splitVertices(Float32Array.from([1, 2, 3, 0, 0, 1, 4, 5, 6, 1, 0, 0]), 2);
    expect([...m.positions]).toEqual([1, 2, 3, 4, 5, 6]);
    expect([...m.normals]).toEqual([0, 0, 1, 1, 0, 0]);
    expect([...m.indices]).toEqual([0, 1]);
  });

  it('SceneSync: sürüklemede GPU, başarısızsa kaba worker işi; bırakınca geç sonuç yok sayılır', async () => {
    const surfaces: MeshData[] = [];
    const requests: MeshJob[] = [];
    const view = {
      getBounds: () => DEFAULT_BOUNDS,
      getScale: () => UNIT_SCALE,
      setSurface: (_id: string, m: MeshData) => surfaces.push(m),
      setStyle: () => {},
      removeObject: () => {},
    } as unknown as SceneView;
    const client = {
      request: (_id: string, job: MeshJob) => requests.push(job),
      cancel: () => {},
    } as unknown as MeshClient;
    const pending: ((m: MeshData | null) => void)[] = [];
    const specs: GpuImplicitSpec[] = [];
    const runner = {
      run: (_key: string, spec: GpuImplicitSpec) => {
        specs.push(spec);
        return new Promise<MeshData | null>((r) => pending.push(r));
      },
    };
    const sync = new SceneSync(
      view,
      client,
      () => {},
      () => runner,
    );
    const objects = rows('r=1', 'x^2+y^2+z^2=r^2');
    sync.sync(objects, false);
    expect(requests).toHaveLength(1);

    const mesh = splitVertices(new Float32Array(18), 3);
    sync.sync([{ ...objects[0]!, latex: 'r=1.5' }, objects[1]!], true);
    expect(specs.at(-1)!.params).toEqual([1.5]);
    expect(requests).toHaveLength(1);
    pending.shift()!(mesh);
    await tick();
    expect(surfaces).toEqual([mesh]);

    // GPU olmadı (derlenemedi): kaba worker işi
    sync.sync([{ ...objects[0]!, latex: 'r=1.6' }, objects[1]!], true);
    pending.shift()!(null);
    await tick();
    expect(requests).toHaveLength(2);
    expect((requests[1] as { resolution: number }).resolution).toBeLessThan(64);

    // Bırakmadan önce istenen GPU sonucu bırakmadan sonra gelirse tam ağın üstüne yazmaz
    const drag = [{ ...objects[0]!, latex: 'r=1.7' }, objects[1]!];
    sync.sync(drag, true);
    sync.sync(drag, false);
    expect(requests).toHaveLength(3);
    pending.shift()!(mesh);
    await tick();
    expect(surfaces).toHaveLength(1);
  });
});
