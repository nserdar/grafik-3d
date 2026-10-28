import { describe, expect, it } from 'vitest';
import { DEFAULT_SHADING } from '../core/shading.ts';
import { DEFAULT_DISPLAY, parseDisplay } from './display.ts';
import { advancedTools, type ToolContext } from './level.ts';
import { newObject } from './objects.ts';

const SURFACE: ToolContext = {
  surface: true,
  surfaceProbe: true,
  curveProbe: false,
  geodesic: true,
};
const CURVE: ToolContext = {
  surface: false,
  surfaceProbe: false,
  curveProbe: true,
  geodesic: false,
};

describe('Temel ↔ İleri katmanlama', () => {
  it('varsayılan düzey Temel; kayıtlı tercih okunur', () => {
    expect(DEFAULT_DISPLAY.advanced).toBe(false);
    expect(parseDisplay({ advanced: true }).advanced).toBe(true);
    expect(parseDisplay({ advanced: 'evet' }).advanced).toBe(false);
  });

  it('Temel düzeyde yüzeyin ileri araçları gizli ve sayılır', () => {
    const { show, hidden } = advancedTools(newObject('z=xy'), SURFACE, false);
    expect(show).toMatchObject({ curvature: false, shape: false, gauss: false, geodesic: false });
    expect(hidden).toBe(4);
  });

  it('İleri düzeyde yalnızca uygulanabilir araçlar görünür', () => {
    const surface = advancedTools(newObject('z=xy'), SURFACE, true);
    expect(surface.show).toEqual({
      curvature: true,
      shape: true,
      gauss: true,
      frame: false,
      extras: false,
      geodesic: true,
    });
    expect(surface.hidden).toBe(0);
    const curve = advancedTools(newObject('(\\cos t,\\sin t,t)'), CURVE, true);
    expect(curve.show).toMatchObject({ frame: true, extras: true, curvature: false });
  });

  it('açık araç Temel düzeyde de görünür kalır (paylaşılan sahnede kaybolmaz)', () => {
    const obj = {
      ...newObject('z=xy'),
      shading: { ...DEFAULT_SHADING, colorMode: 'K' as const },
      geodesic: { ...newObject().geodesic, enabled: true },
    };
    const { show, hidden } = advancedTools(obj, SURFACE, false);
    expect(show.curvature).toBe(true);
    expect(show.geodesic).toBe(true);
    expect(hidden).toBe(2);
    const curve = {
      ...newObject('(\\cos t,\\sin t,t)'),
      probe: { ...newObject().probe, enabled: true, frame: 'bishop' as const },
    };
    expect(advancedTools(curve, CURVE, false).show).toMatchObject({ frame: true, extras: false });
  });

  it('prob kapalıyken prob araçları uygulanamaz (sayılmaz)', () => {
    const ctx = { ...SURFACE, surfaceProbe: false };
    expect(advancedTools(newObject('z=xy'), ctx, false).hidden).toBe(2);
  });
});
