import { beforeEach, describe, expect, it } from 'vitest';
import { SWEEP_SECONDS } from '../core/animate.ts';
import { registerAnimator, tick, tickAnimators } from './clock.ts';
import { newObject, useObjects } from './objects.ts';

function load(...latex: string[]) {
  const objects = latex.map((l) => newObject(l));
  useObjects.setState({ objects, playing: {} });
  return objects.map((o) => o.id);
}
const latexOf = (id: string) => useObjects.getState().objects.find((o) => o.id === id)!.latex;

describe('merkezi saat', () => {
  beforeEach(() => useObjects.setState({ objects: [], playing: {} }));

  it('oynatılan kaydırıcıları aynı karede ilerletir; ötekilere dokunmaz', () => {
    const [a, b, c] = load('a=0', 'b=-10', 'c=3');
    useObjects.getState().setPlaying(a!, true);
    useObjects.getState().setPlaying(b!, true);
    // Varsayılan aralık [−10, 10]: çeyrek tarama = 5 birim
    tick(SWEEP_SECONDS / 4);
    expect(latexOf(a!)).toBe('a=5');
    expect(latexOf(b!)).toBe('b=-5');
    expect(latexOf(c!)).toBe('c=3');
  });

  it('küçük adımlar birikir (yuvarlama ilerlemeyi durdurmaz)', () => {
    const [a] = load('a=0');
    useObjects.getState().setPlaying(a!, true);
    for (let i = 0; i < 60; i++) tick(SWEEP_SECONDS / 600); // 60 × 1/600 = 0.1 tarama
    expect(latexOf(a!)).toBe('a=2');
  });

  it('bir kez kipinde sona varınca durur', () => {
    const [a] = load('a=9');
    useObjects.getState().update(a!, { animation: { mode: 'once', speed: 1 } });
    useObjects.getState().setPlaying(a!, true);
    tick(SWEEP_SECONDS);
    expect(latexOf(a!)).toBe('a=10');
    expect(useObjects.getState().playing[a!]).toBeUndefined();
  });

  it('elle değiştirilen değerden devam eder', () => {
    const [a] = load('a=0');
    useObjects.getState().setPlaying(a!, true);
    tick(SWEEP_SECONDS / 20); // a = 1
    useObjects.getState().update(a!, { latex: 'a=-8' });
    tick(SWEEP_SECONDS / 20);
    expect(latexOf(a!)).toBe('a=-7');
  });

  it('kaydırıcısı olmayan satır (türetilmiş parametre) durdurulur', () => {
    const [, d] = load('a=1', 'd=2a');
    useObjects.getState().setPlaying(d!, true);
    tick(0.1);
    expect(useObjects.getState().playing[d!]).toBeUndefined();
    expect(latexOf(d!)).toBe('d=2a');
  });
});

describe('saat oynatıcıları (animatör)', () => {
  it('kayıtlılar aynı adımla ilerler; kaydı silinen çağrılmaz', () => {
    const seen: number[] = [];
    const stop = registerAnimator((s) => seen.push(s));
    tickAnimators(0.5);
    stop();
    tickAnimators(0.25);
    expect(seen).toEqual([0.5]);
  });
});
