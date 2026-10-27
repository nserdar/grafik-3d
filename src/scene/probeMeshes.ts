import {
  BufferAttribute,
  BufferGeometry,
  DoubleSide,
  Group,
  Mesh,
  MeshStandardMaterial,
} from 'three';
import type { Scale } from '../core/bounds.ts';
import type { Probe, Vec3 } from '../core/probe.ts';
import type { Point3 } from '../geometry/curve.ts';
import { arrowMesh, pointMesh, segmentMesh } from '../geometry/markers.ts';
import type { MeshData } from '../geometry/mesh.ts';

/** Prob öğelerinin renkleri (Okabe–Ito); HUD'daki renk işaretleriyle aynı. */
export const PROBE_COLORS = {
  point: '#f0e442',
  plane: '#cc79a7',
  normal: '#d55e00',
  gradient: '#e69f00',
  direction: '#56b4e9',
  slope: '#009e73',
} as const;

/** Sürüklenebilir tutamaklar: nokta ve yön okunun ucu. */
export type ProbeHandle = 'point' | 'direction';

/** Boyutlar, kutunun en uzun kenarına (dünya) oranla. */
const SIZE = {
  point: 0.016,
  handle: 0.012,
  plane: 0.13,
  normal: 0.16,
  direction: 0.16,
  slopeLine: 0.2,
  maxGradient: 0.4,
  shaft: 0.005,
  head: 0.03,
  headRadius: 0.012,
};

const mul = (a: Vec3, k: Scale): Point3 => [a[0] * k[0], a[1] * k[1], a[2] * k[2]];
const add = (a: Point3, b: Point3, s = 1): Point3 => [
  a[0] + s * b[0],
  a[1] + s * b[1],
  a[2] + s * b[2],
];
const unit = (a: Point3): Point3 => {
  const l = Math.hypot(...a);
  return [a[0] / l, a[1] / l, a[2] / l];
};
const cross = (a: Point3, b: Point3): Point3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];

function mesh(data: MeshData, color: string, extra: Partial<MeshStandardMaterial> = {}): Mesh {
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(data.positions, 3));
  g.setAttribute('normal', new BufferAttribute(data.normals, 3));
  g.setIndex(new BufferAttribute(data.indices, 1));
  // Prob bir gizmo gibi her zaman önde: gradyan oku yüzeyin altında, nokta eyerin içinde
  // kalmasın. Teğet düzlem derinlik testini korur (yüzeyle kesişimi görünsün).
  const m = new MeshStandardMaterial({ color, roughness: 0.5, depthTest: false, ...extra });
  const out = new Mesh(g, m);
  out.renderOrder = 10;
  return out;
}

/** Merkezi c, normali n olan, yarı kenarı h kare (iki yüzlü). */
function squareMesh(c: Point3, n: Point3, h: number): MeshData {
  const ref: Point3 = Math.abs(n[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0];
  const e1 = unit(cross(n, ref));
  const e2 = cross(n, e1);
  const corner = (a: number, b: number) => add(add(c, e1, a * h), e2, b * h);
  const pos = [...corner(-1, -1), ...corner(1, -1), ...corner(1, 1), ...corner(-1, 1)];
  return {
    positions: Float32Array.from(pos),
    normals: Float32Array.from([...n, ...n, ...n, ...n]),
    indices: Uint32Array.from([0, 1, 2, 0, 2, 3]),
  };
}

/**
 * Probun sahne nesneleri (dünya koordinatı: veri × ölçek). Teğet düzlemin dünya normali
 * ters-devrik dönüşümle bulunur (n / k); düzlem ve normal ekranda yüzeye dik görünür.
 */
export function buildProbe(probe: Probe, scale: Scale, span: number): Group {
  const group = new Group();
  const p = mul(probe.point, scale);
  const n = unit([
    probe.normal[0] / scale[0],
    probe.normal[1] / scale[1],
    probe.normal[2] / scale[2],
  ]);
  const arrow = (to: Point3, color: string) =>
    mesh(
      arrowMesh(p, to, {
        shaft: span * SIZE.shaft,
        headLength: span * SIZE.head,
        headRadius: span * SIZE.headRadius,
      }),
      color,
    );

  const plane = mesh(squareMesh(p, n, span * SIZE.plane), PROBE_COLORS.plane, {
    transparent: true,
    opacity: 0.35,
    side: DoubleSide,
    depthWrite: false,
    depthTest: true,
  });
  plane.renderOrder = 1;
  group.add(plane);
  group.add(arrow(add(p, n, span * SIZE.normal), PROBE_COLORS.normal));

  if (probe.kind === 'explicit') {
    const [gx, gy] = probe.gradient;
    // Gradyan tanım düzleminde bir vektördür; noktanın yüksekliğinde yatay çizilir.
    const g: Point3 = [gx * scale[0], gy * scale[1], 0];
    const gl = Math.hypot(...g);
    if (gl > 0) {
      const len = Math.min(gl, span * SIZE.maxGradient);
      group.add(arrow(add(p, unit(g), len), PROBE_COLORS.gradient));
    }
    const [ux, uy] = probe.direction;
    const u = unit([ux * scale[0], uy * scale[1], 0]);
    const tip = add(p, u, span * SIZE.direction);
    group.add(arrow(tip, PROBE_COLORS.direction));
    const handle = mesh(pointMesh(tip, span * SIZE.handle), PROBE_COLORS.direction);
    handle.userData.probeHandle = 'direction' satisfies ProbeHandle;
    group.add(handle);
    // u yönündeki teğet doğru: eğimi D_u f.
    const t = unit([ux * scale[0], uy * scale[1], probe.slope * scale[2]]);
    const h = span * SIZE.slopeLine;
    group.add(
      mesh(segmentMesh(add(p, t, -h), add(p, t, h), span * SIZE.shaft), PROBE_COLORS.slope),
    );
  }

  const point = mesh(pointMesh(p, span * SIZE.point), PROBE_COLORS.point);
  point.userData.probeHandle = 'point' satisfies ProbeHandle;
  group.add(point);
  return group;
}
