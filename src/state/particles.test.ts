import { describe, expect, it } from 'vitest';
import { classify } from '../core/classify.ts';
import { drawVertex, simFragment } from '../scene/particleShaders.ts';
import { DEFAULT_FIELD } from '../geometry/field.ts';
import { gpuField, typicalSpeed } from './ParticleSync.ts';
import { decodeScene, encodeScene } from './share.ts';
import { newObject, toPortable } from './objects.ts';

describe('GPU parçacıkları', () => {
  it("alan GLSL'e çevrilir; bilinmeyen fonksiyonda neden verilir", () => {
    const g = gpuField(classify('F=(-y, a x, sin(z))'));
    expect(g.ok).toBe(true);
    if (g.ok) {
      expect(g.params).toEqual(['a']);
      const sim = simFragment(g.bodies);
      expect(sim).toContain('vec3 F(vec3 q)');
      expect(sim).toContain('u_p[0]');
      expect(drawVertex(g.bodies)).toContain('viridis');
    }
    expect(gpuField(classify('x^2+y^2=1'))).toEqual({ ok: false, reason: 'unsupported' });
  });

  it('tipik hız: dönme alanında %95 değeri kutu köşesine yakın; düzlemde maske uygulanır', () => {
    const bounds = { x: [-1, 1], y: [-1, 1], z: [-1, 1] } as const;
    const f = (x: number, y: number, z: number, out: Float64Array) => {
      out[0] = -y;
      out[1] = x;
      out[2] = 5 * z;
    };
    const free = typicalSpeed(f, bounds, [1, 1, 1], null);
    const flat = typicalSpeed(f, bounds, [1, 1, 0], { axis: 2, at: 0.5 });
    expect(free).toBeGreaterThan(3);
    expect(flat).toBeGreaterThan(1);
    expect(flat).toBeLessThanOrEqual(Math.SQRT2);
  });

  it('paylaşımda ayar korunur, geçersiz sayı varsayılana döner', () => {
    const o = newObject('F=(-y,x,0)');
    const scene = {
      objects: toPortable([
        { ...o, field: { ...DEFAULT_FIELD, particles: { count: 65536, speed: 2 } } },
        { ...o, field: { ...DEFAULT_FIELD, particles: { count: 7, speed: 9 } } },
        o,
      ]),
      bounds: { x: ['-5', '5'], y: ['-5', '5'], z: ['-5', '5'] } as const,
      equalScale: false,
    };
    const back = decodeScene(encodeScene(scene))!;
    expect(back.objects[0]!.field!.particles).toEqual({ count: 65536, speed: 2 });
    expect(back.objects[1]!.field!.particles).toEqual({ count: 16384, speed: 1 });
    expect(back.objects[2]!.field?.particles).toBeUndefined();
  });
});
