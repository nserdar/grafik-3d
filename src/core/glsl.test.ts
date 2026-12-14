import { describe, expect, it } from 'vitest';
import { compile } from './compile.ts';
import { GLSL_PRELUDE, WGSL_PRELUDE, glslFloat, toGlsl } from './glsl.ts';
import { parseExpression } from './normalize.ts';
import { preprocess } from './text.ts';

/**
 * GLSL kayan nokta ifadeleri JS ile aynı sözdizimindedir (ternary, karşılaştırma, aritmetik);
 * yerleşikleri JS'te taklit edip gövdeyi çalıştırarak compile.ts ile karşılaştırırız.
 */
function runGlsl(body: string, x: number, y: number, z: number, p: number[]): number {
  const prelude = GLSL_PRELUDE.replace(
    /float (\w+)\(([^)]*)\)/g,
    (_m, name: string, args: string) => `function ${name}(${args.replace(/float /g, '')})`,
  )
    .replace(/float /g, 'let ')
    .replace(/uintBitsToFloat\(0x7fc00000u\)/, 'NaN');
  const env = `
    const sin=Math.sin,cos=Math.cos,tan=Math.tan,asin=Math.asin,acos=Math.acos,
      sinh=Math.sinh,cosh=Math.cosh,tanh=Math.tanh,asinh=Math.asinh,acosh=Math.acosh,atanh=Math.atanh,
      exp=Math.exp,log=Math.log,log2=Math.log2,sqrt=Math.sqrt,abs=Math.abs,sign=Math.sign,
      floor=Math.floor,ceil=Math.ceil,min=Math.min,max=Math.max,pow=Math.pow;
    const atan=(a,b)=>b===undefined?Math.atan(a):Math.atan2(a,b);
    const mod=(a,b)=>a-b*Math.floor(a/b);
  `;
  return new Function('x', 'y', 'z', 'u_p', `${env}${prelude}; return ${body};`)(x, y, z, p);
}

/** WGSL gövdesini JS'te çalıştırır: select, atan2 ve bit kalıplı sabitler taklit edilir. */
function runWgsl(body: string, x: number, y: number, z: number, p: number[]): number {
  const prelude = WGSL_PRELUDE.replace(/^fn g_finite.*$/m, '')
    .replace(/^\/\*\*.*\*\/$/gm, '')
    .replace(
      /fn (\w+)\(([^)]*)\) -> f32/g,
      (_m, name: string, args: string) => `function ${name}(${args.replace(/: f32/g, '')})`,
    )
    .replace(/^var<private>.*$/gm, '')
    .replace(/bitcast<f32>\(g_nanBits\)/g, 'NaN')
    .replace(/bitcast<f32>\(g_infBits\)/g, 'Infinity');
  const env = `
    const sin=Math.sin,cos=Math.cos,tan=Math.tan,asin=Math.asin,acos=Math.acos,atan=Math.atan,
      sinh=Math.sinh,cosh=Math.cosh,tanh=Math.tanh,asinh=Math.asinh,acosh=Math.acosh,atanh=Math.atanh,
      exp=Math.exp,log=Math.log,log2=Math.log2,sqrt=Math.sqrt,abs=Math.abs,sign=Math.sign,
      floor=Math.floor,ceil=Math.ceil,min=Math.min,max=Math.max,pow=Math.pow,atan2=Math.atan2;
    const select=(f,t,c)=>c?t:f;
  `;
  const packed: number[][] = [];
  p.forEach((v, i) => ((packed[i >> 2] ??= [])[i & 3] = v));
  return new Function('x', 'y', 'z', 'u_p', `${env}${prelude}; return ${body};`)(x, y, z, packed);
}

const node = (s: string) => parseExpression(preprocess(s));

describe('GLSL çevirici', () => {
  it('sabitler kayan nokta', () => {
    expect(glslFloat(3)).toBe('3.0');
    expect(glslFloat(-0.5)).toBe('(-0.5)');
    expect(glslFloat(1e-7)).toBe('1e-7');
  });

  it('anlam compile.ts ile aynı (rastgele noktalarda)', () => {
    const exprs = [
      'x^2 + y^3 - z^4',
      '(x - 1)^(-2) + y^(-1)',
      'x^(1/3) + (-8)^(2/3)',
      'sin(a*x) * exp(-y^2) + cos(z)/2',
      'atan2(y, x) + sqrt(x^2 + y^2 + z^2)',
      'log(abs(x) + 1) + log10(2 + y) + tanh(z)',
      'x^y',
      'mod(x, 2) + floor(y) + ceil(z) + sign(x) + max(x, y) + min(y, z)',
      'piecewise(x > 0, x, y < 0, -y, z)',
      'a*x + b*y*z + pi + e',
      'cbrt(x) + nthRoot(y, 3) + sec(x) + cosh(y)',
    ];
    const params = { a: 1.3, b: -0.7 };
    for (const s of exprs) {
      const n = node(s);
      const { bodies, params: names } = toGlsl([n], ['x', 'y', 'z']);
      const ref = compile(n, ['x', 'y', 'z']);
      const wgsl = toGlsl([n], ['x', 'y', 'z'], 'wgsl');
      expect(wgsl.params).toEqual(names);
      const pv = names.map((k) => params[k as 'a']);
      for (let i = 0; i < 25; i++) {
        const x = Math.sin(i * 1.7) * 2.3;
        const y = Math.cos(i * 2.9) * 1.9;
        const z = Math.sin(i * 0.37 + 1) * 2.1;
        const want = ref(x, y, z, params);
        const got = runGlsl(bodies[0]!, x, y, z, pv);
        const gotW = runWgsl(wgsl.bodies[0]!, x, y, z, pv);
        if (Number.isNaN(want)) {
          expect(got, s).toBeNaN();
          expect(gotW, s).toBeNaN();
        } else {
          expect(got, `${s} @ ${x},${y},${z}`).toBeCloseTo(want, 9);
          expect(gotW, `wgsl ${s} @ ${x},${y},${z}`).toBeCloseTo(want, 9);
        }
      }
    }
  });

  it('bileşenler aynı parametre listesini paylaşır; bilinmeyen fonksiyon reddedilir', () => {
    const g = toGlsl([node('a*x'), node('b*y'), node('a*z')], ['x', 'y', 'z']);
    expect(g.params).toEqual(['a', 'b']);
    expect(g.bodies[2]).toContain('u_p[0]');
    expect(() => toGlsl([node('gamma(x)')], ['x', 'y', 'z'])).toThrow();
    // WGSL: parametreler vec4 dizisinden; ternary yok
    const w = toGlsl(
      [node('a*x+b+c+d+f*y'), node('piecewise(x > 0, x, -x)')],
      ['x', 'y', 'z'],
      'wgsl',
    );
    expect(w.bodies[0]).toContain('u_p[1][0]');
    expect(w.bodies[1]).toMatch(/^select\(/);
    expect(w.bodies.join('')).not.toContain('?');
  });
});
