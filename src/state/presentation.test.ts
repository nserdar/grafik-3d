import { beforeEach, describe, expect, it } from 'vitest';
import { DEFAULT_BOUNDS } from '../core/bounds.ts';
import { toPortable, newObject, useObjects } from './objects.ts';
import { usePresentation } from './presentation.ts';
import { useSettings } from './settings.ts';
import type { SharedStep } from './share.ts';

const step = (latex: string): SharedStep => ({
  objects: toPortable([newObject(latex)]),
  bounds: { x: ['-5', '5'], y: ['-5', '5'], z: ['-5', '5'] },
  equalScale: false,
});

describe('sunum deposu', () => {
  beforeEach(() => usePresentation.setState({ steps: [], index: null, presenting: false }));

  it('ekle (araya), taşı, güncelle, sil; seçili adım izlenir', () => {
    const s = usePresentation.getState();
    s.addStep(step('a=1'));
    s.addStep(step('a=3'));
    expect(s.addStep(step('a=2'), 1)).toBe(1);
    const latex = () => usePresentation.getState().steps.map((x) => x.objects[0]!.latex);
    expect(latex()).toEqual(['a=1', 'a=2', 'a=3']);
    s.moveStep(1, 1);
    expect(latex()).toEqual(['a=1', 'a=3', 'a=2']);
    expect(usePresentation.getState().index).toBe(2); // taşınan seçiliydi
    s.moveStep(0, -1); // başta: değişmez
    expect(latex()).toEqual(['a=1', 'a=3', 'a=2']);
    s.replaceStep(0, step('a=0'));
    expect(latex()[0]).toBe('a=0');
    expect(usePresentation.getState().index).toBe(0); // güncellenen seçilir
    s.removeStep(2);
    expect(latex()).toEqual(['a=0', 'a=3']);
    expect(usePresentation.getState().index).toBe(0);
  });

  it('son adım silinince sunum biter', () => {
    const s = usePresentation.getState();
    s.addStep(step('a=1'));
    s.setPresenting(true);
    s.removeStep(0);
    expect(usePresentation.getState()).toMatchObject({ steps: [], index: null, presenting: false });
  });
});

describe('adım yükleme', () => {
  it('replaceAll(keepIds): aynı sıradaki satır kimliği korunur (morph eşleşmesi)', () => {
    useObjects.getState().replaceAll(toPortable([newObject('z=x'), newObject('a=1')]));
    const before = useObjects.getState().objects.map((o) => o.id);
    useObjects
      .getState()
      .replaceAll(toPortable([newObject('z=2x'), newObject('a=2'), newObject('b=1')]), true);
    const after = useObjects.getState().objects;
    expect(after.slice(0, 2).map((o) => o.id)).toEqual(before);
    expect(after[2]!.id).not.toBe(before[0]);
    expect(after.map((o) => o.latex)).toEqual(['z=2x', 'a=2', 'b=1']);
  });

  it('aynı aralık yeniden yüklenince sınır nesnesi değişmez (kamera yeniden sığdırılmaz)', () => {
    const before = useSettings.getState().bounds;
    useSettings.getState().load({ x: ['-5', '5'], y: ['-5', '5'], z: ['-5', '5'] }, false);
    expect(useSettings.getState().bounds).toBe(before);
    expect(before).toEqual(DEFAULT_BOUNDS);
  });
});
