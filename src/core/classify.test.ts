import { describe, expect, it } from 'vitest';
import { classify, type Entry } from './classify.ts';
import { compile } from './compile.ts';

/** Testte kolay karşılaştırmak için girdinin özeti. */
function summary(e: Entry) {
  switch (e.kind) {
    case 'empty':
      return { kind: e.kind };
    case 'error':
      return { kind: e.kind, ...e.issue };
    case 'explicit':
      return { kind: e.kind, axis: e.axis, deps: e.deps };
    case 'implicit':
      return { kind: e.kind, deps: e.deps };
    case 'parameter':
      return { kind: e.kind, name: e.name, deps: e.deps };
    case 'integral':
      return { kind: e.kind, name: e.name, deps: [e.field, e.target] };
    default:
      return { kind: e.kind, ...(e.name ? { name: e.name } : {}), deps: e.deps };
  }
}

describe('PLAN.md sözdizimi tablosu', () => {
  it.each<[string, ReturnType<typeof summary>]>([
    ['z = sin(x)*cos(y)', { kind: 'explicit', axis: 'z', deps: [] }],
    ['y = x^2 + z', { kind: 'explicit', axis: 'y', deps: [] }],
    ['x = 2', { kind: 'explicit', axis: 'x', deps: [] }],
    ['x^2 + y^2 + z^2 = c', { kind: 'implicit', deps: ['c'] }],
    ['z = z^2 + x', { kind: 'implicit', deps: [] }],
    ['xy = z', { kind: 'implicit', deps: [] }],
    ['(cos(u)sin(v), sin(u)sin(v), cos(v))', { kind: 'surface', deps: [] }],
    ['(cos(t), sin(t), t/5)', { kind: 'curve', deps: [] }],
    ['r = (a cos(t), a sin(t), b t)', { kind: 'curve', name: 'r', deps: ['a', 'b'] }],
    ['F = (-y, x, z)', { kind: 'field', name: 'F', deps: [] }],
    ['(-y, x, 0)', { kind: 'field', deps: [] }],
    ['c = 1', { kind: 'parameter', name: 'c', deps: [] }],
    ['k = 2a', { kind: 'parameter', name: 'k', deps: ['a'] }],
    ['theta = pi/4', { kind: 'parameter', name: 'theta', deps: [] }],
    ['a_1 = 3', { kind: 'parameter', name: 'a_1', deps: [] }],
    ['p = (1, 2, 3)', { kind: 'point', name: 'p', deps: [] }],
    ['(1, 2, a)', { kind: 'point', deps: ['a'] }],
    ['w = <1, 0, 2>', { kind: 'vector', name: 'w', deps: [] }],
    ['segment(p, q)', { kind: 'segment', deps: ['p', 'q'] }],
    ['s = segment((0, 0, 0), (1, a, 2))', { kind: 'segment', name: 's', deps: ['a'] }],
    ['vector(p, (1, 2, 3))', { kind: 'vector', deps: ['p'] }],
    ['w = vector(A, B)', { kind: 'vector', name: 'w', deps: ['A', 'B'] }],
    ['x^2 + y^2', { kind: 'explicit', axis: 'z', deps: [] }],
    ['   ', { kind: 'empty' }],
  ])('%s', (text, expected) => {
    expect(summary(classify(text))).toEqual(expected);
  });
});

describe('hatalı girişler', () => {
  it.each<[string, string, string?]>([
    ['x = y = z', 'multiple-equals'],
    ['(1, 2)', 'tuple-size', '2'],
    ['(t, u, 1)', 'mixed-variables', 't,u'],
    ['(x, t, 0)', 'mixed-variables', 't,x'],
    ['<x, 0, 0>', 'unexpected-variable', 'x'],
    ['z = x + t', 'unexpected-variable', 't'],
    ['x^2 + t = 1', 'unexpected-variable', 't'],
    ['t = 3', 'reserved-name', 't'],
    ['e = 3', 'reserved-name', 'e'],
    ['f = x^2 + y', 'named-expression', 'f'],
    ['x + y + z', 'needs-equation'],
    ['1 + 2', 'not-an-object'],
    ['ab = 3', 'not-an-object'],
    ['z = (1, 2, 3)', 'invalid-equation'],
    ['segment(p)', 'arity', 'segment'],
    ['segment(p, q, r)', 'arity', 'segment'],
    ['segment(p, x+1)', 'invalid-point', 'x+1'],
    ['segment(p, (1, 2))', 'tuple-size', '2'],
    ['segment((t, 0, 0), q)', 'unexpected-variable', 't'],
    ['segment(p, x)', 'invalid-point', 'x'],
    ['z = ', 'syntax'],
    ['z = sin(', 'syntax'],
  ])('%s → %s', (text, code, detail) => {
    const e = classify(text);
    expect(e.kind).toBe('error');
    if (e.kind !== 'error') return;
    expect(e.issue.code).toBe(code);
    if (detail !== undefined) expect(e.issue.detail).toBe(detail);
  });
});

describe('derlenen ifadeler doğru anlamı taşır', () => {
  it('örtük: sol - sağ', () => {
    const e = classify('x^2 + y^2 + z^2 = c');
    if (e.kind !== 'implicit') throw new Error(e.kind);
    const f = compile(e.expr, ['x', 'y', 'z']);
    expect(f(1, 2, 3, { c: 14 })).toBe(0);
    expect(f(0, 0, 0, { c: 1 })).toBe(-1);
  });

  it('örtük: sağ taraf parantezle çıkarılır', () => {
    const e = classify('z = 1 - x - y + z^2');
    if (e.kind !== 'implicit') throw new Error(e.kind);
    // z - (1 - x - y + z^2) noktası (1, 1, 2): 2 - (1 - 1 - 1 + 4) = -1
    expect(compile(e.expr, ['x', 'y', 'z'])(1, 1, 2, {})).toBe(-1);
  });

  it('parametrik eğri bileşenleri', () => {
    const e = classify('(cos(t), sin(t), t/5)');
    if (e.kind !== 'curve') throw new Error(e.kind);
    const [fx, fy, fz] = e.comps.map((c) => compile(c, ['t']));
    expect([fx!(0, {}), fy!(0, {}), fz!(5, {})]).toEqual([1, 0, 1]);
  });
});

describe('vektör ve doğru parçası uçları', () => {
  it('<a,b,c> orijinden başlar; vector(A, B) A’dan B’ye', () => {
    const v = classify('<1, 2, 3>');
    if (v.kind !== 'vector') throw new Error(v.kind);
    expect('tuple' in v.from && v.from.tuple.map((c) => c.toString())).toEqual(['0', '0', '0']);
    expect('tuple' in v.to && v.to.tuple.map((c) => c.toString())).toEqual(['1', '2', '3']);

    const w = classify('vector(p, (1, 2, 3))');
    if (w.kind !== 'vector') throw new Error(w.kind);
    expect(w.from).toEqual({ name: 'p' });
  });
});
