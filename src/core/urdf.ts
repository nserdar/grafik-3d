/**
 * URDF içe aktarma (seri zincir): <joint> öğelerinin parent/child, origin (xyz, rpy), axis ve
 * limit alanları okunur; kökten seçilen uç bağına giden yol üzerindeki eklemler ev duruşunda
 * (q = 0) uzay vida eksenlerine çevrilir, uç bağının çerçevesi M olur. Döner/sürekli → R,
 * prizmatik → P, sabit eklem yalnızca çerçeveyi taşır. floating/planar desteklenmez.
 * Görsel/çarpışma ağları, kütle bilgisi ve mimic yok sayılır. DOM gerektirmeyen küçük bir etiket
 * tarayıcısı kullanılır (yorumlar ve <?xml?> atlanır).
 */
import { multiply, type Mat4 } from './frames.ts';
import type { Twist } from './screw.ts';

type V3 = [number, number, number];

export interface UrdfJoint {
  name: string;
  type: string;
  parent: string;
  child: string;
  xyz: V3;
  rpy: V3;
  axis: V3;
  limit: [number, number] | null;
}

export interface UrdfModel {
  name: string;
  links: string[];
  joints: UrdfJoint[];
}

export type UrdfError = 'xml' | 'noJoints' | 'tree' | 'type' | 'axis';

