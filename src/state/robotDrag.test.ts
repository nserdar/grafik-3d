import { describe, expect, it } from 'vitest';
import { DEFAULT_DH } from '../core/dh.ts';
import { dlsSolve, jacobian } from '../core/jacobian.ts';
import { ROBOT_PRESETS } from '../core/robots.ts';
import { resolveObjects } from './analyze.ts';
import { robotValues } from './dhStep.ts';
import { newObject, toPortable } from './objects.ts';
import { armScale, ikJoints } from './robotDrag.ts';
import { robotJoints } from './robotJoints.ts';
import { decodeScene, encodeScene } from './share.ts';

function scene(id: string) {
  const p = ROBOT_PRESETS.find((x) => x.id === id)!;
  const objects = [
    ...p.q0.map((q, i) => ({ ...newObject(`q_${i + 1}=${q}`), slider: p.limits[i]! })),
    { ...newObject('R=\\operatorname{dh}'), dh: { rows: p.rows, trace: false } },
  ];
  const resolution = resolveObjects(objects);
  const robot = objects.at(-1)!;
  return {
    robot,
    rows: robotValues(robot.id, resolution)!,
    views: robotJoints(robot, objects, resolution),
  };
}

describe('uçtan sürükleme', () => {
  it.each(ROBOT_PRESETS.map((p) => [p.id] as const))(
    '%s: küçük hedef kaymasına limit içinde yakınsar',
    (id) => {
      const { robot, rows, views } = scene(id);
      const joints = ikJoints(views)!;
      expect(joints).toHaveLength(views.length);
      const types = robot.dh.rows.map((r) => r.joint);
      const { tip, columns } = jacobian(rows, types);
      // Hareket verilebilen yönde: ilk sütunların bileşkesi (düzlemsel kolda da düzlem içinde)
      const d = [0, 1, 2].map((i) => columns.reduce((s, c) => s + c.v[i]!, 0));
      const n = Math.hypot(...d);
      const target = tip.map((c, i) => c + (0.03 * d[i]!) / n) as [number, number, number];
      const r = dlsSolve(rows, types, joints, target, armScale(robot.dh, rows));
      expect(r.converged).toBe(true);
      r.q.forEach((q, i) => {
        const l = joints[i]!.limits!;
        expect(q).toBeGreaterThanOrEqual(l[0]);
        expect(q).toBeLessThanOrEqual(l[1]);
      });
    },
  );

  it('kaydırıcısız ya da aynı adlı eklemde sürükleme kapalı', () => {
    const noSliders = [{ ...newObject('dh'), dh: DEFAULT_DH }];
    const r = resolveObjects(noSliders);
    expect(ikJoints(robotJoints(noSliders[0]!, noSliders, r))).toBeNull();
    const same = {
      rows: DEFAULT_DH.rows.map((x) => ({ ...x, theta: 'q_1' })),
      trace: false,
    };
    const objects = [newObject('q_1=0.2'), { ...newObject('dh'), dh: same }];
    const views = robotJoints(objects[1]!, objects, resolveObjects(objects));
    expect(views).toHaveLength(2);
    expect(ikJoints(views)).toBeNull();
  });

  it('Jacobian kipi bağlantıda taşınır, kapalıyken alan yazılmaz', () => {
    const bounds = { x: ['-5', '5'], y: ['-5', '5'], z: ['-5', '5'] } as const;
    const on = { ...newObject('dh'), dh: { ...DEFAULT_DH, jacobian: 'w' as const } };
    const a = decodeScene(encodeScene({ objects: toPortable([on]), bounds, equalScale: false }))!;
    expect(a.objects[0]!.dh.jacobian).toBe('w');
    const off = { ...newObject('dh'), dh: DEFAULT_DH };
    const b = decodeScene(encodeScene({ objects: toPortable([off]), bounds, equalScale: false }))!;
    expect(b.objects[0]!.dh).toEqual(DEFAULT_DH);
  });
});

describe('elipsoit ayarı', () => {
  it('bağlantıda taşınır', () => {
    const bounds = { x: ['-5', '5'], y: ['-5', '5'], z: ['-5', '5'] } as const;
    for (const ellipsoid of ['velocity', 'force'] as const) {
      const on = { ...newObject('dh'), dh: { ...DEFAULT_DH, ellipsoid } };
      const back = decodeScene(
        encodeScene({ objects: toPortable([on]), bounds, equalScale: false }),
      )!;
      expect(back.objects[0]!.dh.ellipsoid).toBe(ellipsoid);
    }
  });
});
