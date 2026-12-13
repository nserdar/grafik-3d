import { describe, expect, it } from 'vitest';
import { ROBOT_PRESETS } from '../core/robots.ts';
import { resolveObjects } from './analyze.ts';
import { fromPortable, newObject, toPortable } from './objects.ts';
import { decodeScene, encodeScene, hashForScene, sceneFromHash } from './share.ts';

describe('robot sahnesi bağlantıda', () => {
  it('DH tablosu, konvansiyon, q ve kamera aynı T₀ₙ ile geri gelir', () => {
    const p = ROBOT_PRESETS.find((x) => x.id === 'panda')!;
    const q = [0.2, -0.5, 0.3, -1.9, 0.1, 1.2, 0.4];
    const objects = [
      ...q.map((v, i) => ({ ...newObject(`q_${i + 1}=${v}`), slider: p.limits[i]! })),
      { ...newObject('R=\\operatorname{dh}'), dh: { rows: p.rows, trace: true } },
    ];
    const scene = {
      objects: toPortable(objects),
      bounds: { x: ['-1', '1'], y: ['-1', '1'], z: ['0', '2'] } as const,
      equalScale: true,
      camera: { position: [2, -1, 1.5], target: [0, 0, 0.6] } as {
        position: [number, number, number];
        target: [number, number, number];
      },
    };
    const back = sceneFromHash(hashForScene(scene))!;
    expect(back.camera).toEqual(scene.camera);
    expect(back.objects.at(-1)!.dh.rows).toEqual(p.rows);
    expect(back.objects.every((o) => o.dh.rows)).toBe(true);
    expect(back.objects[3]!.slider).toEqual(p.limits[3]);
    const restored = fromPortable(back.objects);
    const a = resolveObjects(objects).chains[objects.at(-1)!.id]!.at(-1)!;
    const b = resolveObjects(restored).chains[restored.at(-1)!.id]!.at(-1)!;
    expect(b).toEqual(a);
  });

  it('alıştırma cevabı ve türü taşınır; bozuk veri yok sayılır', () => {
    const p = ROBOT_PRESETS.find((x) => x.id === 'puma-mdh')!;
    const dh = { rows: p.rows, trace: false, exercise: { kind: 'table' as const, answer: p.rows } };
    const bounds = { x: ['-5', '5'], y: ['-5', '5'], z: ['-5', '5'] } as const;
    const scene = { objects: toPortable([{ ...newObject('dh'), dh }]), bounds, equalScale: false };
    expect(decodeScene(encodeScene(scene))!.objects[0]!.dh).toEqual(dh);
    const bad = { ...dh, exercise: { kind: 'x', answer: p.rows } } as never;
    const broken = { ...scene, objects: toPortable([{ ...newObject('dh'), dh: bad }]) };
    expect(decodeScene(encodeScene(broken))!.objects[0]!.dh.exercise).toBeUndefined();
  });
});

describe('yerçekimi torku ayarı', () => {
  it('gidiş-dönüş', () => {
    const obj = {
      ...newObject('R=\\operatorname{dh}'),
      dh: { rows: ROBOT_PRESETS[0]!.rows, trace: false, gravity: { payload: 2.5 } },
    };
    const scene = {
      objects: toPortable([obj]),
      bounds: { x: ['-1', '1'], y: ['-1', '1'], z: ['0', '2'] } as const,
      equalScale: true,
    };
    expect(decodeScene(encodeScene(scene))!.objects[0]!.dh.gravity).toEqual({ payload: 2.5 });
  });
});

describe('Kartezyen yörünge ayarı', () => {
  it('gidiş-dönüş', () => {
    const trajectory = {
      profile: 'quintic' as const,
      duration: 2,
      blend: 0.3,
      a: [0.1, 0.2],
      b: [0.5, -0.4],
      space: 'cartesian' as const,
    };
    const obj = {
      ...newObject('R=\\operatorname{dh}'),
      dh: { rows: ROBOT_PRESETS[0]!.rows, trace: false, trajectory },
    };
    const scene = {
      objects: toPortable([obj]),
      bounds: { x: ['-1', '1'], y: ['-1', '1'], z: ['0', '2'] } as const,
      equalScale: true,
    };
    expect(decodeScene(encodeScene(scene))!.objects[0]!.dh.trajectory).toEqual(trajectory);
  });
});

describe('yüzey LIC paylaşımı', () => {
  it('flow kipi, alan adı ve log korunur; geçersiz ad atılır', async () => {
    const { decodeScene, encodeScene } = await import('./share.ts');
    const { newObject, toPortable } = await import('./objects.ts');
    const o = newObject('z=x^2');
    const scene = {
      objects: toPortable([
        {
          ...o,
          shading: { ...o.shading, colorMode: 'flow' as const, flowField: 'E', flowLog: true },
        },
        { ...o, shading: { ...o.shading, colorMode: 'flow' as const, flowField: '<b>' } },
      ]),
      bounds: { x: ['-5', '5'], y: ['-5', '5'], z: ['-5', '5'] } as const,
      equalScale: false,
    };
    const back = decodeScene(encodeScene(scene))!;
    expect(back.objects[0]!.shading).toMatchObject({
      colorMode: 'flow',
      flowField: 'E',
      flowLog: true,
    });
    expect(back.objects[1]!.shading!.flowField).toBeUndefined();
  });
});
