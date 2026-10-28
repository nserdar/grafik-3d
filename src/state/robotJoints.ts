import type { SymbolNode } from 'mathjs';
import type { DhCell, JointType } from '../core/dh.ts';
import { evaluateConstant, parseDhCell, sliderOf, type ObjectsResolution } from './analyze.ts';
import type { PlotObject } from './objects.ts';

/**
 * İleri kinematik: robot satırının eklemleri. Eklem değişkeni (döner: θ, prizmatik: d) tek bir
 * parametre adıysa (q_1 gibi) o parametrenin kaydırıcısı eklem kaydırıcısıdır; limitler
 * parametrenin kaydırıcı aralığıdır (aşılırsa uyarı).
 */
export interface JointView {
  row: number;
  joint: Exclude<JointType, 'F'>;
  cell: Extract<DhCell, 'theta' | 'd'>;
  /** Değişken hücre tek bir ad ise o ad; değilse null (ifade ya da sabit). */
  name: string | null;
  /** Kaydırıcısı olan parametre satırı. */
  paramId: string | null;
  nameLatex: string | null;
  value: number | null;
  limits: [number, number] | null;
  outOfLimits: boolean;
}

/** Hücre tek bir ad mı? */
export function cellSymbol(latex: string): string | null {
  try {
    const node = parseDhCell(latex);
    return node.type === 'SymbolNode' ? (node as SymbolNode).name : null;
  } catch {
    return null;
  }
}

export function robotJoints(
  robot: PlotObject,
  objects: readonly PlotObject[],
  resolution: ObjectsResolution,
): JointView[] {
  const { values } = resolution;
  const out: JointView[] = [];
  robot.dh.rows.forEach((r, row) => {
    if (r.joint === 'F') return;
    const cell = r.joint === 'R' ? 'theta' : 'd';
    const name = cellSymbol(r[cell]);
    const param = name
      ? objects.find((o) => {
          const e = resolution.entries[o.id];
          return e?.kind === 'parameter' && e.name === name;
        })
      : undefined;
    const slider = param ? sliderOf(param, resolution.entries[param.id]!, values) : null;
    const min = param ? evaluateConstant(param.slider[0], values) : NaN;
    const max = param ? evaluateConstant(param.slider[1], values) : NaN;
    const limits: [number, number] | null =
      Number.isFinite(min) && Number.isFinite(max) && min < max ? [min, max] : null;
    const value = name && name in values ? values[name]! : null;
    out.push({
      row,
      joint: r.joint,
      cell,
      name,
      paramId: slider ? param!.id : null,
      nameLatex: slider?.nameLatex ?? null,
      value,
      limits,
      outOfLimits: value !== null && limits !== null && (value < limits[0] || value > limits[1]),
    });
  });
  return out;
}

/** Varsayılan eklem limitleri: döner ±π, prizmatik [0, 1]. */
export const JOINT_LIMITS: Record<'R' | 'P', [string, string]> = {
  R: ['-\\pi', '\\pi'],
  P: ['0', '1'],
};

/** Tanımsız eklem adları için eklenecek kaydırıcı satırları (aynı ad bir kez). */
export function missingJointSliders(
  robot: PlotObject,
  resolution: ObjectsResolution,
): { latex: string; slider: [string, string] }[] {
  const seen = new Set<string>();
  const out: { latex: string; slider: [string, string] }[] = [];
  for (const r of robot.dh.rows) {
    if (r.joint === 'F') continue;
    const cell = r.joint === 'R' ? r.theta : r.d;
    const name = cellSymbol(cell);
    if (!name || name in resolution.values || resolution.defined.has(name) || seen.has(name))
      continue;
    seen.add(name);
    out.push({ latex: `${cell.trim()}=0`, slider: [...JOINT_LIMITS[r.joint]] });
  }
  return out;
}
