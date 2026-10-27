import { describe, expect, it } from 'vitest';
import { DEFAULT_BOUNDS } from '../core/bounds.ts';
import { classify } from '../core/classify.ts';
import {
  chargeSeeds,
  DEFAULT_FIELD,
  DEFAULT_STREAM,
  equipotentialLevels,
} from '../geometry/field.ts';
import { runJob } from '../geometry/jobs.ts';
import { chargesOf, entryOf, jobFor, resolveObjects } from './analyze.ts';
import { newObject, type PlotObject } from './objects.ts';
import { draggablePoint } from './PointDragSync.ts';

const dipole = (field: Partial<PlotObject['field']> = {}) => {
  const objects = [
    newObject('A=\\left(-1.5,0,0\\right)'),
    newObject('B=\\left(1.5,0,0\\right)'),
    newObject('q=2'),
    { ...newObject('E=charges\\left(A,q,B,-1\\right)'), field: { ...DEFAULT_FIELD, ...field } },
  ];
  return { objects, resolution: resolveObjects(objects) };
};

describe('yükler', () => {
  it('sayısal yükler adlı noktalardan ve parametrelerden', () => {
    const { objects, resolution } = dipole();
    expect(chargesOf(entryOf(objects[3]!, resolution), resolution.values)).toEqual([
      { p: [-1.5, 0, 0], q: 2 },
      { p: [1.5, 0, 0], q: -1 },
    ]);
  });

  it('akıya orantılı tohumlar: yalnızca artı yükten, sayı = n; eksi yük tek başınaysa ondan', () => {
    const charges = [
      { p: [0, 0, 0] as [number, number, number], q: 2 },
      { p: [1, 0, 0] as [number, number, number], q: 1 },
      { p: [2, 0, 0] as [number, number, number], q: -3 },
    ];
    const { seeds, radius } = chargeSeeds(charges, 10, DEFAULT_BOUNDS);
    expect(seeds).toHaveLength(10 + 5);
    for (const s of seeds.slice(0, 10)) expect(Math.hypot(...s)).toBeCloseTo(radius, 10);
    expect(chargeSeeds([{ p: [0, 0, 0], q: -1 }], 4, DEFAULT_BOUNDS).seeds).toHaveLength(4);
  });

  it('eşpotansiyel düzeyleri: her işaret için n, işaretleri doğru', () => {
    const levels = equipotentialLevels(
      [
        { p: [0, 0, 0], q: 2 },
        { p: [1, 0, 0], q: -1 },
      ],
      3,
      DEFAULT_BOUNDS,
    );
    expect(levels.filter((l) => l > 0)).toHaveLength(3);
    expect(levels.filter((l) => l < 0)).toHaveLength(3);
  });

  it('iş: alan çizgileri yüklerde durur; eşpotansiyeller ek ağ', () => {
    const { objects, resolution } = dipole({
      arrows: false,
      stream: { ...DEFAULT_STREAM, enabled: true, seeding: 'charges', count: 8 },
      equipotential: { enabled: true, count: 2 },
    });
    const job = jobFor(objects[3]!, DEFAULT_BOUNDS, resolution, 'draft')!;
    const m = runJob(job);
    const lines = m.extras!.filter((e) => e.role === 'stream');
    expect(lines).toHaveLength(1);
    const eq = m.extras!.filter((e) => e.role === 'equipotential');
    expect(eq).toHaveLength(4);
    expect(eq.every((e) => e.indices.length > 0 && e.opacity! < 1)).toBe(true);
  });
});

describe('sürüklenebilir nokta', () => {
  it.each([
    ['A=\\left(1,-2,0.5\\right)', [1, -2, 0.5], 'A='],
    ['\\left(0,0,3\\right)', [0, 0, 3], ''],
  ])('%s', (latex, at, prefix) => {
    const o = newObject(latex);
    expect(draggablePoint(o, classify(o.latex.replace(/\\left|\\right/g, '')))).toEqual({
      at,
      prefix,
    });
  });

  it('parametreli nokta sürüklenmez', () => {
    const o = newObject('A=\\left(a,0,0\\right)');
    expect(draggablePoint(o, classify('A=(a,0,0)'))).toBeNull();
  });
});
