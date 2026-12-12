import { describe, expect, it } from 'vitest';
import { canvasAction } from './canvasKeys.ts';

const key = (
  k: string,
  mods: Partial<Record<'shiftKey' | 'altKey' | 'ctrlKey' | 'metaKey', boolean>> = {},
) =>
  canvasAction({ key: k, shiftKey: false, altKey: false, ctrlKey: false, metaKey: false, ...mods });

describe('tuval tuşları', () => {
  it('oklar döndürür; Shift ince adım', () => {
    const right = key('ArrowRight');
    expect(right).toMatchObject({ type: 'orbit', elevation: 0 });
    expect((right as { azimuth: number }).azimuth).toBeCloseTo((15 * Math.PI) / 180, 12);
    const up = key('ArrowUp', { shiftKey: true });
    expect(up).toMatchObject({ type: 'orbit', azimuth: 0 });
    expect((up as { elevation: number }).elevation).toBeCloseTo((3 * Math.PI) / 180, 12);
  });

  it('yakınlaştırma, kaydırma, hazır görünümler', () => {
    expect(key('+')).toEqual({ type: 'zoom', factor: 0.8 });
    expect(key('-')).toEqual({ type: 'zoom', factor: 1.25 });
    expect(key('W', { shiftKey: true })).toEqual({ type: 'pan', dx: 0, dy: 0.03 });
    expect(key('a')).toEqual({ type: 'pan', dx: -0.1, dy: 0 });
    expect(key('Home')).toEqual({ type: 'view', preset: 'home' });
    expect(key('0')).toEqual({ type: 'view', preset: 'home' });
    expect(key('3')).toEqual({ type: 'view', preset: 'side' });
    expect(key('?')).toEqual({ type: 'describe' });
  });

  it('J L I K probu taşır, [ ] yönü çevirir; Shift ince adım', () => {
    expect(key('l')).toEqual({ type: 'probe', dx: 1, dy: 0, turn: 0 });
    expect(key('J')).toEqual({ type: 'probe', dx: -1, dy: 0, turn: 0 });
    expect(key('I', { shiftKey: true })).toEqual({ type: 'probe', dx: 0, dy: 0.2, turn: 0 });
    expect(key('k')).toEqual({ type: 'probe', dx: 0, dy: -1, turn: 0 });
    expect(key('[')).toMatchObject({ type: 'probe', dx: 0, dy: 0 });
    expect((key(']') as { turn: number }).turn).toBeCloseTo((-15 * Math.PI) / 180, 12);
    expect((key('{', { shiftKey: true }) as { turn: number }).turn).toBeCloseTo(
      (5 * Math.PI) / 180,
      12,
    );
  });

  it('Ctrl/Cmd/Alt kısayollarına ve diğer tuşlara dokunmaz', () => {
    expect(key('ArrowLeft', { metaKey: true })).toBeNull();
    expect(key('+', { ctrlKey: true })).toBeNull();
    expect(key('x')).toBeNull();
    expect(key('Tab')).toBeNull();
  });
});
