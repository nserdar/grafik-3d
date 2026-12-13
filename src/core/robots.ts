import type { DhConvention, DhRow, JointType } from './dh.ts';

/**
 * Hazır robotların kinematik parametreleri (yalnızca DH tabloları; mesh/model yok, lisans
 * sorunu yaratmaz). Uzunluklar metre. Eklem değişkenleri q_1 … q_n; limitler eklem
 * kaydırıcılarının aralığı olur (radyan ya da metre).
 *
 * Kaynaklar: Puma 560 — Corke, Robotics Toolbox (p560 standart, p560m modifiye/Craig);
 * UR5 — Universal Robots DH parametreleri (standart); Franka Panda — Franka Control Interface
 * dokümantasyonu (modifiye/Craig, flanş satırıyla); KUKA LBR iiwa 14 R820 — yaygın standart DH
 * tablosu; Stanford kolu ve SCARA — Spong, Hutchinson, Vidyasagar (standart).
 */
export interface RobotPreset {
  id: string;
  title: { tr: string; en: string; de: string };
  rows: DhRow[];
  /** Eklem başına (yalnızca R/P satırları, sırayla) limitler (LaTeX). */
  limits: [string, string][];
  /** Başlangıç duruşu (eklem başına). */
  q0: number[];
  /** Görüntü kutusunun yarı genişliği (m). */
  reach: number;
  /** Tabanın z aralığı alt sınırı (m). */
  floor: number;
}

const PI2 = '\\frac{\\pi}{2}';
const NPI2 = '-\\frac{\\pi}{2}';
const PI = '\\pi';
const R_LIMIT: [string, string] = ['-\\pi', '\\pi'];

function row(
  i: number,
  joint: JointType,
  convention: DhConvention,
  cells: { theta?: string; d?: string; a?: string; alpha?: string },
): DhRow {
  const q = `q_${i}`;
  return {
    theta: cells.theta ?? (joint === 'R' ? q : '0'),
    d: cells.d ?? (joint === 'P' ? q : '0'),
    a: cells.a ?? '0',
    alpha: cells.alpha ?? '0',
    joint,
    convention,
  };
}

/** Standart DH, döner eklemler: [d, a, α] satırları. */
const stdR = (table: [string, string, string][]) =>
  table.map(([d, a, alpha], i) => row(i + 1, 'R', 'std', { d, a, alpha }));

