import { describe, expect, it } from 'vitest';
import { DEFAULT_DH, type DhSettings } from '../core/dh.ts';
import { resolveObjects } from './analyze.ts';
import { newObject, toPortable } from './objects.ts';
import { missingJointSliders, robotJoints } from './robotJoints.ts';
import { TRACE_LIMIT, TraceRecorder } from './RobotTraceSync.ts';
import { decodeScene, encodeScene } from './share.ts';

const robot = (dh: DhSettings = DEFAULT_DH) => ({ ...newObject('R=\\operatorname{dh}'), dh });
const param = (latex: string, slider: [string, string]) => ({ ...newObject(latex), slider });

describe('ileri kinematik: eklemler', () => {
  it('eklem kaydırıcıları parametre satırlarına bağlanır; limit dışı uyarılır', () => {
    const objects = [param('q_1=0.4', ['-\\pi', '\\pi']), param('q_2=2.5', ['-1', '1']), robot()];
    const r = resolveObjects(objects);
    const joints = robotJoints(objects[2]!, objects, r);
    expect(joints).toHaveLength(2);
    expect(joints[0]).toMatchObject({
      joint: 'R',
      cell: 'theta',
      name: 'q_1',
      paramId: objects[0]!.id,
      nameLatex: 'q_1',
      value: 0.4,
      outOfLimits: false,
    });
    expect(joints[0]!.limits![1]).toBeCloseTo(Math.PI, 12);
    expect(joints[1]).toMatchObject({ value: 2.5, limits: [-1, 1], outOfLimits: true });
  });

  it('prizmatik eklem d hücresinden; sabit satır sayılmaz; ad olmayan hücre', () => {
    const dh: DhSettings = {
      rows: [
        { theta: 'q_1', d: '0.3', a: '0', alpha: '0', joint: 'R', convention: 'std' },
        { theta: '0', d: 'q_2', a: '0', alpha: '0', joint: 'P', convention: 'std' },
        { theta: '0', d: '0.1', a: '0', alpha: '0', joint: 'F', convention: 'std' },
        { theta: '2q_1', d: '0', a: '0', alpha: '0', joint: 'R', convention: 'std' },
      ],
      trace: false,
    };
    const objects = [robot(dh)];
    const r = resolveObjects(objects);
    const joints = robotJoints(objects[0]!, objects, r);
    expect(joints.map((j) => [j.row, j.cell, j.name])).toEqual([
      [0, 'theta', 'q_1'],
      [1, 'd', 'q_2'],
      [3, 'theta', null],
    ]);
    // Eksik kaydırıcılar: q_1 (döner, ±π) ve q_2 (prizmatik, [0, 1]); q_1 bir kez
    expect(missingJointSliders(objects[0]!, r)).toEqual([
      { latex: 'q_1=0', slider: ['-\\pi', '\\pi'] },
      { latex: 'q_2=0', slider: ['0', '1'] },
    ]);
  });

  it('tanımlı eklemler için eksik kaydırıcı önerilmez', () => {
    const objects = [newObject('q_1=0'), newObject('q_2=0'), robot()];
    expect(missingJointSliders(objects[2]!, resolveObjects(objects))).toEqual([]);
  });
});

describe('uç efektör izi', () => {
  it('yakın noktalar atlanır, sınır aşılınca eskiler düşer, temizlenir', () => {
    const rec = new TraceRecorder();
    expect(rec.push('a', [0, 0, 0], 0.01)).toBe(true);
    expect(rec.push('a', [0.001, 0, 0], 0.01)).toBe(false);
    expect(rec.push('a', [0.1, 0, 0], 0.01)).toBe(true);
    for (let i = 0; i < TRACE_LIMIT + 10; i++) rec.push('a', [i, 0, 0], 0.01);
    expect(rec.get('a')).toHaveLength(TRACE_LIMIT);
    expect(rec.get('a').at(-1)).toEqual([TRACE_LIMIT + 9, 0, 0]);
    rec.keep(new Set(['b']));
    expect(rec.get('a')).toHaveLength(0);
  });

  it('iz ayarı bağlantıda taşınır (varsayılan tabloyla da)', () => {
    const scene = {
      objects: toPortable([robot({ ...DEFAULT_DH, trace: true })]),
      bounds: { x: ['-5', '5'], y: ['-5', '5'], z: ['-5', '5'] } as const,
      equalScale: false,
    };
    expect(decodeScene(encodeScene(scene))!.objects[0]!.dh).toEqual({ ...DEFAULT_DH, trace: true });
  });
});
