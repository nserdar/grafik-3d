import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { GROUP_MS, redo, startHistory, undo, useHistory } from './history.ts';
import { newObject, toPortable, useObjects } from './objects.ts';
import { useSettings } from './settings.ts';

let t = 0;
let stop: () => void;
const latex = () => useObjects.getState().objects.map((o) => o.latex);
const type = (text: string) => {
  const { objects, update } = useObjects.getState();
  update(objects[0]!.id, { latex: text });
};
/** Bekleyen kaydı işletir (gerçekte görev sonunda) ve saati ilerletir. */
const later = async (ms = GROUP_MS + 1) => {
  await Promise.resolve();
  t += ms;
};

beforeEach(() => {
  t = 1000;
  useObjects.setState({ objects: [newObject('z=x')], playing: {} });
  useSettings.getState().resetBounds();
  stop = startHistory(() => t);
});
afterEach(() => stop());

describe('geri al / yinele', () => {
  it('art arda yazma tek adım; ara verince yeni adım', async () => {
    type('z=x^');
    await later(100);
    type('z=x^2');
    await later();
    type('z=x^2+1');
    undo();
    expect(latex()).toEqual(['z=x^2']);
    undo();
    expect(latex()).toEqual(['z=x']);
    expect(useHistory.getState()).toEqual({ canUndo: false, canRedo: true });
    redo();
    redo();
    expect(latex()).toEqual(['z=x^2+1']);
  });

  it('satır ekleme ve silme ayrı adım', async () => {
    type('z=y');
    await later(10);
    useObjects.getState().add(undefined, 'a=1');
    await later(10);
    type('z=2y');
    expect(latex()).toEqual(['z=2y', 'a=1']);
    undo();
    expect(latex()).toEqual(['z=y', 'a=1']);
    undo();
    expect(latex()).toEqual(['z=y']);
    undo();
    expect(latex()).toEqual(['z=x']);
  });

  it('yeni değişiklik yinelemeyi siler', async () => {
    type('z=1');
    await later();
    undo();
    type('z=2');
    await Promise.resolve();
    expect(useHistory.getState().canRedo).toBe(false);
    redo();
    expect(latex()).toEqual(['z=2']);
  });

  it('görüntü aralığı da geri alınır', async () => {
    useSettings.getState().setBoundText('x', 1, '10');
    await later();
    useSettings.getState().setEqualScale(true);
    undo();
    expect(useSettings.getState().equalScale).toBe(false);
    undo();
    expect(useSettings.getState().bounds.x).toEqual([-5, 5]);
  });

  it('geri alma oynatmayı durdurur ve kimlikleri korur', async () => {
    const id = useObjects.getState().objects[0]!.id;
    type('a=1');
    useObjects.getState().setPlaying(id, true);
    await later();
    type('a=2');
    undo();
    expect(useObjects.getState().playing).toEqual({});
    expect(useObjects.getState().objects[0]!.id).toBe(id);
  });
});

describe('aynı anda gelen güncellemeler', () => {
  it('liste ve aralık birlikte değişince (örnek yükleme) tek adım', async () => {
    useObjects.getState().replaceAll(toPortable([newObject('z=y^2')]));
    useSettings.getState().setEqualScale(true);
    await Promise.resolve();
    undo();
    expect(latex()).toEqual(['z=x']);
    expect(useSettings.getState().equalScale).toBe(false);
    expect(useHistory.getState().canUndo).toBe(false);
  });
});
