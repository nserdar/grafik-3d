import type { MathNode, SymbolNode } from 'mathjs';
import type { Vec3 } from './classify.ts';
import { math } from './math.ts';

/**
 * Nokta yükleri (k = 1 birimlerinde): E(r) = Σ qᵢ (r − pᵢ) / |r − pᵢ|³ ve
 * V(r) = Σ qᵢ / |r − pᵢ|. İfadeler sembolik kurulur; kod üretimi ve otomatik türev
 * diğer alanlarla aynı yoldan geçer.
 */
export interface Source {
  p: Vec3<MathNode>;
  q: MathNode;
}

const FIELD = ['x', 'y', 'z'].map((v, i) =>
  math.parse(
    `QQ * (${v} - ${['AA', 'BB', 'CC'][i]}) / ((x - AA)^2 + (y - BB)^2 + (z - CC)^2)^(3/2)`,
  ),
);
const POTENTIAL = math.parse('QQ / sqrt((x - AA)^2 + (y - BB)^2 + (z - CC)^2)');

function substitute(template: MathNode, s: Source): MathNode {
  const map: Record<string, MathNode> = { QQ: s.q, AA: s.p[0], BB: s.p[1], CC: s.p[2] };
  return template.transform((n) => {
    if (n.type !== 'SymbolNode') return n;
    const r = map[(n as SymbolNode).name];
    return r ? new math.ParenthesisNode(r.cloneDeep()) : n;
  });
}

const sum = (nodes: MathNode[]) =>
  nodes.reduce((a, b) => new math.OperatorNode('+', 'add', [a, b]));

export function coulombField(sources: readonly Source[]): Vec3<MathNode> {
  return [0, 1, 2].map((i) => sum(sources.map((s) => substitute(FIELD[i]!, s)))) as Vec3<MathNode>;
}

export function coulombPotential(sources: readonly Source[]): MathNode {
  return sum(sources.map((s) => substitute(POTENTIAL, s)));
}
