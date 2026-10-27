import { describe, expect, it } from 'vitest';
import { DEFAULT_BOUNDS } from '../core/bounds.ts';
import { DEFAULT_SECTIONS } from '../core/sections.ts';
import { runJob } from '../geometry/jobs.ts';
import { jobFor, resolveObjects } from './analyze.ts';
import { EXAMPLES } from './examples.ts';
import { fromPortable, newObject, toPortable, type PlotObject } from './objects.ts';
import { decodeScene, encodeScene } from './share.ts';

const withSections = (latex: string, sections: Partial<PlotObject['sections']>): PlotObject => ({
  ...newObject(latex),
  sections: { ...DEFAULT_SECTIONS, ...sections },
});
const run = (objects: PlotObject[], i = 0) =>
  runJob(jobFor(objects[i]!, DEFAULT_BOUNDS, resolveObjects(objects), 'draft')!);
const extras = (m: ReturnType<typeof runJob>, role: string) =>
  (m.extras ?? []).filter((e) => e.role === role);

describe('kesit, kesişim, izdüşüm', () => {
  it('paraboloidin z = 4 kesiti: çizgi + düzlem', () => {
    const m = run([withSections('z=x^2+y^2', { slice: 'z', sliceAt: '4', plane: true })]);
    const sec = extras(m, 'section');
    expect(sec).toHaveLength(2); // tüp ve düzlem
    const tube = sec.find((e) => e.opacity === undefined)!;
    // Tüp noktaları z ≈ 4 civarında (tüp yarıçapı kadar sapma)
    for (let i = 2; i < tube.positions.length; i += 3)
      expect(Math.abs(tube.positions[i]! - 4)).toBeLessThan(0.1);
  });

  it('kürenin düzlemle kesişimi (hedef satır kimliğiyle)', () => {
    const plane = newObject('z=1');
    const sphere = withSections('x^2+y^2+z^2=9', { intersect: plane.id });
    const m = run([sphere, plane]);
    const curve = extras(m, 'intersection');
    expect(curve).toHaveLength(1);
    const pos = curve[0]!.positions;
    for (let i = 0; i < pos.length; i += 3) {
      expect(Math.abs(pos[i + 2]! - 1)).toBeLessThan(0.1);
    }
  });

  it('izdüşüm: kutunun tabanına yassı kopya', () => {
    const m = run([withSections('z=x^2+y^2', { projection: ['z'] })]);
    const proj = extras(m, 'projection');
    expect(proj).toHaveLength(1);
    for (let i = 2; i < proj[0]!.positions.length; i += 3) {
      expect(proj[0]!.positions[i]).toBeCloseTo(-5 + 0.01, 6);
    }
  });

  it('eğrinin izdüşümü; eğride kesit yok sayılır', () => {
    const m = run([
      withSections('\\left(\\cos t,\\sin t,t\\right)', { projection: ['z'], slice: 'z' }),
    ]);
    expect(extras(m, 'projection')).toHaveLength(1);
    expect(extras(m, 'section')).toHaveLength(0);
  });

  it('ayar yoksa ek yok', () => {
    expect(run([newObject('z=x')]).extras).toBeUndefined();
  });
});

describe('paylaşım', () => {
  it('kesişim hedefi sırayla saklanır, yüklemede yeni kimliğe bağlanır', () => {
    const plane = newObject('z=1');
    const sphere = withSections('x^2+y^2+z^2=9', {
      intersect: plane.id,
      slice: 'x',
      projection: ['y'],
    });
    const portable = toPortable([sphere, plane]);
    expect(portable[0]!.sections.intersect).toBe(1);
    const scene = decodeScene(
      encodeScene({
        objects: portable,
        bounds: { x: ['-5', '5'], y: ['-5', '5'], z: ['-5', '5'] },
        equalScale: false,
      }),
    )!;
    const loaded = fromPortable(scene.objects);
    expect(loaded[0]!.sections.intersect).toBe(loaded[1]!.id);
    expect(loaded[0]!.sections.projection).toEqual(['y']);
  });

  it('galeri: küre ve düzlem kesişimi', () => {
    const ex = EXAMPLES.find((e) => e.id === 'sphere-plane')!;
    const objects = fromPortable(ex.scene.objects);
    expect(objects[0]!.sections.intersect).toBe(objects[1]!.id);
    expect(extras(run(objects), 'intersection')).toHaveLength(1);
  });
});
