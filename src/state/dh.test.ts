import { describe, expect, it } from 'vitest';
import { DEFAULT_BOUNDS } from '../core/bounds.ts';
import { classify } from '../core/classify.ts';
import { DEFAULT_DH, type DhSettings } from '../core/dh.ts';
import { runJob } from '../geometry/jobs.ts';
import { jobFor, resolveObjects } from './analyze.ts';
import { fromPortable, newObject, toPortable } from './objects.ts';
import { highlightedFrame, robotValues, useDhStep } from './dhStep.ts';
import { decodeScene, encodeScene } from './share.ts';

const robot = (latex: string, dh: DhSettings = DEFAULT_DH) => ({ ...newObject(latex), dh });

describe('robot satırı (DH tablosu)', () => {
  it('"dh" ve "R = dh" robot; başka adlar değil', () => {
    expect(classify('dh').kind).toBe('robot');
    expect(classify('R=dh')).toMatchObject({ kind: 'robot', name: 'R' });
    expect(classify('x=dh').kind).toBe('error');
  });

  it('varsayılan 2R: zincir T₀₀…T₀₂, uç (cos q₁ + cos(q₁+q₂), …); ad çerçeve olarak kullanılır', () => {
    const objects = [
      newObject('q_1=0.4'),
      newObject('q_2=0.9'),
      robot('R=\\operatorname{dh}'),
      newObject('T=R\\operatorname{trans}\\left(0,0,1\\right)'),
    ];
    const r = resolveObjects(objects);
    expect(r.issues).toEqual({});
    const c = r.chains[objects[2]!.id]!;
    expect(c).toHaveLength(3);
    expect(c[2]![3]).toBeCloseTo(Math.cos(0.4) + Math.cos(1.3), 12);
    expect(r.frames.T![11]).toBeCloseTo(1, 12);
    const mesh = runJob(jobFor(objects[2]!, DEFAULT_BOUNDS, r, 'full')!);
    expect(mesh.colors!.length).toBe(mesh.positions.length);
  });

  it('tanımsız eklem değişkeni ve bozuk hücre', () => {
    const missing = [robot('dh')];
    expect(resolveObjects(missing).issues[missing[0]!.id]).toEqual({
      code: 'undefined-symbol',
      detail: 'q_1,q_2',
    });
    const broken = [
      robot('dh', { rows: [{ ...DEFAULT_DH.rows[0]!, theta: '\\sin(' }], trace: false }),
    ];
    expect(resolveObjects(broken).entries[broken[0]!.id]).toMatchObject({
      kind: 'error',
      issue: { code: 'syntax' },
    });
  });

  it('bağlantıda tablo (modifiye satır, prizmatik) korunur', () => {
    const dh: DhSettings = {
      rows: [
        { theta: 'q_1', d: '0.4', a: '0', alpha: '0', joint: 'R', convention: 'std' },
        { theta: '0', d: 'q_2', a: '0.3', alpha: '\\frac{\\pi}{2}', joint: 'P', convention: 'mdh' },
      ],
      trace: true,
    };
    const scene = {
      objects: toPortable([robot('dh', dh), newObject('z=1')]),
      bounds: { x: ['-5', '5'], y: ['-5', '5'], z: ['-5', '5'] } as const,
      equalScale: false,
    };
    const back = decodeScene(encodeScene(scene))!;
    expect(back.objects[0]!.dh).toEqual(dh);
    expect(fromPortable(back.objects)[1]!.dh).toEqual(DEFAULT_DH);
  });

  it('adım adım: sayısal tablo ve iki yönlü vurgu (sahne öncelikli)', () => {
    const objects = [newObject('q_1=0.4'), newObject('q_2=0.9'), robot('R=\\operatorname{dh}')];
    const r = resolveObjects(objects);
    expect(robotValues(objects[2]!.id, r)).toEqual([
      { theta: 0.4, d: 0, a: 1, alpha: 0, convention: 'std' },
      { theta: 0.9, d: 0, a: 1, alpha: 0, convention: 'std' },
    ]);
    expect(robotValues(objects[0]!.id, r)).toBeNull();
    expect(highlightedFrame({ tableRow: 1, sceneFrame: null })).toBe(2);
    expect(highlightedFrame({ tableRow: 1, sceneFrame: 1 })).toBe(1);
    expect(highlightedFrame({ tableRow: null, sceneFrame: null })).toBeNull();
    useDhStep.getState().start(objects[2]!.id);
    expect(useDhStep.getState()).toMatchObject({ t: 0, playing: false });
    useDhStep.getState().stop();
    expect(useDhStep.getState().id).toBeNull();
  });
});
