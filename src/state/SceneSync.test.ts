import { describe, expect, it } from 'vitest';
import { DEFAULT_BOUNDS, UNIT_SCALE } from '../core/bounds.ts';
import type { MeshJob } from '../geometry/jobs.ts';
import type { MeshData } from '../geometry/mesh.ts';
import type { SceneView } from '../scene/SceneView.ts';
import type { SurfaceStyle } from '../scene/objects.ts';
import type { MeshClient } from '../worker/client.ts';
import type { MeshResult } from '../worker/mesh.worker.ts';
import { newObject, type DrawState, type PlotObject } from './objects.ts';
import { SceneSync, STALE_OPACITY } from './SceneSync.ts';

const MESH: MeshData = {
  positions: new Float32Array(9),
  normals: new Float32Array(9),
  indices: new Uint32Array([0, 1, 2]),
};

/** Sahne ve worker yerine kayıt tutan sahteler; işler elle bitirilir. */
function setup() {
  const shown = new Map<string, SurfaceStyle>();
  let surfaces = 0;
  const view = {
    getBounds: () => DEFAULT_BOUNDS,
    getScale: () => UNIT_SCALE,
    setSurface: (id: string, _data: MeshData, style: SurfaceStyle) => {
      surfaces++;
      shown.set(id, style);
    },
    setStyle: (id: string, style: SurfaceStyle) => {
      if (shown.has(id)) shown.set(id, style);
    },
    removeObject: (id: string) => shown.delete(id),
  } as unknown as SceneView;

  const pending = new Map<string, { done: (r: MeshResult) => void; fail: (e: unknown) => void }>();
  const requests: MeshJob[] = [];
  const client = {
    request: (
      id: string,
      job: MeshJob,
      done: (r: MeshResult) => void,
      fail: (e: unknown) => void,
    ) => {
      requests.push(job);
      pending.set(id, { done, fail });
    },
    cancel: (id: string) => pending.delete(id),
  } as unknown as MeshClient;

  const states = new Map<string, DrawState>();
  const sync = new SceneSync(view, client, (id, s) => {
    if (s) states.set(id, s);
    else states.delete(id);
  });

  const finish = (id: string) => {
    pending.get(id)!.done({ mesh: MESH, ms: 0 });
    pending.delete(id);
  };
  const fail = (id: string) => {
    pending.get(id)!.fail(new Error('x'));
    pending.delete(id);
  };
  return { scene: sync, shown, states, requests, pending, finish, fail, surfaces: () => surfaces };
}

const row = (o: PlotObject, latex: string): PlotObject => ({ ...o, latex });

describe('SceneSync: hatalıyken son geçerli çizim', () => {
  it('yazım hatasında çizim soluk kalır, düzelince yeniden hesaplanıp normale döner', () => {
    const s = setup();
    const o = newObject('z=x^2');
    s.scene.sync([o], false);
    s.finish(o.id);
    expect(s.shown.get(o.id)?.opacity).toBe(1);

    s.scene.sync([row(o, 'z=x^2+')], false);
    expect(s.shown.get(o.id)?.opacity).toBe(STALE_OPACITY);
    expect(s.states.get(o.id)).toEqual({ stale: true });

    s.scene.sync([row(o, 'z=x^2+y')], false);
    // Yeni sonuç gelene kadar soluk çizim durur
    expect(s.shown.get(o.id)?.opacity).toBe(STALE_OPACITY);
    s.finish(o.id);
    expect(s.shown.get(o.id)?.opacity).toBe(1);
    expect(s.states.has(o.id)).toBe(false);
  });

  it('aynı ifadeye dönünce de yeniden çizilir (soluk kalmaz)', () => {
    const s = setup();
    const o = newObject('z=x');
    s.scene.sync([o], false);
    s.finish(o.id);
    s.scene.sync([row(o, 'z=x+')], false);
    s.scene.sync([o], false);
    expect(s.pending.has(o.id)).toBe(true);
    s.finish(o.id);
    expect(s.shown.get(o.id)?.opacity).toBe(1);
  });

  it('tanımsız ad: soluk', () => {
    const s = setup();
    const o = newObject('z=x');
    s.scene.sync([o], false);
    s.finish(o.id);
    s.scene.sync([row(o, 'z=ax')], false);
    expect(s.shown.get(o.id)?.opacity).toBe(STALE_OPACITY);
  });

  it('satır boşalır ya da parametreye dönerse çizim kalkar', () => {
    const s = setup();
    const o = newObject('z=x');
    s.scene.sync([o], false);
    s.finish(o.id);
    s.scene.sync([row(o, '')], false);
    expect(s.shown.has(o.id)).toBe(false);

    s.scene.sync([o], false);
    s.finish(o.id);
    s.scene.sync([row(o, 'a=1')], false);
    expect(s.shown.has(o.id)).toBe(false);
  });

  it('daha önce hiç çizilmemiş hatalı satır: çizim yok', () => {
    const s = setup();
    const o = newObject('z=x+');
    s.scene.sync([o], false);
    expect(s.shown.has(o.id)).toBe(false);
    expect(s.requests).toHaveLength(0);
  });

  it('hesaplama hatası: önceki çizim soluk kalır; aynı iş yeniden denenmez', () => {
    const s = setup();
    const o = newObject('z=x');
    s.scene.sync([o], false);
    s.finish(o.id);
    const next = row(o, 'z=x^2');
    s.scene.sync([next], false);
    s.fail(o.id);
    expect(s.shown.get(o.id)?.opacity).toBe(STALE_OPACITY);
    expect(s.states.get(o.id)).toEqual({ failed: true, stale: true });
    const before = s.requests.length;
    s.scene.sync([next], false);
    expect(s.requests.length).toBe(before);
  });

  it('soluk çizimde renk ve görünürlük değişikliği soluk kalarak uygulanır', () => {
    const s = setup();
    const o = newObject('z=x');
    s.scene.sync([o], false);
    s.finish(o.id);
    s.scene.sync([{ ...o, latex: 'z=x+', color: '#000000' }], false);
    expect(s.shown.get(o.id)).toMatchObject({
      color: '#000000',
      opacity: STALE_OPACITY,
      visible: true,
    });
  });
});
