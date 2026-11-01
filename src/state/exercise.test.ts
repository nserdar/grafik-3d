import { describe, expect, it } from 'vitest';
import { convertTable, DEFAULT_DH, type DhRow } from '../core/dh.ts';
import { ROBOT_PRESETS } from '../core/robots.ts';
import { evaluateConstant } from './analyze.ts';
import {
  checkTable,
  checkTip,
  createExercise,
  evaluateRows,
  jointNames,
  removeExercise,
} from './exercise.ts';

const puma = ROBOT_PRESETS.find((p) => p.id === 'puma')!.rows;
const isZero = (l: string) => evaluateConstant(l) === 0;

describe('tablo bulma', () => {
  it('aynı tablo ve çerçeveleri başka seçilmiş eşdeğer MDH tablosu doğru', () => {
    expect(checkTable(puma, puma, {}).status).toBe('match');
    expect(checkTable(convertTable(puma, 'mdh', isZero), puma, {}).status).toBe('match');
  });

  it('yanlış uzunluk yakalanır; tek duruşta rastlantı geçmez', () => {
    const wrong = puma.map((r, i) => (i === 1 ? { ...r, a: '0.5' } : r));
    expect(checkTable(wrong, puma, {}).status).toBe('wrong');
    // q₂ = 0'da aynı görünen ama farklı robot: işaret ters
    const flipped = puma.map((r, i) => (i === 1 ? { ...r, theta: '-q_2' } : r));
    expect(checkTable(flipped, puma, {}).status).toBe('wrong');
  });

  it('uç doğru, yönelim farklı ayrı söylenir', () => {
    const arm: DhRow[] = DEFAULT_DH.rows;
    const twisted = arm.map((r, i) => (i === 1 ? { ...r, alpha: '\\frac{\\pi}{2}' } : r));
    expect(checkTable(twisted, arm, {}).status).toBe('position');
  });

  it('bozuk hücre ve tanımsız ad', () => {
    const bad = puma.map((r, i) => (i === 0 ? { ...r, a: 'w' } : r));
    expect(checkTable(bad, puma, {}).status).toBe('invalid');
    expect(evaluateRows([{ ...puma[0]!, a: '\\sin(' }], { q_1: 0 })).toBeNull();
  });

  it('sayı parametreleri cevapta da kullanılır', () => {
    const arm = DEFAULT_DH.rows.map((r) => ({ ...r, a: 'L' }));
    const mine = DEFAULT_DH.rows.map((r) => ({ ...r, a: '2' }));
    expect(checkTable(mine, arm, { L: 2 }).status).toBe('match');
  });
});

describe('alıştırma kurma', () => {
  it('tablo türünde eklem satırları boşalır, sabit satır düşer; kaldırınca cevap döner', () => {
    const panda = ROBOT_PRESETS.find((p) => p.id === 'panda')!.rows;
    const dh = { rows: panda, trace: true, jacobian: 'v' as const };
    const ex = createExercise(dh, 'table');
    expect(ex.rows).toHaveLength(7);
    expect(ex.rows.every((r) => r.a === '0' && r.alpha === '0' && r.d === '0')).toBe(true);
    expect(ex.rows[1]!.theta).toBe('q_2');
    expect(ex.trace).toBe(false);
    expect(ex.jacobian).toBeUndefined();
    expect(jointNames(ex.exercise!.answer)).toHaveLength(7);
    const back = removeExercise(ex);
    expect(back.rows).toEqual(panda);
    expect(back.exercise).toBeUndefined();
  });

  it('uç türünde tablo görünür kalır', () => {
    const ex = createExercise(DEFAULT_DH, 'tip');
    expect(ex.rows).toEqual(DEFAULT_DH.rows);
    expect(ex.exercise?.kind).toBe('tip');
  });
});

describe('uç tahmini', () => {
  const rows = evaluateRows(DEFAULT_DH.rows, { q_1: 0.5, q_2: 1 })!;
  const x = Math.cos(0.5) + Math.cos(1.5);
  const y = Math.sin(0.5) + Math.sin(1.5);

  it('kabul eşiği kol boyunun %2si', () => {
    const near = checkTip([x + 0.03, y, 0], rows);
    expect(near.ok).toBe(true);
    expect(near.tolerance).toBeCloseTo(0.04, 12);
    const far = checkTip([x + 0.2, y, 0], rows);
    expect(far.ok).toBe(false);
    expect(far.error).toBeCloseTo(0.2, 9);
    expect(far.tip[0]).toBeCloseTo(x, 12);
  });
});
