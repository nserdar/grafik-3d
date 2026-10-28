import { describe, expect, it } from 'vitest';
import { DEFAULT_DISPLAY, labelScaleOf, parseDisplay } from './display.ts';

describe('görünüm tercihleri', () => {
  it('eksik ya da bozuk alanlar varsayılan; eski kayıtlar (yalnız yazı/tema) korunur', () => {
    expect(parseDisplay(null)).toEqual(DEFAULT_DISPLAY);
    expect(parseDisplay({ largeText: true, fog: 'evet', oit: false })).toEqual({
      ...DEFAULT_DISPLAY,
      largeText: true,
      oit: false,
    });
    expect(DEFAULT_DISPLAY).toMatchObject({ shadow: true, dropLines: true, fog: false, oit: true });
  });

  it('etiket büyütmesi', () => {
    expect(labelScaleOf({ largeText: false, projector: false })).toBe(1);
    expect(labelScaleOf({ largeText: true, projector: true })).toBeCloseTo(1.61, 9);
  });
});
