import { beforeEach, describe, expect, it } from 'vitest';
import { useObjects } from './objects.ts';
import { togglePlayback } from './playback.ts';

const playing = () => Object.keys(useObjects.getState().playing).sort();

describe('tek düğmeyle oynat/durdur', () => {
  beforeEach(() => {
    const s = useObjects.getState();
    s.replaceAll([]);
    s.add(undefined, 'z=a\\sin x');
    s.add(undefined, 'a=1');
    s.add(undefined, 'b=2');
  });
  const ids = () => {
    const o = useObjects.getState().objects;
    return { a: o.find((x) => x.latex === 'a=1')!.id, b: o.find((x) => x.latex === 'b=2')!.id };
  };

  it('oynayan yoksa ilk kaydırıcı oynar, sonra hepsi durur', () => {
    expect(togglePlayback()).toBe('playing');
    expect(playing()).toEqual([ids().a]);
    expect(togglePlayback()).toBe('paused');
    expect(playing()).toEqual([]);
  });

  it('durdurulanlar tekrar basınca kaldığı yerden sürer', () => {
    const { a, b } = ids();
    useObjects.getState().setPlaying(a, true);
    useObjects.getState().setPlaying(b, true);
    togglePlayback();
    expect(togglePlayback()).toBe('playing');
    expect(playing()).toEqual([a, b].sort());
  });

  it('kaydırıcı yoksa bir şey olmaz', () => {
    useObjects.getState().replaceAll([]);
    useObjects.getState().add(undefined, 'z=x');
    expect(togglePlayback()).toBe('none');
  });
});
