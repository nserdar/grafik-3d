import type { Bounds } from '../core/bounds.ts';
import type { Entry } from '../core/classify.ts';
import { toSource, type CompiledSource } from '../core/compile.ts';
import { toDualSource, type DualSource } from '../core/dual.ts';
import { pickParams } from '../core/params.ts';
import type { Vec3 as Triple } from '../core/classify.ts';
import type { IntegralJob } from '../geometry/integralJob.ts';
import type { MeshClient } from '../worker/client.ts';
import {
  rangeOf,
  resolveObjects,
  sliderOf,
  surfaceRanges,
  type ObjectsResolution,
} from './analyze.ts';
import { useObjects, type PlotObject } from './objects.ts';

const XYZ = ['x', 'y', 'z'] as const;

/** Faraday taramasında örnek sayısı (çift: simetrik aralıkta tam orta atlanır, tekil konum). */
export const SWEEP_SAMPLES = 96;

/** Integral satırının worker işi; başvurular ya da aralıklar geçersizse null. */
export function integralJob(
  obj: PlotObject,
  objects: readonly PlotObject[],
  resolution: ObjectsResolution,
  bounds: Bounds,
): IntegralJob | null {
  const refs = resolution.integrals[obj.id];
  if (!refs || resolution.issues[obj.id]) return null;
  // Alan satırı; sabit alan (adlı nokta) da olabilir.
  const field = resolution.entries[refs.fieldId] as
    Extract<Entry, { kind: 'field' | 'point' }> | undefined;
  const target = resolution.entries[refs.targetId] as
    Extract<Entry, { kind: 'curve' | 'surface' }> | undefined;
  const targetObj = objects.find((o) => o.id === refs.targetId);
  if (!field || !target || !targetObj) return null;
  const { values } = resolution;
  const deps = [...field.deps, ...target.deps];
  if (deps.some((d) => !(d in values))) return null;

  const vars = target.kind === 'curve' ? (['t'] as const) : (['u', 'v'] as const);
  const job: IntegralJob = {
    op: refs.op,
    field: field.comps.map((c) => toSource(c, XYZ)) as Triple<CompiledSource>,
    ...(resolution.wires[refs.fieldId] ? { wires: resolution.wires[refs.fieldId] } : {}),
    target: target.comps.map((c) => toDualSource(c, vars, vars, 1)) as Triple<DualSource>,
    params: pickParams(values, deps),
    tolerance: 1e-6 * Math.max(...XYZ.map((a) => bounds[a][1] - bounds[a][0])),
  };
  if (field.kind === 'field' && field.wires && !resolution.wires[refs.fieldId]) return null;
  if ((refs.op === 'stokes' || refs.op === 'gauss') && !(field.kind === 'field' && field.wires)) {
    job.jacobian = field.comps.map((c) => toDualSource(c, XYZ, XYZ, 1)) as Triple<DualSource>;
  }
  if (refs.op === 'faraday') {
    // Tarama kaydırıcının tüm aralığında: T değiştikçe iş yeniden hesaplanmaz.
    const paramObj = objects.find((o) => o.id === refs.paramId);
    const paramEntry = resolution.entries[refs.paramId!];
    const slider = paramObj && paramEntry && sliderOf(paramObj, paramEntry, values);
    if (!slider) return null;
    job.sweep = { name: slider.name, range: [slider.min, slider.max], samples: SWEEP_SAMPLES };
    job.params = pickParams(
      values,
      deps.filter((d) => d !== slider.name),
    );
  }
  if (target.kind === 'curve') {
    const t = rangeOf(targetObj.tRange, values);
    if (!t) return null;
    job.t = t;
  } else {
    const uv = surfaceRanges(targetObj, target, values, bounds);
    if (!uv) return null;
    job.u = uv.u;
    job.v = uv.v;
  }
  return job;
}

/**
 * Integral satırlarını worker'da hesaplatır, sonuçları satırın çizim durumuna yazar.
 * Aynı iş tekrar hesaplanmaz; satır silinince ya da iş geçersizleşince sonuç kalkar.
 */
export class IntegralSync {
  private readonly keys = new Map<string, string>();
  private readonly unsubscribe: () => void;

  constructor(
    private readonly client: MeshClient,
    private readonly getBounds: () => Bounds,
  ) {
    this.unsubscribe = useObjects.subscribe((s, prev) => {
      if (s.objects !== prev.objects) this.sync();
    });
    this.sync();
  }

  dispose() {
    this.unsubscribe();
    for (const id of this.keys.keys()) this.client.cancelIntegral(id);
  }

  sync() {
    const { objects, setDrawState } = useObjects.getState();
    const resolution = resolveObjects(objects);
    const bounds = this.getBounds();
    const seen = new Set<string>();
    for (const obj of objects) {
      if (!(obj.id in resolution.integrals) && !this.keys.has(obj.id)) continue;
      const job = integralJob(obj, objects, resolution, bounds);
      if (!job) {
        if (this.keys.has(obj.id)) {
          this.client.cancelIntegral(obj.id);
          this.keys.delete(obj.id);
          setDrawState(obj.id, null);
        }
        continue;
      }
      seen.add(obj.id);
      const key = JSON.stringify(job);
      if (this.keys.get(obj.id) === key) continue;
      this.keys.set(obj.id, key);
      const prevState = useObjects.getState().drawState[obj.id];
      setDrawState(obj.id, {
        ...(prevState?.integral ? { integral: prevState.integral } : {}),
        pending: true,
      });
      this.client.requestIntegral(
        obj.id,
        job,
        (integral) => {
          if (this.keys.get(obj.id) !== key) return;
          useObjects.getState().setDrawState(obj.id, { integral });
        },
        () => {
          if (this.keys.get(obj.id) === key)
            useObjects.getState().setDrawState(obj.id, { failed: true });
        },
      );
    }
    // Silinen satırlar (çizim durumları store'dan zaten kalktı)
    for (const id of [...this.keys.keys()]) {
      if (seen.has(id)) continue;
      this.client.cancelIntegral(id);
      this.keys.delete(id);
    }
  }
}
