import { describe, expect, it } from 'vitest';
import { chain, convertTable, maxDifference } from '../core/dh.ts';
import { fkPlanar, ik2r, ik3r, wrap } from '../core/ik.ts';
import { ROBOT_PRESETS } from '../core/robots.ts';
import { evaluateConstant, resolveObjects } from './analyze.ts';
import { robotValues } from './dhStep.ts';
import { planarArm } from './ik.ts';
import { newObject } from './objects.ts';

const preset = (id: string) => ROBOT_PRESETS.find((p) => p.id === id)!;

/** Hazır robotun T₀ₙ'i (verilen q ile). */
function tip(id: string, q: number[]) {
  const p = preset(id);
  const objects = [
    ...q.map((v, i) => newObject(`q_${i + 1}=${v}`)),
    { ...newObject('R=\\operatorname{dh}'), dh: { rows: p.rows, trace: false } },
  ];
  const r = resolveObjects(objects);
  expect(r.issues).toEqual({});
  return r.chains[objects.at(-1)!.id]!.at(-1)!;
}

describe('hazır robotlar', () => {
  it('her robotun eklem sayısı = limit = başlangıç duruşu; duruş limitlerin içinde', () => {
    for (const p of ROBOT_PRESETS) {
      const joints = p.rows.filter((r) => r.joint !== 'F').length;
      expect(p.limits, p.id).toHaveLength(joints);
      expect(p.q0, p.id).toHaveLength(joints);
      p.q0.forEach((q, i) => {
        const [lo, hi] = p.limits[i]!.map((l) => evaluateConstant(l));
        expect(q, `${p.id} q${i + 1}`).toBeGreaterThanOrEqual(lo!);
        expect(q, `${p.id} q${i + 1}`).toBeLessThanOrEqual(hi!);
      });
    }
  });

  it('UR5 sıfır duruşu: uç (a₂ + a₃, −(d₄ + d₆), d₁ − d₅)', () => {
    const T = tip('ur5', [0, 0, 0, 0, 0, 0]);
    expect(T[3]).toBeCloseTo(-0.81725, 6);
    expect(T[7]).toBeCloseTo(-0.19145, 6);
    expect(T[11]).toBeCloseTo(-0.005491, 6);
  });

  it('Panda sıfır duruşu: flanş (0,088; 0; 0,926), z aşağı', () => {
    const T = tip('panda', [0, 0, 0, 0, 0, 0, 0]);
    expect(T[3]).toBeCloseTo(0.088, 12);
    expect(T[7]).toBeCloseTo(0, 12);
    expect(T[11]).toBeCloseTo(0.926, 12);
    expect(T[10]).toBeCloseTo(-1, 12);
  });

  it('iiwa sıfır duruşu: düz yukarı 1,306 m', () => {
    const T = tip('iiwa', [0, 0, 0, 0, 0, 0, 0]);
    expect(Math.hypot(T[3]!, T[7]!)).toBeLessThan(1e-12);
    expect(T[11]).toBeCloseTo(1.306, 12);
  });

  it('Puma: standart tablonun MDH karşılığı aynı T₀ₙ (dönüştürücüyle)', () => {
    const p = preset('puma');
    const isZero = (l: string) => evaluateConstant(l) === 0;
    const mdh = convertTable(p.rows, 'mdh', isZero);
    const q = [0.3, -0.5, 1.1, 0.2, -0.7, 0.9];
    const values = (rows: typeof p.rows) => {
      const objects = [
        ...q.map((v, i) => newObject(`q_${i + 1}=${v}`)),
        { ...newObject('dh'), dh: { rows, trace: false } },
      ];
      return chain(robotValues(objects.at(-1)!.id, resolveObjects(objects))!).at(-1)!;
    };
    expect(maxDifference(values(p.rows), values(mdh))).toBeLessThan(1e-12);
  });
});

describe('düzlemsel analitik IK', () => {
  it('2R: iki çözüm de hedefe ulaşır; dirsek yukarıda q₂ < 0', () => {
    const r = ik2r(1, 0.8, 1.2, 0.7);
    expect(r.solutions).toHaveLength(2);
    for (const s of r.solutions) {
      const [x, y] = fkPlanar([1, 0.8], s.q);
      expect(x).toBeCloseTo(1.2, 12);
      expect(y).toBeCloseTo(0.7, 12);
    }
    expect(r.solutions[0]).toMatchObject({ elbow: 'up' });
    expect(r.solutions[0]!.q[1]).toBeLessThan(0);
    // Dirsek yukarı: dirsek noktası hedef doğrusunun üstünde (sol tarafında)
    const q1 = r.solutions[0]!.q[0]!;
    expect(Math.cos(q1) * 0.7 - Math.sin(q1) * 1.2).toBeLessThan(0);
  });

  it('2R: ulaşılamaz (uzak / yakın) ve sınırda tek duruş', () => {
    expect(ik2r(1, 0.8, 2, 0).unreachable).toBe('far');
    expect(ik2r(1, 0.5, 0.2, 0).unreachable).toBe('near');
    const edge = ik2r(1, 0.8, 1.8, 0);
    expect(edge.solutions[0]!.q[1]).toBeCloseTo(0, 6);
  });

  it('3R: konum ve yönelim', () => {
    const r = ik3r([1, 0.8, 0.4], 0.9, 1.1, 1.2);
    for (const s of r.solutions) {
      const [x, y, angle] = fkPlanar([1, 0.8, 0.4], s.q);
      expect(x).toBeCloseTo(0.9, 12);
      expect(y).toBeCloseTo(1.1, 12);
      expect(wrap(angle)).toBeCloseTo(1.2, 12);
    }
  });

  it('düzlemsel kol tespiti: 2R/3R hazırları evet, SCARA ve Puma hayır', () => {
    expect(planarArm({ rows: preset('planar2r').rows, trace: false })).toEqual([1, 0.8]);
    expect(planarArm({ rows: preset('planar3r').rows, trace: false })).toEqual([1, 0.8, 0.4]);
    expect(planarArm({ rows: preset('scara').rows, trace: false })).toBeNull();
    expect(planarArm({ rows: preset('puma').rows, trace: false })).toBeNull();
  });

  it('IK çözümü robot zincirinde de hedefe ulaşır (DH ile tutarlı)', () => {
    const s = ik2r(1, 0.8, -0.6, 1.3).solutions[1]!;
    const T = tip('planar2r', s.q);
    expect(T[3]).toBeCloseTo(-0.6, 12);
    expect(T[7]).toBeCloseTo(1.3, 12);
  });
});
