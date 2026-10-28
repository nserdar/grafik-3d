import { describe, expect, it } from 'vitest';
import { DEFAULT_BOUNDS } from '../core/bounds.ts';
import { isRigid, multiply, rotation, translation } from '../core/frames.ts';
import { runJob } from '../geometry/jobs.ts';
import { jobFor, resolveObjects } from './analyze.ts';
import { newObject } from './objects.ts';

const rows = (...latex: string[]) => latex.map((l) => newObject(l));

describe('çerçeveler (liste düzeyinde)', () => {
  it('MathLive LaTeX: pmatrix, \\operatorname{rotz}, bileşke ve ters', () => {
    const objects = rows(
      'a=0.5',
      'A=\\begin{pmatrix}1&0&0&1\\\\0&1&0&2\\\\0&0&1&3\\\\0&0&0&1\\end{pmatrix}',
      'B=A\\operatorname{rotz}\\left(a\\right)\\operatorname{trans}\\left(1,0,0\\right)',
      'C=A^{-1}B',
      'D=C\\cdot C',
    );
    const r = resolveObjects(objects);
    expect(r.issues).toEqual({});
    const A = translation(1, 2, 3);
    const B = multiply(multiply(A, rotation('z', 0.5)), translation(1, 0, 0));
    r.frames.B!.forEach((x, i) => expect(x).toBeCloseTo(B[i]!, 12));
    // C = A⁻¹B = rotz(a)·trans(1, 0, 0): "C = A^{-1} B" parametre gibi okunup çerçeveye yükseltilir
    expect(r.entries[objects[3]!.id]!.kind).toBe('frame');
    expect(r.frames.C![3]).toBeCloseTo(Math.cos(0.5), 12);
    expect(r.entries[objects[4]!.id]!.kind).toBe('frame');
    expect(isRigid(r.frames.D!)).toBe(true);
  });

  it('slerp satırı ve kaydırıcı; doğrusal karışım katı değil', () => {
    const objects = rows(
      's=0.5',
      'P=\\operatorname{trans}\\left(-2,0,0\\right)',
      'Q=\\operatorname{trans}\\left(2,1,1\\right)\\operatorname{rotz}\\left(2\\right)',
      'S=\\operatorname{slerp}\\left(P,Q,s\\right)',
      'L=\\left(1-s\\right)P+sQ',
    );
    const r = resolveObjects(objects);
    expect(r.issues).toEqual({});
    expect(isRigid(r.frames.S!)).toBe(true);
    expect(isRigid(r.frames.L!)).toBe(false);
  });

  it('tanımsız ad, döngü ve çift ad', () => {
    const cyc = rows(
      'E=F\\operatorname{rotx}\\left(1\\right)',
      'F=E\\operatorname{rotx}\\left(1\\right)',
    );
    const r1 = resolveObjects(cyc);
    expect(r1.issues[cyc[0]!.id]?.code).toBe('cycle');
    const und = rows('G=H\\operatorname{rotx}\\left(1\\right)');
    expect(resolveObjects(und).issues[und[0]!.id]).toEqual({
      code: 'undefined-symbol',
      detail: 'H',
    });
    const dup = rows('K=\\operatorname{rotx}\\left(1\\right)', 'K=2');
    expect(resolveObjects(dup).issues[dup[0]!.id]?.code).toBe('duplicate-name');
  });

  it('çizim: üç renkli ok + başlangıç noktası', () => {
    const objects = rows(
      '\\operatorname{trans}\\left(1,0,0\\right)\\operatorname{rotz}\\left(1\\right)',
    );
    const r = resolveObjects(objects);
    const job = jobFor(objects[0]!, DEFAULT_BOUNDS, r, 'full')!;
    expect(job.kind).toBe('frame');
    const mesh = runJob(job);
    expect(mesh.colors!.length).toBe(mesh.positions.length);
    // Başlangıç (1, 0, 0) çevresinde; x ekseninin ucu (1 + cos 1, sin 1, 0)
    let far = 0;
    for (let i = 0; i < mesh.positions.length; i += 3) {
      far = Math.max(
        far,
        Math.hypot(mesh.positions[i]! - 1, mesh.positions[i + 1]!, mesh.positions[i + 2]!),
      );
    }
    expect(far).toBeCloseTo(1, 1);
  });
});
