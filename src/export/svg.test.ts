import { describe, expect, it } from 'vitest';
import { linearToHex, renderSvg, type SvgScene } from './svg.ts';

/** Ortografik: x → ekran x, y → ekran y (aşağı), derinlik = 10 − z (kamera +z'de). */
const project = (p: [number, number, number]): [number, number, number] => [
  100 * p[0],
  -100 * p[1],
  10 - p[2],
];

const tri = (z: number, color: [number, number, number]) => ({
  name: `z${z}`,
  tris: { positions: Float32Array.from([0, 0, z, 1, 0, z, 0, 1, z]), colors: null },
  color,
  opacity: 1,
});

describe('SVG dışa aktarımı', () => {
  it('uzaktaki üçgen önce yazılır (ressam algoritması)', () => {
    const scene: SvgScene = {
      parts: [tri(1, [0, 0, 1]), tri(0, [1, 0, 0])],
      lines: [],
      labels: [],
      project,
      eye: [0.3, 0.3, 10],
      background: '#ffffff',
    };
    const { svg, triangles } = renderSvg(scene);
    expect(triangles).toBe(2);
    expect(svg.startsWith('<svg xmlns="http://www.w3.org/2000/svg"')).toBe(true);
    const red = svg.indexOf('fill="#f');
    const blue = svg.indexOf('fill="#0000');
    expect(red).toBeGreaterThan(0);
    expect(blue).toBeGreaterThan(red); // z = 1 yakın (derinlik 9): sonra
    expect(svg).toContain('<rect');
  });

  it('çizgiler parçalanır ve arkadaki yüzeyin önünde, öndekinin arkasında kalır', () => {
    const { svg } = renderSvg({
      parts: [tri(1, [0, 0, 1])],
      lines: [{ a: [0, 0, 0], b: [0, 0, 2], color: '#888', width: 1 }],
      labels: [{ at: [0, 0, 2.2], text: 'z<', color: '#888' }],
      project,
      eye: [0, 0, 10],
      background: null,
    });
    const lines = [...svg.matchAll(/<line /g)].length;
    expect(lines).toBe(24);
    const poly = svg.indexOf('<polygon');
    const firstLine = svg.indexOf('<line');
    const lastLine = svg.lastIndexOf('<line');
    expect(firstLine).toBeLessThan(poly);
    expect(lastLine).toBeGreaterThan(poly);
    expect(svg).toContain('>z&lt;</text>');
    expect(svg).not.toContain('<rect');
  });

  it('küçük ya da kameranın arkasındaki üçgenler atlanır; renk dönüşümü', () => {
    const { triangles } = renderSvg({
      parts: [tri(0, [1, 1, 1]), tri(20, [1, 1, 1])],
      lines: [],
      labels: [],
      project: (p) => (p[2] > 10 ? null : project(p)),
      eye: [0, 0, 10],
      background: null,
    });
    expect(triangles).toBe(1);
    expect(linearToHex([1, 0, 0.2158])).toBe('#ff0080');
  });
});
