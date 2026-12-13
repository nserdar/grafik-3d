import type { MathNode, SymbolNode } from 'mathjs';
import type { Vec3 } from './classify.ts';
import { math } from './math.ts';

/**
 * Manyetik dipol (μ₀/4π = 1 birimlerinde, Biot–Savart ile aynı):
 * B(r) = (3 (m·ρ) ρ − m |ρ|²) / |ρ|⁵, ρ = r − p. İfadeler sembolik kurulur; oklar, akım
 * çizgileri, akı ve curl/div işleçleri diğer alanlarla aynı yoldan geçer.
 */
export interface Dipole {
  p: Vec3<MathNode>;
  m: Vec3<MathNode>;
}

const RHO = '((x - AA)^2 + (y - BB)^2 + (z - CC)^2)';
const DOT = '(MX * (x - AA) + MY * (y - BB) + MZ * (z - CC))';
const FIELD = ['x', 'y', 'z'].map((v, i) => {
  const d = ['AA', 'BB', 'CC'][i];
  const m = ['MX', 'MY', 'MZ'][i];
  return math.parse(`(3 * ${DOT} * (${v} - ${d}) - ${m} * ${RHO}) / ${RHO}^(5/2)`);
});

function substitute(template: MathNode, d: Dipole): MathNode {
  const map: Record<string, MathNode> = {
    AA: d.p[0],
    BB: d.p[1],
    CC: d.p[2],
    MX: d.m[0],
    MY: d.m[1],
    MZ: d.m[2],
  };
  return template.transform((n) => {
    if (n.type !== 'SymbolNode') return n;
    const r = map[(n as SymbolNode).name];
    return r ? new math.ParenthesisNode(r.cloneDeep()) : n;
  });
}

const sum = (nodes: MathNode[]) =>
  nodes.reduce((a, b) => new math.OperatorNode('+', 'add', [a, b]));

export function dipoleField(dipoles: readonly Dipole[]): Vec3<MathNode> {
  return [0, 1, 2].map((i) => sum(dipoles.map((d) => substitute(FIELD[i]!, d)))) as Vec3<MathNode>;
}
