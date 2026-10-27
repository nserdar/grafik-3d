import { describe, expect, it } from 'vitest';
import { advance, startState, SWEEP_SECONDS, type AnimationSettings } from './animate.ts';

const R = [0, 10] as const;
const s = (mode: AnimationSettings['mode'], speed = 1): AnimationSettings => ({ mode, speed });
/** Aralığın `f` kesrini taramak için gereken süre (×1). */
const sec = (f: number) => f * SWEEP_SECONDS;

describe('advance', () => {
  it('×1 hızda aralık SWEEP_SECONDS saniyede taranır; hız çarpanı', () => {
    expect(advance({ value: 0, direction: 1 }, R, s('once'), sec(0.5)).value).toBeCloseTo(5);
    expect(advance({ value: 0, direction: 1 }, R, s('once', 2), sec(0.25)).value).toBeCloseTo(5);
  });

  it('döngü: sondan başa sarar', () => {
    const r = advance({ value: 9, direction: 1 }, R, s('loop'), sec(0.3));
    expect(r.value).toBeCloseTo(2);
    expect(r.done).toBe(false);
  });

  it('bir kez: sonda durur', () => {
    const r = advance({ value: 9, direction: 1 }, R, s('once'), sec(0.3));
    expect(r).toEqual({ value: 10, direction: 1, done: true });
  });

  it('ileri-geri: uçta yön değiştirir; büyük adımda birden çok yansıma', () => {
    const r = advance({ value: 9, direction: 1 }, R, s('bounce'), sec(0.3));
    expect(r.value).toBeCloseTo(8);
    expect(r.direction).toBe(-1);
    const back = advance({ value: 1, direction: -1 }, R, s('bounce'), sec(0.3));
    expect(back.value).toBeCloseTo(2);
    expect(back.direction).toBe(1);
    // 9'dan 25 birim: 10'a (1), 0'a (11), 10'a (21), sonra 4 birim geri → 6, geri yönde
    const big = advance({ value: 9, direction: 1 }, R, s('bounce'), sec(2.5));
    expect(big.value).toBeCloseTo(6);
    expect(big.direction).toBe(-1);
  });

  it('aralık dışındaki değer önce aralığa çekilir; negatif aralık', () => {
    expect(advance({ value: 50, direction: 1 }, R, s('once'), 0)).toMatchObject({ value: 10 });
    // [−5, −1]: −3'ten 2 birim → tam sona (−1) varır, döngüde başa sarar
    expect(advance({ value: -3, direction: 1 }, [-5, -1], s('loop'), sec(0.5)).value).toBeCloseTo(
      -5,
    );
    expect(advance({ value: -3, direction: 1 }, [-5, -1], s('loop'), sec(0.25)).value).toBeCloseTo(
      -2,
    );
  });

  it('startState: bir kez kipinde sondan başlarsa baştan', () => {
    expect(startState(10, R, 'once').value).toBe(0);
    expect(startState(10, R, 'loop').value).toBe(10);
  });
});
