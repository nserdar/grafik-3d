/**
 * İfade değerlendirme mikro-benchmark'ı: `npm run bench`.
 *
 * Her durum 10⁶ değerlendirme yapar (1000 × 1000 ızgara). İleride eklenecek dual-number,
 * interval ve GLSL yolları bu tabana göre karşılaştırılacak. Sonuçlar TODO.md'de.
 */
import { bench, describe } from 'vitest';
import { bind, compile, toSource } from './compile.ts';
import { bindDual, toDualSource } from './dual.ts';
import { all, create } from 'mathjs';
import { parseExpression } from './normalize.ts';
import { preprocess } from './text.ts';

const N = 1000; // N × N = 10⁶
const xs = Float64Array.from({ length: N }, (_, i) => -5 + (10 * i) / (N - 1));

const EXPR = 'sin(x) cos(y) + exp(-(x^2 + y^2)/4)';
const EXPR_PARAMS = 'a sin(x) cos(y) + b exp(-(x^2 + y^2)/4)';
const params = { a: 1.5, b: 0.5 };

const native = (x: number, y: number) => Math.sin(x) * Math.cos(y) + Math.exp(-(x * x + y * y) / 4);
const ours = compile(parseExpression(preprocess(EXPR)), ['x', 'y']);
const oursParams = compile(parseExpression(preprocess(EXPR_PARAMS)), ['x', 'y']);
const dualOut = new Float64Array(10);
const dual1 = bindDual(
  toDualSource(parseExpression(preprocess(EXPR)), ['x', 'y'], ['x', 'y'], 1),
  {},
);
const dual2 = bindDual(
  toDualSource(parseExpression(preprocess(EXPR)), ['x', 'y'], ['x', 'y'], 2),
  {},
);
const oursBound = bind(toSource(parseExpression(preprocess(EXPR_PARAMS)), ['x', 'y']), params);
// Uygulamadaki math.js örneği yalnızca ayrıştırıcıyı içerir; karşılaştırma için tam sürüm.
const mathjs = create(all!).parse(EXPR_PARAMS.replace(/a /, 'a*').replace(/b /, 'b*')).compile();

/** Sonucu tüket ki motor hesaplamayı atlamasın. */
let sink = 0;
const EMPTY: Record<string, number> = {};
type Fn = (x: number, y: number, p: Record<string, number>) => number;

/**
 * Her durum için ayrı döngü. Tek bir paylaşılan döngü farklı fonksiyonlarla çağrılırsa
 * motor yalnızca ilk gördüğünü satır içine alır ve sonuç çalışma sırasına bağlı olur
 * (ölçüldü: sıra değişince sonuçlar da yer değiştirdi).
 */
function makeGrid(): (f: Fn, p?: Record<string, number>) => void {
  const loop = new Function(
    'f',
    'xs',
    'N',
    'p',
    'let s = 0; for (let i = 0; i < N; i++) { const x = xs[i]; for (let j = 0; j < N; j++) s += f(x, xs[j], p); } return s;',
  ) as (f: Fn, xs: Float64Array, n: number, p: Record<string, number>) => number;
  return (f, p = EMPTY) => {
    sink += loop(f, xs, N, p);
  };
}

const options = { iterations: 5, warmupIterations: 1, time: 0 };

describe('10⁶ değerlendirme: sin(x) cos(y) + exp(-(x² + y²)/4)', () => {
  const gridNative = makeGrid();
  const gridOurs = makeGrid();
  const gridParams = makeGrid();
  const gridMathjs = makeGrid();
  const gridBound = makeGrid();
  const gridDual1 = makeGrid();
  const gridDual2 = makeGrid();
  bench('elle yazılmış JS (üst sınır)', () => gridNative(native), options);
  bench('bizim codegen', () => gridOurs(ours), options);
  bench('bizim codegen + parametreler (a, b)', () => gridParams(oursParams, params), options);
  bench('bizim codegen + parametreler, bind', () => gridBound(oursBound as unknown as Fn), options);
  bench('AD: değer + gradyan', () => gridDual1((x, y) => dual1(x, y, dualOut)), options);
  bench('AD: değer + gradyan + Hessian', () => gridDual2((x, y) => dual2(x, y, dualOut)), options);
  bench(
    'math.js compile().evaluate()',
    () => {
      const scope = { x: 0, y: 0, ...params };
      gridMathjs((x, y) => {
        scope.x = x;
        scope.y = y;
        return mathjs.evaluate(scope) as number;
      });
    },
    { iterations: 2, warmupIterations: 1, time: 0 },
  );
});

// Değerlendirme sonucunun kullanıldığını derleyiciye göster.
export const _sink = () => sink;