export const ROBOT_PRESETS: readonly RobotPreset[] = [
  {
    id: 'planar2r',
    title: { tr: 'Düzlemsel 2R kol', en: 'Planar 2R arm', de: 'Ebener 2R-Arm' },
    rows: stdR([
      ['0', '1', '0'],
      ['0', '0.8', '0'],
    ]),
    limits: [R_LIMIT, R_LIMIT],
    q0: [0.5, 0.9],
    reach: 2,
    floor: -1,
  },
  {
    id: 'planar3r',
    title: { tr: 'Düzlemsel 3R kol', en: 'Planar 3R arm', de: 'Ebener 3R-Arm' },
    rows: stdR([
      ['0', '1', '0'],
      ['0', '0.8', '0'],
      ['0', '0.4', '0'],
    ]),
    limits: [R_LIMIT, R_LIMIT, R_LIMIT],
    q0: [0.4, 0.8, -0.6],
    reach: 2.4,
    floor: -1,
  },
  {
    id: 'scara',
    title: { tr: 'SCARA (RRPR)', en: 'SCARA (RRPR)', de: 'SCARA (RRPR)' },
    rows: [
      row(1, 'R', 'std', { d: '0.4', a: '0.35' }),
      row(2, 'R', 'std', { a: '0.3', alpha: PI }),
      row(3, 'P', 'std', {}),
      row(4, 'R', 'std', { d: '0.1' }),
    ],
    limits: [R_LIMIT, ['-2.5', '2.5'], ['0', '0.3'], R_LIMIT],
    q0: [0.4, 0.8, 0.1, 0],
    reach: 0.8,
    floor: 0,
  },
  {
    id: 'stanford',
    title: {
      tr: 'Stanford kolu (RRPRRR)',
      en: 'Stanford arm (RRPRRR)',
      de: 'Stanford-Arm (RRPRRR)',
    },
    rows: [
      row(1, 'R', 'std', { d: '0.412', alpha: NPI2 }),
      row(2, 'R', 'std', { d: '0.154', alpha: PI2 }),
      row(3, 'P', 'std', {}),
      row(4, 'R', 'std', { alpha: NPI2 }),
      row(5, 'R', 'std', { alpha: PI2 }),
      row(6, 'R', 'std', { d: '0.263' }),
    ],
    limits: [R_LIMIT, R_LIMIT, ['0.1', '0.8'], R_LIMIT, R_LIMIT, R_LIMIT],
    q0: [0.3, 0.6, 0.4, 0, 0.5, 0],
    reach: 1.2,
    floor: 0,
  },
  {
    id: 'puma',
    title: {
      tr: 'Puma 560 (standart DH)',
      en: 'Puma 560 (standard DH)',
      de: 'Puma 560 (Standard-DH)',
    },
    rows: stdR([
      ['0', '0', PI2],
      ['0', '0.4318', '0'],
      ['0.15005', '0.0203', NPI2],
      ['0.4318', '0', PI2],
      ['0', '0', NPI2],
      ['0', '0', '0'],
    ]),
    limits: Array.from({ length: 6 }, () => R_LIMIT),
    q0: [0, 0.6, -0.4, 0, 0.5, 0],
    reach: 1,
    floor: -1,
  },
  {
    id: 'puma-mdh',
    title: {
      tr: 'Puma 560 (modifiye DH, Craig)',
      en: 'Puma 560 (modified DH, Craig)',
      de: 'Puma 560 (modifizierte DH, Craig)',
    },
    rows: [
      ['0', '0', '0'],
      ['0', '0', NPI2],
      ['0.15005', '0.4318', '0'],
      ['0.4318', '0.0203', NPI2],
      ['0', '0', PI2],
      ['0', '0', NPI2],
    ].map(([d, a, alpha], i) => row(i + 1, 'R', 'mdh', { d, a, alpha })),
    limits: Array.from({ length: 6 }, () => R_LIMIT),
    q0: [0, 0.6, -0.4, 0, 0.5, 0],
    reach: 1,
    floor: -1,
  },
  {
    id: 'ur5',
    title: { tr: 'UR5 (standart DH)', en: 'UR5 (standard DH)', de: 'UR5 (Standard-DH)' },
    rows: stdR([
      ['0.089159', '0', PI2],
      ['0', '-0.425', '0'],
      ['0', '-0.39225', '0'],
      ['0.10915', '0', PI2],
      ['0.09465', '0', NPI2],
      ['0.0823', '0', '0'],
    ]),
    limits: Array.from({ length: 6 }, () => ['-2\\pi', '2\\pi'] as [string, string]),
    q0: [0, -1.2, 1.4, -1.8, -1.57, 0],
    reach: 1.1,
    floor: -0.4,
  },
  {
    id: 'panda',
    title: {
      tr: 'Franka Panda (modifiye DH)',
      en: 'Franka Panda (modified DH)',
      de: 'Franka Panda (modifizierte DH)',
    },
    rows: [
      ...[
        ['0.333', '0', '0'],
        ['0', '0', NPI2],
        ['0.316', '0', PI2],
        ['0', '0.0825', PI2],
        ['0.384', '-0.0825', NPI2],
        ['0', '0', PI2],
        ['0', '0.088', PI2],
      ].map(([d, a, alpha], i) => row(i + 1, 'R', 'mdh', { d, a, alpha })),
      // Flanş
      { theta: '0', d: '0.107', a: '0', alpha: '0', joint: 'F', convention: 'mdh' },
    ],
    limits: [
      ['-2.8973', '2.8973'],
      ['-1.7628', '1.7628'],
      ['-2.8973', '2.8973'],
      ['-3.0718', '-0.0698'],
      ['-2.8973', '2.8973'],
      ['-0.0175', '3.7525'],
      ['-2.8973', '2.8973'],
    ],
    q0: [0, -0.785, 0, -2.356, 0, 1.571, 0.785],
    reach: 1,
    floor: 0,
  },
  {
    id: 'iiwa',
    title: {
      tr: 'KUKA LBR iiwa 14 R820 (standart DH)',
      en: 'KUKA LBR iiwa 14 R820 (standard DH)',
      de: 'KUKA LBR iiwa 14 R820 (Standard-DH)',
    },
    rows: stdR([
      ['0.36', '0', NPI2],
      ['0', '0', PI2],
      ['0.42', '0', PI2],
      ['0', '0', NPI2],
      ['0.4', '0', NPI2],
      ['0', '0', PI2],
      ['0.126', '0', '0'],
    ]),
    limits: [
      ['-2.967', '2.967'],
      ['-2.094', '2.094'],
      ['-2.967', '2.967'],
      ['-2.094', '2.094'],
      ['-2.967', '2.967'],
      ['-2.094', '2.094'],
      ['-3.054', '3.054'],
    ],
    q0: [0, 0.6, 0, -1.2, 0, 0.8, 0],
    reach: 1.2,
    floor: 0,
  },
];

/** Hazır robotun eklem kaydırıcı satırları: q_i = başlangıç değeri, aralık = limit. */
export function presetSliders(p: RobotPreset): { latex: string; slider: [string, string] }[] {
  return p.q0.map((q, i) => ({ latex: `q_${i + 1}=${q}`, slider: p.limits[i]! }));
}
