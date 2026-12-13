import { describe, expect, it } from 'vitest';
import { chain, type DhValues } from './dh.ts';
import { multiply, type Mat4 } from './frames.ts';
import { poeRowsToDh, poeToDh } from './poeToDh.ts';
import { productOfExponentials } from './screw.ts';
import {
  originFrame,
  parseUrdf,
  urdfTips,
  urdfToPoe,
  type UrdfJoint,
  type UrdfModel,
} from './urdf.ts';

const ARM = `<?xml version="1.0"?>
<!-- deneme kolu -->
<robot name="deneme">
  <link name="base"><visual><origin xyz="9 9 9"/><geometry><box size="1 1 1"/></geometry></visual></link>
  <link name="l1"/><link name="l2"/><link name="l3"/><link name="tool"/><link name="finger"/>
  <joint name="j1" type="revolute">
    <parent link="base"/><child link="l1"/>
    <origin xyz="0 0 0.4" rpy="0 0 0"/><axis xyz="0 0 1"/>
    <limit lower="-2" upper="2" effort="1" velocity="1"/>
  </joint>
  <joint name="j2" type="revolute">
    <parent link="l1"/><child link="l2"/>
    <origin xyz="0.1 0 0.2" rpy="1.5707963 0 0.3"/><axis xyz="0 0 1"/>
    <limit lower="-1" upper="1.5"/>
  </joint>
  <joint name="j3" type="prismatic">
    <parent link="l2"/><child link="l3"/>
    <origin xyz="0.5 0.1 0" rpy="0.2 -0.4 0.1"/><axis xyz="1 0 0"/>
    <limit lower="0" upper="0.3"/>
  </joint>
  <joint name="j4" type="continuous">
    <parent link="l3"/><child link="tool"/>
    <origin xyz="0 0 0.15" rpy="0 0.5 0"/><axis xyz="0 1 1"/>
  </joint>
  <joint name="grip" type="fixed">
    <parent link="l1"/><child link="finger"/><origin xyz="0 0.1 0"/>
  </joint>
</robot>`;

/** Doğrudan URDF ileri kinematiği: Π origin · hareket(axis, q). */
function urdfFk(model: UrdfModel, path: UrdfJoint[], q: number[]): Mat4 {
  void model;
  let T: Mat4 = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
  let k = 0;
  for (const j of path) {
    T = multiply(T, originFrame(j.xyz, j.rpy));
    if (j.type === 'fixed') continue;
    const n = Math.hypot(...j.axis);
    const [x, y, z] = j.axis.map((c) => c / n) as [number, number, number];
    const t = q[k++]!;
    if (j.type === 'prismatic')
      T = multiply(T, [1, 0, 0, x * t, 0, 1, 0, y * t, 0, 0, 1, z * t, 0, 0, 0, 1]);
    else {
      const c = Math.cos(t);
      const s = Math.sin(t);
      const C = 1 - c;
      T = multiply(T, [
        c + x * x * C,
        x * y * C - z * s,
        x * z * C + y * s,
        0,
        y * x * C + z * s,
        c + y * y * C,
        y * z * C - x * s,
        0,
        z * x * C - y * s,
        z * y * C + x * s,
        c + z * z * C,
        0,
        0,
        0,
        0,
        1,
      ]);
    }
  }
  return T;
}

describe('URDF', () => {
  const model = parseUrdf(ARM);
  if ('error' in model) throw new Error(model.error);

  it('ayrıştırma: bağlar, eklemler, limitler; görseldeki origin karışmaz', () => {
    expect(model.name).toBe('deneme');
    expect(model.links).toHaveLength(6);
    expect(model.joints.map((j) => j.type)).toEqual([
      'revolute',
      'revolute',
      'prismatic',
      'continuous',
      'fixed',
    ]);
    expect(model.joints[0]!.xyz).toEqual([0, 0, 0.4]);
    expect(model.joints[1]!.limit).toEqual([-1, 1.5]);
  });

  it('uç adayları: en uzun zincir önce', () => {
    expect(urdfTips(model)).toEqual([
      { link: 'tool', joints: 4 },
      { link: 'finger', joints: 1 },
    ]);
  });

  it('PoE = doğrudan URDF kinematiği ve DH zinciri her q’da aynı', () => {
    const c = urdfToPoe(model, 'tool');
    if ('error' in c) throw new Error(c.error);
    expect(c.joints.map((j) => j.joint)).toEqual(['R', 'R', 'P', 'R']);
    expect(c.joints[3]!.limit).toBeNull();
    const path = model.joints.filter((j) => j.name !== 'grip');
    const dh = poeToDh(c.screws, c.M);
    if ('error' in dh) throw new Error(dh.error);
    const { rows, home } = poeRowsToDh(dh.rows);
    for (const q of [
      [0, 0, 0, 0],
      [0.4, -0.7, 0.2, 1.1],
      [-1.5, 1.2, 0.05, -2.4],
    ]) {
      const ref = urdfFk(model, path, q);
      const poe = productOfExponentials(c.screws, q, c.M);
      let k = 0;
      const values: DhValues[] = rows.map((r) => {
        const num = (s: string) => (s.startsWith('q_') ? home[k]! + q[k++]! : Number(s));
        const theta = num(r.theta);
        const d = num(r.d);
        return { theta, d, a: Number(r.a), alpha: Number(r.alpha), convention: 'std' };
      });
      const viaDh = chain(values).at(-1)!;
      ref.forEach((x, i) => {
        expect(poe[i]!).toBeCloseTo(x, 9);
        expect(viaDh[i]!).toBeCloseTo(x, 5);
      });
    }
  });

  it('hatalar', () => {
    expect(parseUrdf('<robot name="x"><link name="a"/>')).toEqual({ error: 'xml' });
    expect(parseUrdf('<robot name="x"><link name="a"/></robot>')).toEqual({ error: 'noJoints' });
    const floating = parseUrdf(
      '<robot name="x"><joint name="f" type="floating"><parent link="a"/><child link="b"/></joint></robot>',
    );
    if ('error' in floating) throw new Error();
    expect(urdfToPoe(floating, 'b')).toEqual({ error: 'type', detail: 'f' });
    const cyc = parseUrdf(
      '<robot name="x"><joint name="1" type="fixed"><parent link="a"/><child link="b"/></joint><joint name="2" type="fixed"><parent link="b"/><child link="a"/></joint></robot>',
    );
    if ('error' in cyc) throw new Error();
    expect(urdfTips(cyc)).toBeNull();
  });
});
