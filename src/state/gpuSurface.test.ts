import { ShaderLib } from 'three';
import { describe, expect, it } from 'vitest';
import { DEFAULT_BOUNDS, UNIT_SCALE } from '../core/bounds.ts';
import type { MeshJob } from '../geometry/jobs.ts';
import { gpuGrid, patchVertex, type GpuExplicitSpec } from '../scene/gpuExplicit.ts';
import type { SceneView } from '../scene/SceneView.ts';
import type { MeshClient } from '../worker/client.ts';
import { jobFor, resolveObjects } from './analyze.ts';
import { gpuExplicitSpec } from './gpuSurface.ts';
import { newObject, type PlotObject } from './objects.ts';
import { SceneSync } from './SceneSync.ts';

function rows(...latex: string[]): PlotObject[] {
  return latex.map((l, i) => ({ ...newObject(l), id: `r${i}` }));
}

function specOf(objects: PlotObject[], i = objects.length - 1) {
  const resolution = resolveObjects(objects);
  const job = jobFor(objects[i]!, DEFAULT_BOUNDS, resolution, 'full') as MeshJob;
  return gpuExplicitSpec(objects[i]!, job, resolution, DEFAULT_BOUNDS);
}

describe('GPU açık yüzey önizlemesi', () => {
  it('uygunluk: parametreli açık yüzey ve f(x, y) tanımı evet; eğrilik boyaması, örtük hayır', () => {
    const s = specOf(rows('a=2', 'z=a\\sin x\\cos y'));
    expect(s).toMatchObject({ axis: 'z', params: [2] });
    expect(s!.body).toContain('u_p[0]');
    expect(specOf(rows('f\\left(x,y\\right)=x^2-y^2'))?.axis).toBe('z');
    expect(specOf(rows('x=y^2'))?.axis).toBe('x');
    const curved = rows('z=x^2');
    curved[0] = { ...curved[0]!, shading: { ...curved[0]!.shading, colorMode: 'K' } };
    expect(specOf(curved)).toBeNull();
    expect(specOf(rows('x^2+y^2+z^2=4'))).toBeNull();
  });

  it('ızgara ve köşe yaması: eksen bileşeni gölgelendiricide, dört yer değişir', () => {
    const spec: GpuExplicitSpec = { axis: 'x', body: 'y*z', params: [], bounds: DEFAULT_BOUNDS };
    const grid = gpuGrid(spec, 4);
    expect(grid.positions.length).toBe(48);
    expect(grid.positions[0]).toBe(0); // x bileşeni 0
    expect(grid.normals[0]).toBe(1);
    const src = `#include <common>\n${ShaderLib.physical.vertexShader}\nvData = position;`;
    const out = patchVertex(src, spec);
    expect(out).toContain('float g_f(float y, float z) { return y*z; }');
    expect(out).toContain('vec3 transformed = g_pos;');
    expect(out).toContain('vData = g_pos;');
    expect(out).not.toContain('#include <beginnormal_vertex>');
    expect(out).not.toContain('#include <begin_vertex>');
  });

  it("SceneSync: sürüklemede worker yerine GPU; bırakınca tam iş worker'a", () => {
    const gpu: GpuExplicitSpec[] = [];
    const requests: MeshJob[] = [];
    const view = {
      getBounds: () => DEFAULT_BOUNDS,
      getScale: () => UNIT_SCALE,
      setSurface: () => {},
      setGpuSurface: (_id: string, spec: GpuExplicitSpec) => gpu.push(spec),
      setStyle: () => {},
      removeObject: () => {},
    } as unknown as SceneView;
    const client = {
      request: (_id: string, job: MeshJob) => requests.push(job),
      cancel: () => {},
    } as unknown as MeshClient;
    const sync = new SceneSync(view, client, () => {});
    const objects = rows('a=1', 'z=a x^2');
    sync.sync(objects, false);
    expect(requests).toHaveLength(2 - 1); // parametre satırı çizilmez
    const drag = [{ ...objects[0]!, latex: 'a=1.5' }, objects[1]!];
    sync.sync(drag, true);
    expect(gpu).toHaveLength(1);
    expect(gpu[0]!.params).toEqual([1.5]);
    expect(requests).toHaveLength(1);
    sync.sync(drag, false);
    expect(requests).toHaveLength(2);
    expect(requests[1]!.kind).toBe('explicit');
  });
});
