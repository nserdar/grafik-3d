import { DEFAULT_BOUNDS } from '../core/bounds.ts';
import type { CurvatureMode } from '../core/curvature.ts';
import { DEFAULT_SHADING } from '../core/shading.ts';
import type { CurvatureStats } from '../geometry/curvatureMap.ts';
import { runJob } from '../geometry/jobs.ts';
import { jobFor, resolveObjects } from './analyze.ts';
import { newObject, type PlotObject } from './objects.ts';

/**
 * Yerleşik sayısal öz-denetimler: bilinen yanıtı olan yüzeyler uygulamanın kendi hattından
 * (ayrıştırma → dual türevler → ağ → eğrilik) geçirilir ve sonuç beklenenle karşılaştırılır.
 */
export interface SelfCheckCase {
  id:
    | 'sphere'
    | 'torus'
    | 'implicitSphere'
    | 'implicitTorus'
    | 'catenoid'
    | 'helicoid'
    | 'pseudosphere';
  latex: string;
  u?: [string, string];
  v?: [string, string];
  /** Ölçülen büyüklük (LaTeX benzeri kısa ad) */
  quantity: string;
  measure: (s: CurvatureStats) => number;
  expected: number;
  /** Beklenenin yazımı (π katları) */
  expectedText: string;
  /** Mutlak tolerans */
  tolerance: number;
  /** Kapalı yüzeyde beklenen χ */
  chi?: number;
}

const FOUR_PI = 4 * Math.PI;

export const SELF_CHECKS: readonly SelfCheckCase[] = [
  {
    id: 'sphere',
    latex: '\\left(2\\sin v\\cos u,2\\sin v\\sin u,2\\cos v\\right)',
    v: ['0', '\\pi'],
    quantity: '∫∫K dA',
    measure: (s) => s.totalK,
    expected: FOUR_PI,
    expectedText: '4π',
    tolerance: 0.01 * FOUR_PI,
    chi: 2,
  },
  {
    id: 'torus',
    latex: '\\left(\\left(3+\\cos v\\right)\\cos u,\\left(3+\\cos v\\right)\\sin u,\\sin v\\right)',
    v: ['0', '2\\pi'],
    quantity: '∫∫K dA',
    measure: (s) => s.totalK,
    expected: 0,
    expectedText: '0',
    tolerance: 0.01 * FOUR_PI,
    chi: 0,
  },
  {
    id: 'implicitSphere',
    latex: 'x^2+y^2+z^2=9',
    quantity: '∫∫K dA',
    measure: (s) => s.totalK,
    expected: FOUR_PI,
    expectedText: '4π',
    tolerance: 0.03 * FOUR_PI,
    chi: 2,
  },
  {
    id: 'implicitTorus',
    latex: '\\left(x^2+y^2+z^2+3\\right)^2=16\\left(x^2+y^2\\right)',
    quantity: '∫∫K dA',
    measure: (s) => s.totalK,
    expected: 0,
    expectedText: '0',
    tolerance: 0.03 * FOUR_PI,
    chi: 0,
  },
  {
    id: 'catenoid',
    latex: '\\left(\\cosh v\\cos u,\\cosh v\\sin u,v\\right)',
    v: ['-1.5', '1.5'],
    quantity: 'max|H|',
    measure: (s) => s.maxH,
    expected: 0,
    expectedText: '0',
    tolerance: 1e-8,
  },
  {
    id: 'helicoid',
    latex: '\\left(\\sinh v\\sin u,-\\sinh v\\cos u,u\\right)',
    u: ['-\\pi', '\\pi'],
    v: ['-1.5', '1.5'],
    quantity: 'max|H|',
    measure: (s) => s.maxH,
    expected: 0,
    expectedText: '0',
    tolerance: 1e-8,
  },
  {
    id: 'pseudosphere',
    latex: '\\left(\\frac{\\cos u}{\\cosh v},\\frac{\\sin u}{\\cosh v},v-\\tanh v\\right)',
    v: ['0.2', '3'],
    quantity: '∫∫K dA / A',
    measure: (s) => s.totalK / s.area,
    expected: -1,
    expectedText: '−1',
    tolerance: 1e-6,
  },
];

export interface SelfCheckResult {
  value: number;
  chi: number | null;
  pass: boolean;
  ms: number;
}

/** Durumun satırı (K boyamasıyla): denetimden sahneye eklemek için de kullanılır. */
export function selfCheckRow(c: SelfCheckCase, mode: CurvatureMode = 'K'): PlotObject {
  const obj = newObject(c.latex);
  return {
    ...obj,
    ...(c.u ? { uRange: c.u } : {}),
    ...(c.v ? { vRange: c.v } : {}),
    shading: { ...DEFAULT_SHADING, colorMode: mode, grid: true },
  };
}

export function runSelfCheck(c: SelfCheckCase): SelfCheckResult {
  const start = performance.now();
  const obj = selfCheckRow(c);
  const job = jobFor(obj, DEFAULT_BOUNDS, resolveObjects([obj]), 'full');
  const stats = job ? runJob(job).curvatureStats : undefined;
  const ms = performance.now() - start;
  if (!stats) return { value: NaN, chi: null, pass: false, ms };
  const value = c.measure(stats);
  const chiOk = c.chi === undefined || stats.chi === c.chi;
  return {
    value,
    chi: stats.chi,
    pass: Number.isFinite(value) && Math.abs(value - c.expected) <= c.tolerance && chiOk,
    ms,
  };
}
