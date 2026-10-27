import { describe, expect, it } from 'vitest';
import { DEFAULT_BOUNDS } from '../core/bounds.ts';
import { evaluateText } from '../core/boundsText.ts';
import { runJob } from '../geometry/jobs.ts';
import { entryOf, jobFor, resolveObjects } from './analyze.ts';
import { EXAMPLES } from './examples.ts';
import { newObject } from './objects.ts';
import { decodeScene, encodeScene } from './share.ts';

describe('örnek galerisi', () => {
  it('kimlikler benzersiz, en az 12 örnek', () => {
    expect(new Set(EXAMPLES.map((e) => e.id)).size).toBe(EXAMPLES.length);
    expect(EXAMPLES.length).toBeGreaterThanOrEqual(12);
  });

  it.each(EXAMPLES.map((e) => [e.id, e] as const))('%s: hatasız çözülür ve çizilir', (_, ex) => {
    const objects = ex.scene.objects.map((o) => ({ ...newObject(), ...o }));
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
});
