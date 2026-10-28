import { describe, expect, it } from 'vitest';
import { classify } from './classify.ts';
import {
  frameCheck,
  inverse,
  isRigid,
  matrixLiterals,
  multiply,
  quaternionOf,
  rotation,
  rotationAngle,
  slerpFrame,
  translation,
  type Mat4,
} from './frames.ts';

const close = (a: Mat4, b: Mat4, digits = 10) =>
  a.forEach((x, i) => expect(x).toBeCloseTo(b[i]!, digits));

describe('çerçeve cebiri', () => {
  it('rotz(π/2): x → y; bileşke ve ters', () => {
    const r = rotation('z', Math.PI / 2);
    expect(r[4]).toBeCloseTo(1, 12); // R·(1,0,0) = (0,1,0): ilk sütun
    const t = multiply(translation(1, 2, 3), r);
    close(multiply(t, inverse(t)!), [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
    expect(isRigid(t)).toBe(true);
  });

  it('kuaterniyon gidiş-dönüş ve açı', () => {
    const r = multiply(rotation('x', 0.7), rotation('y', -1.2));
    const q = quaternionOf(r);
    expect(Math.hypot(...q)).toBeCloseTo(1, 12);
    expect(2 * Math.acos(Math.abs(q[0]))).toBeCloseTo(rotationAngle(r), 10);
    close(slerpFrame(r, r, 0.3), r);
    // 180°'lik dönmede de (iz = −1, Shepperd'in diğer dalı)
    const flip = rotation('y', Math.PI);
    close(slerpFrame(flip, flip, 0.5), flip, 8);
  });

  it('slerp: açı doğrusal büyür, R her s için dik; doğrusal karışım dikliği bozar', () => {
    const a = translation(-2, 0, 0);
    const b = multiply(translation(2, 1, 1), rotation('z', 2));
    for (const s of [0, 0.25, 0.5, 0.75, 1]) {
      const m = slerpFrame(a, b, s);
      expect(isRigid(m)).toBe(true);
      expect(rotationAngle(m)).toBeCloseTo(2 * s, 10);
      expect(m[3]).toBeCloseTo(-2 + 4 * s, 12);
    }
    const lerp = a.map((x, i) => 0.5 * x + 0.5 * b[i]!);
    const c = frameCheck(lerp);
    expect(c.orthoError).toBeGreaterThan(0.2);
    expect(c.det).toBeLessThan(0.5);
  });

  it('kısa yol: 350° yerine −10°', () => {
    const a = rotation('z', 0);
    const b = rotation('z', (350 * Math.PI) / 180);
    const mid = slerpFrame(a, b, 0.5);
    expect(rotationAngle(mid)).toBeCloseTo((5 * Math.PI) / 180, 10);
  });
});

describe('çerçeve satırları', () => {
  it('pmatrix demeti köşeli matrise çevrilir; yüzey üçlüsüne dokunulmaz', () => {
    expect(matrixLiterals('((1,0,0),(0,1,0),(0,0,1))')).toBe('[[1,0,0],[0,1,0],[0,0,1]]');
    expect(matrixLiterals('T_2((1,0,0),(0,1,0),(0,0,1))')).toBe('T_2*[[1,0,0],[0,1,0],[0,0,1]]');
    const surface = '((3+cos v)cos u,(3+cos v)sin u,sin v)';
    expect(matrixLiterals(surface)).toBe(surface);
  });

  it.each([
    ['T=rotz(a)trans(1,0,0)', 'T'],
    ['T_2=T_1rotz(pi/2)', 'T_2'],
    ['S=slerp(A,B,s)', 'S'],
    ['R=((cos a,-sin a,0),(sin a,cos a,0),(0,0,1))', 'R'],
    ['L=(1-s)A+s B+0trans(0,0,0)', 'L'],
  ])('%s → çerçeve', (text, name) => {
    const e = classify(text);
    expect(e.kind).toBe('frame');
    expect(e.kind === 'frame' && e.name).toBe(name);
  });

  it('adsız çerçeve ve hatalar', () => {
    expect(classify('rotx(1)').kind).toBe('frame');
    expect(classify('x=rotz(1)')).toMatchObject({
      kind: 'error',
      issue: { code: 'invalid-equation' },
    });
    expect(classify('T=rotz(t)')).toMatchObject({
      kind: 'error',
      issue: { code: 'unexpected-variable' },
    });
    expect(classify('T=trans(1,2)')).toMatchObject({ kind: 'error', issue: { code: 'arity' } });
  });
});

describe('quat ve rotaxis', () => {
  it('quat(1,1,0,0) = rotx(π/2); rotaxis(0,0,2,θ) = rotz(θ)', async () => {
    const { resolveParams } = await import('./params.ts');
    const r = resolveParams([
      { id: 'a', entry: classify('Q=quat(1,1,0,0)') },
      { id: 'b', entry: classify('K=rotaxis(0,0,2,0.7)') },
      { id: 'c', entry: classify('Z=quat(0,0,0,0)') },
    ]);
    close(r.frames.Q!, rotation('x', Math.PI / 2), 12);
    close(r.frames.K!, rotation('z', 0.7), 12);
    expect(r.issues.c?.code).toBe('invalid-value');
  });
});
