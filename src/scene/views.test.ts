import { describe, expect, it } from 'vitest';
import {
  easeInOutCubic,
  interpolateDirection,
  viewDirection,
  type Dir,
  type ViewPreset,
} from './views.ts';

const cross = (a: Dir, b: Dir): Dir => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const unit = (v: Dir): Dir => {
  const l = Math.hypot(...v);
  return [v[0] / l, v[1] / l, v[2] / l];
};
const round = (v: Dir) => v.map((c) => Math.round(c * 1000) / 1000 + 0);

/**
 * three.js'teki lookAt ile aynı taban (kamera.up = +z):
 * ekranın sağı = up × geri, ekranın yukarısı = geri × sağ (geri = kameranın baktığı yönün tersi).
 */
function screenAxes(preset: ViewPreset) {
  const back = viewDirection(preset);
  const right = unit(cross([0, 0, 1], back));
  const up = cross(back, right);
  return { right: round(right), up: round(up) };
}

describe('viewDirection: ekranda eksenlerin yönü', () => {
  it('üst: x sağa, y yukarı', () => {
    expect(screenAxes('top')).toEqual({ right: [1, 0, 0], up: [0, 1, 0] });
  });

  it('ön: y sağa, z yukarı', () => {
    expect(screenAxes('front')).toEqual({ right: [0, 1, 0], up: [0, 0, 1] });
  });

  it('yan: x sağa, z yukarı', () => {
    expect(screenAxes('side')).toEqual({ right: [1, 0, 0], up: [0, 0, 1] });
  });

  it('ana görünüm: z ekranda yukarı, x izleyiciye doğru', () => {
    const back = viewDirection('home');
    expect(back[0]).toBeGreaterThan(0.5); // kamera +x tarafında
    expect(screenAxes('home').up[2]).toBeGreaterThan(0.8);
  });

  it.each(['home', 'top', 'front', 'side', 'iso'] as const)('%s birim vektör', (p) => {
    expect(Math.hypot(...viewDirection(p))).toBeCloseTo(1, 12);
  });
});

describe('interpolateDirection', () => {
  it('uçlarda başlangıç ve bitiş yönünü verir', () => {
    const a = viewDirection('home');
    const b = viewDirection('side');
    expect(round(interpolateDirection(a, b, 0))).toEqual(round(a));
    expect(round(interpolateDirection(a, b, 1))).toEqual(round(b));
  });

  it('ara noktalar birim uzunlukta', () => {
    const a = viewDirection('iso');
    const b = viewDirection('top');
    for (let t = 0; t <= 1; t += 0.1) {
      expect(Math.hypot(...interpolateDirection(a, b, t))).toBeCloseTo(1, 12);
    }
  });

  it('yatay açıda en kısa yoldan döner (350° → 10° geçişi 360°ten geçer)', () => {
    const deg = (d: number): Dir => [
      Math.cos((d * Math.PI) / 180),
      Math.sin((d * Math.PI) / 180),
      0,
    ];
    const mid = interpolateDirection(deg(350), deg(10), 0.5);
    expect(round(mid)).toEqual([1, 0, 0]);
  });
});

describe('easeInOutCubic', () => {
  it('0 → 0, 0.5 → 0.5, 1 → 1 ve tekdüze artan', () => {
    expect(easeInOutCubic(0)).toBe(0);
    expect(easeInOutCubic(0.5)).toBe(0.5);
    expect(easeInOutCubic(1)).toBe(1);
    let prev = -1;
    for (let t = 0; t <= 1; t += 0.05) {
      const v = easeInOutCubic(t);
      expect(v).toBeGreaterThanOrEqual(prev);
      prev = v;
    }
  });
});
