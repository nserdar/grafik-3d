import { describe, expect, it } from 'vitest';
import { boundaryLoop } from './boundaryLoop.ts';
import type { Vec3 } from './probe.ts';

const { PI, cos, sin } = Math;
const disk = (u: number, v: number): Vec3 => [u * cos(v), u * sin(v), 0];

describe('yüzey sınırı (Lenz okları için)', () => {
  it('disk: dikiş ve merkez atılır, kalan çember saat yönünün tersine', () => {
    const loop = boundaryLoop(disk, [0, 1], [0, 2 * PI], 1e-9, 8);
    expect(loop).toHaveLength(1);
    const [a, b] = loop[0]!;
    expect(a![0]).toBeCloseTo(1, 12);
    // +z normaline göre pozitif yön: (1, 0) noktasından +y'ye
    expect(b![1]).toBeGreaterThan(0);
  });

  it('kare: dört kenar, alt kenar +x yönünde', () => {
    const loop = boundaryLoop((u, v) => [u, v, 0], [0, 1], [0, 1], 1e-9, 4);
    expect(loop).toHaveLength(4);
    expect(loop[0]![1]![0]).toBeGreaterThan(loop[0]![0]![0]);
  });

  it('kapalı yüzey (küre): sınır yok', () => {
    const sphere = (u: number, v: number): Vec3 => [sin(u) * cos(v), sin(u) * sin(v), cos(u)];
    expect(boundaryLoop(sphere, [0, PI], [0, 2 * PI], 1e-9)).toHaveLength(0);
  });
});
