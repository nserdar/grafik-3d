import { describe, expect, it } from 'vitest';
import {
  easeInOutCubic,
  fitDistance,
  interpolateDirection,
  interpolatePose,
  keyframePose,
  fogRange,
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

describe('fitDistance', () => {
  const tan = Math.tan((20 * Math.PI) / 180);
  /** Köşelerin ekran koordinatları (−1…1 aralığı ekrana sığar). */
  function project(dir: Dir, corners: Dir[], d: number) {
    const right = unit(cross([0, 0, 1], dir));
    const up = cross(dir, right);
    const dot = (a: Dir, b: Dir) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    return corners.map((c) => {
      const depth = d - dot(c, dir);
      return [dot(c, right) / (depth * tan), dot(c, up) / (depth * tan)];
    });
  }
  const box = (sx: number, sy: number, sz: number): Dir[] =>
    [-1, 1].flatMap((a) =>
      [-1, 1].flatMap((b) => [-1, 1].map((c) => [a * sx, b * sy, c * sz] as Dir)),
    );

  it.each([
    ['küp, ana görünüm', viewDirection('home'), box(5, 5, 5)],
    ['uzun kutu, ana görünüm', viewDirection('home'), box(5, 5, 100)],
    ['yassı kutu, üstten', viewDirection('top'), box(50, 5, 1)],
  ] as const)('%s: tüm köşeler ekranda, en az biri kenarda', (_, dir, corners) => {
    const d = fitDistance(dir, corners, tan, tan, 1);
    const pts = project(dir, [...corners], d);
    const extent = Math.max(...pts.flat().map(Math.abs));
    expect(extent).toBeLessThanOrEqual(1 + 1e-9);
    expect(extent).toBeGreaterThan(0.999);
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

describe('kamera duruşu ara değeri', () => {
  const a = { position: [10, 0, 0], target: [0, 0, 0] } as const;
  const b = { position: [0, 2, 0], target: [1, 0, 0] } as const;

  it('uçlarda duruşların kendisi; ortada uzaklık geometrik ortalama', () => {
    const p0 = interpolatePose(a, b, 0);
    const p1 = interpolatePose(a, b, 1);
    p0.position.forEach((v, i) => expect(v).toBeCloseTo(a.position[i]!, 9));
    p1.position.forEach((v, i) => expect(v).toBeCloseTo(b.position[i]!, 9));
    const m = interpolatePose(a, b, 0.5);
    expect(m.target[0]).toBeCloseTo(0.5, 9);
    const d = Math.hypot(...m.position.map((v, i) => v - m.target[i]!));
    expect(d).toBeCloseTo(Math.sqrt(10 * Math.hypot(-1, 2)), 9);
  });

  it('anahtar kareler: f = k/(n−1) tam duruş k', () => {
    const c = { position: [0, 0, 5], target: [0, 0, 0] } as const;
    const poses = [a, b, c];
    keyframePose(poses, 0.5).position.forEach((v, i) => expect(v).toBeCloseTo(b.position[i]!, 9));
    keyframePose(poses, 1).position.forEach((v, i) => expect(v).toBeCloseTo(c.position[i]!, 6));
    expect(keyframePose([a], 0.3)).toBe(a);
  });
});

describe('sis aralığı', () => {
  it('kutunun önünden başlar, arkasını geçer; kamera kutunun içindeyken de pozitif', () => {
    const [near, far] = fogRange(20, 8);
    expect(near).toBeCloseTo(16.8, 9);
    expect(far).toBeCloseTo(32.8, 9);
    expect(fogRange(1, 8)[0]).toBeGreaterThan(0);
  });
});
