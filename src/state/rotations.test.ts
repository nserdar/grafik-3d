import { describe, expect, it } from 'vitest';
import { maxDifference } from '../core/dh.ts';
import { formLatex, matrixLatex } from '../core/frameLatex.ts';
import { axisAngle, eulerZYX, eulerZYZ, fromZYX, quaternion } from '../core/rotations.ts';
import { resolveObjects } from './analyze.ts';
import { EXAMPLES } from './examples.ts';
import { fromPortable, newObject } from './objects.ts';

const frameOfLatex = (latex: string) => {
  const objects = [newObject(`T=${latex}`)];
  const r = resolveObjects(objects);
  expect(r.issues).toEqual({});
  return r.frames.T!;
};

describe('iki yönlü dönme gösterimleri (satır LaTeX’i)', () => {
  const m = fromZYX(0.4, -0.9, 2.1, [0.5, -1, 2]);
  const p = [0.5, -1, 2] as const;

  it.each([
    ['zyx', eulerZYX(m).angles],
    ['zyz', eulerZYZ(m).angles],
    ['axis', [...axisAngle(m).axis, axisAngle(m).angle]],
    ['quat', [...quaternion(m)]],
  ] as const)('%s biçimi aynı çerçeveyi yazar', (form, values) => {
    expect(maxDifference(frameOfLatex(formLatex(form, values, p)), m)).toBeLessThan(1e-5);
  });

  it('matris değişmezi ve sıfır konumda trans yazılmaz', () => {
    expect(maxDifference(frameOfLatex(matrixLatex(m)), m)).toBeLessThan(1e-5);
    expect(formLatex('zyx', [0.1, 0.2, 0.3], [0, 0, 0])).not.toContain('trans');
  });
});

describe('gimbal kilidi örneği', () => {
  it('θ = π/2 iken dış halkanın noktaları orta halkanın düzleminde (çakışma)', () => {
    const ex = EXAMPLES.find((e) => e.id === 'gimbal')!;
    const objects = fromPortable(ex.scene.objects);
    objects[1]!.latex = '\\theta=\\frac{\\pi}{2}';
    const r = resolveObjects(objects);
    expect(r.issues).toEqual({});
    expect(eulerZYX(r.frames.R!).locked).toBe(true);
    const { psi } = { psi: r.values.psi! };
    // Orta halka düzleminin normali: y′ × x″; θ = π/2'de x″ = −z
    const y1 = [-Math.sin(psi), Math.cos(psi), 0];
    const x2 = [0, 0, -1];
    const normal = [
      y1[1]! * x2[2]! - y1[2]! * x2[1]!,
      y1[2]! * x2[0]! - y1[0]! * x2[2]!,
      y1[0]! * x2[1]! - y1[1]! * x2[0]!,
    ];
    for (const t of [0.3, 1.7, 4]) {
      const outer = [
        -1.8 * Math.sin(t) * Math.sin(psi),
        1.8 * Math.sin(t) * Math.cos(psi),
        1.8 * Math.cos(t),
      ];
      expect(outer.reduce((s, c, i) => s + c * normal[i]!, 0)).toBeCloseTo(0, 12);
    }
  });
});