const attrs = (s: string): Record<string, string> => {
  const out: Record<string, string> = {};
  for (const m of s.matchAll(/([\w:.-]+)\s*=\s*("([^"]*)"|'([^']*)')/g))
    out[m[1]!] = m[3] ?? m[4] ?? '';
  return out;
};

const vec = (s: string | undefined, fallback: V3): V3 | null => {
  if (s === undefined) return fallback;
  const v = s.trim().split(/\s+/).map(Number);
  return v.length === 3 && v.every(Number.isFinite) ? (v as V3) : null;
};

export function parseUrdf(text: string): UrdfModel | { error: UrdfError; detail?: string } {
  const clean = text.replace(/<!--[\s\S]*?-->/g, '').replace(/<\?[\s\S]*?\?>/g, '');
  const stack: string[] = [];
  let name: string | null = null;
  const links: string[] = [];
  const joints: UrdfJoint[] = [];
  let joint: (Partial<UrdfJoint> & { bad?: boolean }) | null = null;
  for (const m of clean.matchAll(/<(\/?)([\w:.-]+)([^>]*?)(\/?)>/g)) {
    const [, close, tag, rest, selfClose] = m;
    if (close) {
      if (stack.pop() !== tag) return { error: 'xml' };
      if (tag === 'joint' && joint) {
        if (joint.bad || !joint.parent || !joint.child || !joint.name || !joint.type)
          return { error: 'xml', detail: joint.name };
        joints.push(joint as UrdfJoint);
        joint = null;
      }
      continue;
    }
    const a = attrs(rest!);
    const parent = stack.at(-1);
    if (tag === 'robot' && stack.length === 0) name = a.name ?? '';
    else if (tag === 'link' && parent === 'robot' && a.name) links.push(a.name);
    else if (tag === 'joint' && parent === 'robot') {
      joint = {
        name: a.name,
        type: a.type,
        xyz: [0, 0, 0],
        rpy: [0, 0, 0],
        axis: [1, 0, 0],
        limit: null,
      };
    } else if (joint && parent === 'joint') {
      if (tag === 'parent') joint.parent = a.link;
      else if (tag === 'child') joint.child = a.link;
      else if (tag === 'origin') {
        const xyz = vec(a.xyz, [0, 0, 0]);
        const rpy = vec(a.rpy, [0, 0, 0]);
        if (!xyz || !rpy) joint.bad = true;
        else Object.assign(joint, { xyz, rpy });
      } else if (tag === 'axis') {
        const axis = vec(a.xyz, [1, 0, 0]);
        if (!axis) joint.bad = true;
        else joint.axis = axis;
      } else if (tag === 'limit') {
        const lo = Number(a.lower ?? 0);
        const hi = Number(a.upper ?? 0);
        if (Number.isFinite(lo) && Number.isFinite(hi) && lo < hi) joint.limit = [lo, hi];
      }
    }
    if (!selfClose) stack.push(tag!);
  }
  if (name === null || stack.length) return { error: 'xml' };
  if (joints.length === 0) return { error: 'noJoints' };
  return { name, links, joints };
}

/** Kök bağ ve her bağa giden eklem yolu (ağaç değilse null). */
function paths(model: UrdfModel): Map<string, UrdfJoint[]> | null {
  const byChild = new Map<string, UrdfJoint>();
  for (const j of model.joints) {
    if (byChild.has(j.child)) return null;
    byChild.set(j.child, j);
  }
  const all = new Set([...model.links, ...model.joints.flatMap((j) => [j.parent, j.child])]);
  const roots = [...all].filter((l) => !byChild.has(l));
  if (roots.length !== 1) return null;
  const out = new Map<string, UrdfJoint[]>();
  for (const link of all) {
    const path: UrdfJoint[] = [];
    let cur = link;
    while (byChild.has(cur)) {
      const j = byChild.get(cur)!;
      path.unshift(j);
      cur = j.parent;
      if (path.length > all.size) return null;
    }
    out.set(link, path);
  }
  return out;
}

const movable = (j: UrdfJoint) => ['revolute', 'continuous', 'prismatic'].includes(j.type);

/** Uç olabilecek yaprak bağlar, hareketli eklem sayısı çoktan aza (eşitse ada göre). */
export function urdfTips(model: UrdfModel): { link: string; joints: number }[] | null {
  const p = paths(model);
  if (!p) return null;
  const parents = new Set(model.joints.map((j) => j.parent));
  return [...p.entries()]
    .filter(([link]) => !parents.has(link))
    .map(([link, path]) => ({ link, joints: path.filter(movable).length }))
    .filter((t) => t.joints > 0)
    .sort((a, b) => b.joints - a.joints || a.link.localeCompare(b.link));
}

/** URDF: R = Rz(yaw) Ry(pitch) Rx(roll), sonra öteleme. */
export function originFrame(xyz: V3, rpy: V3): Mat4 {
  const [r, p, y] = rpy;
  const cr = Math.cos(r);
  const sr = Math.sin(r);
  const cp = Math.cos(p);
  const sp = Math.sin(p);
  const cy = Math.cos(y);
  const sy = Math.sin(y);
  return [
    cy * cp,
    cy * sp * sr - sy * cr,
    cy * sp * cr + sy * sr,
    xyz[0],
    sy * cp,
    sy * sp * sr + cy * cr,
    sy * sp * cr - cy * sr,
    xyz[1],
    -sp,
    cp * sr,
    cp * cr,
    xyz[2],
    0,
    0,
    0,
    1,
  ];
}

export interface UrdfChain {
  screws: Twist[];
  M: Mat4;
  joints: { name: string; joint: 'R' | 'P'; limit: [number, number] | null }[];
}

export function urdfToPoe(
  model: UrdfModel,
  tip: string,
): UrdfChain | { error: UrdfError; detail?: string } {
  const p = paths(model);
  if (!p) return { error: 'tree' };
  const path = p.get(tip);
  if (!path) return { error: 'tree', detail: tip };
  let T: Mat4 = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
  const screws: Twist[] = [];
  const joints: UrdfChain['joints'] = [];
  for (const j of path) {
    T = multiply(T, originFrame(j.xyz, j.rpy));
    if (j.type === 'fixed') continue;
    if (!movable(j)) return { error: 'type', detail: j.name };
    const n = Math.hypot(...j.axis);
    if (n < 1e-12) return { error: 'axis', detail: j.name };
    const a = j.axis.map((c) => c / n);
    const w: V3 = [
      T[0]! * a[0]! + T[1]! * a[1]! + T[2]! * a[2]!,
      T[4]! * a[0]! + T[5]! * a[1]! + T[6]! * a[2]!,
      T[8]! * a[0]! + T[9]! * a[1]! + T[10]! * a[2]!,
    ];
    const q: V3 = [T[3]!, T[7]!, T[11]!];
    if (j.type === 'prismatic') {
      screws.push([0, 0, 0, w[0], w[1], w[2]]);
      joints.push({ name: j.name, joint: 'P', limit: j.limit });
    } else {
      // v = −ω × q
      screws.push([
        w[0],
        w[1],
        w[2],
        -(w[1] * q[2] - w[2] * q[1]),
        -(w[2] * q[0] - w[0] * q[2]),
        -(w[0] * q[1] - w[1] * q[0]),
      ]);
      joints.push({ name: j.name, joint: 'R', limit: j.type === 'continuous' ? null : j.limit });
    }
  }
  return { screws, M: T, joints };
}
