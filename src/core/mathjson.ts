/**
 * math.js ağacı → MathJSON (CortexJS Compute Engine girdisi). Uygulama CE'nin API'sine değil
 * bu küçük çeviriye bağlıdır: CE sürümü değişince yalnızca burası ve CAS worker'ı etkilenir.
 * Adlar normalize.ts'teki math.js adlarıdır (compile.ts ile aynı küme); parçalı fonksiyon ve
 * mantık işleçleri çevrilmez (ParseIssue).
 */
import type { ConstantNode, FunctionNode, MathNode, OperatorNode, SymbolNode } from 'mathjs';
import { ParseIssue } from './issues.ts';

export type MathJson = number | string | MathJson[];

const FUNCTIONS: Record<string, (a: MathJson[]) => MathJson> = {
  sin: (a) => ['Sin', a[0]!],
  cos: (a) => ['Cos', a[0]!],
  tan: (a) => ['Tan', a[0]!],
  sec: (a) => ['Sec', a[0]!],
  csc: (a) => ['Csc', a[0]!],
  cot: (a) => ['Cot', a[0]!],
  asin: (a) => ['Arcsin', a[0]!],
  acos: (a) => ['Arccos', a[0]!],
  atan: (a) => ['Arctan', a[0]!],
  atan2: (a) => ['Arctan2', a[0]!, a[1]!],
  sinh: (a) => ['Sinh', a[0]!],
  cosh: (a) => ['Cosh', a[0]!],
  tanh: (a) => ['Tanh', a[0]!],
  sech: (a) => ['Sech', a[0]!],
  csch: (a) => ['Csch', a[0]!],
  coth: (a) => ['Coth', a[0]!],
  asinh: (a) => ['Arsinh', a[0]!],
  acosh: (a) => ['Arcosh', a[0]!],
  atanh: (a) => ['Artanh', a[0]!],
  exp: (a) => ['Exp', a[0]!],
  log: (a) => (a.length === 1 ? ['Ln', a[0]!] : ['Log', a[0]!, a[1]!]),
  log10: (a) => ['Log', a[0]!, 10],
  log2: (a) => ['Log', a[0]!, 2],
  sqrt: (a) => ['Sqrt', a[0]!],
  cbrt: (a) => ['Root', a[0]!, 3],
  nthRoot: (a) => ['Root', a[0]!, a[1]!],
  abs: (a) => ['Abs', a[0]!],
  sign: (a) => ['Sign', a[0]!],
  floor: (a) => ['Floor', a[0]!],
  ceil: (a) => ['Ceil', a[0]!],
  round: (a) => ['Round', a[0]!],
  min: (a) => ['Min', ...a],
  max: (a) => ['Max', ...a],
  mod: (a) => ['Mod', a[0]!, a[1]!],
};

const OPERATORS: Record<string, (a: MathJson[]) => MathJson> = {
  add: (a) => ['Add', ...a],
  subtract: (a) => ['Subtract', a[0]!, a[1]!],
  multiply: (a) => ['Multiply', ...a],
  divide: (a) => ['Divide', a[0]!, a[1]!],
  unaryMinus: (a) => ['Negate', a[0]!],
  unaryPlus: (a) => a[0]!,
  pow: (a) => ['Power', a[0]!, a[1]!],
  mod: (a) => ['Mod', a[0]!, a[1]!],
};

const CONSTANTS: Record<string, string> = { pi: 'Pi', e: 'ExponentialE' };

export function toMathJson(node: MathNode): MathJson {
  switch (node.type) {
    case 'ConstantNode': {
      const v = (node as ConstantNode).value;
      if (typeof v !== 'number' || !Number.isFinite(v))
        throw new ParseIssue('unsupported', 'constant');
      return v;
    }
    case 'SymbolNode': {
      const name = (node as SymbolNode).name;
      return CONSTANTS[name] ?? name;
    }
    case 'ParenthesisNode':
      return toMathJson((node as unknown as { content: MathNode }).content);
    case 'OperatorNode': {
      const op = node as OperatorNode;
      const gen = OPERATORS[op.fn];
      if (!gen) throw new ParseIssue('unsupported', op.fn);
      return gen(op.args.map(toMathJson));
    }
    case 'FunctionNode': {
      const fn = node as FunctionNode;
      const gen = FUNCTIONS[fn.fn.name];
      if (!gen) throw new ParseIssue('unsupported', fn.fn.name);
      return gen(fn.args.map(toMathJson));
    }
    default:
      throw new ParseIssue('unsupported', node.type);
  }
}
