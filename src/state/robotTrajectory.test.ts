import { beforeEach, describe, expect, it } from 'vitest';
import { DEFAULT_DH } from '../core/dh.ts';
import { sampleTrajectory, type TrajectorySettings } from '../core/trajectory.ts';
import { resolveObjects } from './analyze.ts';
import { newObject, toPortable, useObjects } from './objects.ts';
import { robotJoints } from './robotJoints.ts';
import { applyTrajectory, initialTrajectory, trajectoryFits } from './robotTrajectory.ts';
import { decodeScene, encodeScene } from './share.ts';

const tr: TrajectorySettings = {
  profile: 'lspb',
  duration: 2,
  blend: 0.25,
  a: [0, 1],
  b: [1, -1],
};
const sliders = () => [
  { ...newObject('q_1=0.2'), slider: ['-1', '1'] as [string, string] },
  newObject('q_2=0.5'),
];

describe('robot yörüngesi', () => {
  beforeEach(() => useObjects.setState({ objects: [] }));

  it('başlangıç: A şimdiki duruş, B üst limite doğru yarı yol', () => {
    const objects = [...sliders(), { ...newObject('dh'), dh: DEFAULT_DH }];
    const joints = robotJoints(objects[2]!, objects, resolveObjects(objects));
    const t = initialTrajectory(joints);
    expect(t.a).toEqual([0.2, 0.5]);
    expect(t.b[0]).toBeCloseTo(0.6, 12);
    expect(trajectoryFits(t, joints)).toBe(true);
    expect(trajectoryFits({ ...t, a: [0] }, joints)).toBe(false);
  });

  it('imleç eklem satırlarına yazılır; aynı anda biter', () => {
    const robot = { ...newObject('dh'), dh: { ...DEFAULT_DH, trajectory: tr } };
    useObjects.setState({ objects: [...sliders(), robot] });
    const at = (t: number) => {
      applyTrajectory(robot, t);
      const r = resolveObjects(useObjects.getState().objects);
      return [r.values.q_1!, r.values.q_2!];
    };
    expect(at(1)).toEqual(sampleTrajectory(tr, 1).q);
    expect(at(2)).toEqual([1, -1]);
    expect(at(0)).toEqual([0, 1]);
  });

  it('bağlantıda taşınır; bozuk veri yok sayılır, sınırlar kırpılır', () => {
    const bounds = { x: ['-5', '5'], y: ['-5', '5'], z: ['-5', '5'] } as const;
    const dh = { ...DEFAULT_DH, trajectory: tr };
    const scene = {
      objects: toPortable([{ ...newObject('dh'), dh }]),
      bounds,
      equalScale: false,
    };
    expect(decodeScene(encodeScene(scene))!.objects[0]!.dh.trajectory).toEqual(tr);
    const set = (trajectory: TrajectorySettings) =>
      decodeScene(
        encodeScene({
          ...scene,
          objects: toPortable([{ ...newObject('dh'), dh: { ...DEFAULT_DH, trajectory } }]),
        }),
      )!.objects[0]!.dh.trajectory;
    expect(set({ ...tr, duration: 9999 })?.duration).toBe(60);
    expect(set({ ...tr, b: [1] })).toBeUndefined();
    expect(set({ ...tr, profile: 'x' as never })).toBeUndefined();
  });
});
