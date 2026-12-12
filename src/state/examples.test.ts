import { describe, expect, it } from 'vitest';
import { DEFAULT_BOUNDS } from '../core/bounds.ts';
import { evaluateText } from '../core/boundsText.ts';
import { curvatureValues } from '../geometry/curvatureMap.ts';
import { runJob } from '../geometry/jobs.ts';
import { entryOf, jobFor, resolveObjects } from './analyze.ts';
import { EXAMPLES } from './examples.ts';
import { fromPortable, useObjects } from './objects.ts';
import { addSharedScene } from './sceneUrl.ts';
import { decodeScene, encodeScene } from './share.ts';

describe('örnek galerisi', () => {
  it('kimlikler benzersiz, en az 12 örnek', () => {
    expect(new Set(EXAMPLES.map((e) => e.id)).size).toBe(EXAMPLES.length);
    expect(EXAMPLES.length).toBeGreaterThanOrEqual(12);
  });

  it.each(EXAMPLES.map((e) => [e.id, e] as const))('%s: hatasız çözülür ve çizilir', (_, ex) => {
    const objects = fromPortable(ex.scene.objects);
    const resolution = resolveObjects(objects);
    const bounds = {
      x: ex.scene.bounds.x.map(evaluateText) as [number, number],
      y: ex.scene.bounds.y.map(evaluateText) as [number, number],
      z: ex.scene.bounds.z.map(evaluateText) as [number, number],
    };
    let drawn = 0;
    for (const obj of objects) {
      const entry = entryOf(obj, resolution);
      expect(entry.kind, obj.latex).not.toBe('error');
      expect(resolution.issues[obj.id], obj.latex).toBeUndefined();
      const job = jobFor(obj, bounds ?? DEFAULT_BOUNDS, resolution, 'draft');
      if (job) {
        const mesh = runJob(job);
        expect(mesh.indices.length + (mesh.instances?.count ?? 0), obj.latex).toBeGreaterThan(0);
        drawn++;
      }
    }
    expect(drawn).toBeGreaterThan(0);
  });

  it('paylaşım biçiminden geçince aynı kalır', () => {
    for (const ex of EXAMPLES) {
      expect(decodeScene(encodeScene(ex.scene))).toEqual(ex.scene);
    }
  });

  it('katenoid ↔ helikoid bükme izometridir: K her (u, v) noktasında aynı, H = 0 (minimal)', () => {
    const ex = EXAMPLES.find((e) => e.id === 'bending')!;
    const bounds = { x: [-3.5, 3.5], y: [-3.5, 3.5], z: [-3.5, 3.5] } as const;
    const at = (alpha: string, mode: 'K' | 'H') => {
      const objects = fromPortable(ex.scene.objects);
      objects[0]!.latex = `\\alpha=${alpha}`;
      objects[1]!.shading = { ...objects[1]!.shading, colorMode: mode };
      const resolution = resolveObjects(objects);
      const job = jobFor(objects[1]!, bounds, resolution, 'draft')!;
      if (job.kind !== 'surface' || !job.curvature) throw new Error('eğrilikli yüzey işi yok');
      return curvatureValues(runJob(job), job.curvature, job.params);
    };
    const catenoid = at('0', 'K');
    for (const alpha of ['0.6', '1.5707963']) {
      const K = at(alpha, 'K');
      expect(K.length).toBe(catenoid.length);
      let checked = 0;
      K.forEach((k, i) => {
        if (!Number.isFinite(k)) return;
        // Katenoidde K = −1/cosh⁴ v; bükmede değişmez (Gauss'un Theorema Egregium'u)
        expect(k).toBeCloseTo(catenoid[i]!, 8);
        expect(k).toBeLessThan(0);
        checked++;
      });
      expect(checked).toBeGreaterThan(100);
      for (const h of at(alpha, 'H'))
        if (Number.isFinite(h)) expect(Math.abs(h)).toBeLessThan(1e-9);
    }
  });

  it('hazır yüzey mevcut sahneye eklenir: eski satırlar kalır, ilk yeni satır odaklanır', () => {
    useObjects.getState().replaceAll([]);
    const before = useObjects.getState().objects.map((o) => o.id);
    addSharedScene(EXAMPLES.find((e) => e.id === 'bending')!.scene);
    const { objects, focusId } = useObjects.getState();
    expect(objects.slice(0, before.length).map((o) => o.id)).toEqual(before);
    expect(objects).toHaveLength(before.length + 2);
    expect(focusId).toBe(objects[before.length]!.id);
    expect(objects.at(-1)!.latex).toContain('\\sinh v');
  });
});

describe('sabit negatif eğrilikli klasikler', () => {
  // Dini: a = 1, burgu b = 0,2 ⇒ K = −1/(a² + b²)
  it.each([
    ['pseudosphere', -1],
    ['kuen', -1],
    ['dini', -1 / 1.04],
  ] as const)('%s: çizilen her düğümde K = %f', (id, expected) => {
    const ex = EXAMPLES.find((e) => e.id === id)!;
    const objects = fromPortable(ex.scene.objects);
    const resolution = resolveObjects(objects);
    const bounds = {
      x: ex.scene.bounds.x.map(evaluateText) as [number, number],
      y: ex.scene.bounds.y.map(evaluateText) as [number, number],
      z: ex.scene.bounds.z.map(evaluateText) as [number, number],
    };
    const job = jobFor(objects[0]!, bounds, resolution, 'draft')!;
    if (job.kind !== 'surface' || !job.curvature) throw new Error('eğrilikli yüzey işi yok');
    const K = curvatureValues(runJob(job), job.curvature, job.params);
    let checked = 0;
    for (const k of K) {
      if (!Number.isFinite(k)) continue;
      expect(k).toBeCloseTo(expected, 6);
      checked++;
    }
    expect(checked).toBeGreaterThan(100);
  });
});
