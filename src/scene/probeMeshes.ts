import {
  BufferAttribute,
  BufferGeometry,
  DoubleSide,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  SphereGeometry,
} from 'three';
import type { Scale } from '../core/bounds.ts';
import { dupinCurve, type SurfaceShape } from '../core/curvature.ts';
import type { Probe, Vec3 } from '../core/probe.ts';
import type { CurveView } from '../state/probe.ts';
import type { Point3 } from '../geometry/curve.ts';
import { arrowMesh, pointMesh, segmentMesh } from '../geometry/markers.ts';
import { tubeMesh } from '../geometry/tube.ts';
import type { MeshData } from '../geometry/mesh.ts';

/** Prob öğelerinin renkleri (Okabe–Ito); HUD'daki renk işaretleriyle aynı. */
export const PROBE_COLORS = {
  point: '#f0e442',
  plane: '#cc79a7',
  normal: '#d55e00',
  gradient: '#e69f00',
  direction: '#56b4e9',
  slope: '#009e73',
  /** Parametrik yüzeyde teğet vektörler */
  ru: '#56b4e9',
  rv: '#009e73',
  /** Eğri: Frenet çerçevesi, ivme ve salınım çemberi */
  T: '#d55e00',
  N: '#009e73',
  B: '#56b4e9',
  acceleration: '#e69f00',
  circle: '#cc79a7',
  /** Yüzeyde eğrilik ayrıntısı: asal yönler ve Dupin indikatrisinin iki işareti */
  k1: '#e69f00',
  k2: '#009e73',
  dupinPositive: '#b2182b',
  dupinNegative: '#2166ac',
  /** Eğri ekleri: eğrilik tarağı ve Darboux vektörü (evolüt ve küre salınım çemberi renginde) */
  comb: '#8c8c99',
  darboux: '#0072b2',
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
  along: 0.07,
  shaft: 0.005,
  head: 0.03,
  headRadius: 0.012,
  /** Asal yön glifinin yarı boyu ve Dupin indikatrisinin en büyük yarıçapı */
  principal: 0.11,
  dupin: 0.09,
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
export function buildProbe(probe: Probe, scale: Scale, span: number, shape = false): Group {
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

  if (shape && probe.shape) {
    group.add(shapeGlyphs(probe.shape, p, scale, span));
  } else if (probe.kind === 'parametric') {
    // Teğet vektörler r_u, r_v: yön doğru, boy sabit (birimleri parametreye bağlı)
    for (const [v, color] of [
      [probe.ru, PROBE_COLORS.ru],
      [probe.rv, PROBE_COLORS.rv],
    ] as const) {
      const d = unit([v[0] * scale[0], v[1] * scale[1], v[2] * scale[2]]);
      group.add(arrow(add(p, d, span * SIZE.direction), color));
    }
  } else if (probe.kind === 'explicit') {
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

/**
 * Eğrilik ayrıntısı: teğet düzlemde iki asal yön (çift yönlü çubuk, umbilikte çizilmez) ve
 * Dupin indikatrisi κ₁x² + κ₂y² = ±1 (elips: K > 0; iki eşlenik hiperbol: K < 0; paralel doğrular:
 * K = 0). Veri koordinatında kurulup ölçeklenir.
 */
function shapeGlyphs(s: SurfaceShape, p: Point3, scale: Scale, span: number): Group {
  const g = new Group();
  const dir = (v: readonly number[]) =>
    unit([v[0]! * scale[0], v[1]! * scale[1], v[2]! * scale[2]]);
  if (!s.umbilic) {
    for (const [d, color] of [
      [s.dir1, PROBE_COLORS.k1],
      [s.dir2, PROBE_COLORS.k2],
    ] as const) {
      const u = dir(d);
      const h = span * SIZE.principal;
      g.add(mesh(segmentMesh(add(p, u, -h), add(p, u, h), span * SIZE.shaft), color));
    }
  }
  // Dupin: işaret değiştiği ya da asimptota (NaN) varıldığı yerde kırılan parçalar
  const R = span * SIZE.dupin;
  const d1 = dir(s.dir1);
  const d2 = dir(s.dir2);
  const pieces: { sign: number; points: Point3[] }[] = [];
  let current: { sign: number; points: Point3[] } | null = null;
  for (const q of dupinCurve(s)) {
    if (!Number.isFinite(q.radius) || q.sign === 0) {
      current = null;
      continue;
    }
    if (!current || current.sign !== q.sign) {
      current = { sign: q.sign, points: [] };
      pieces.push(current);
    }
    const r = R * q.radius;
    current.points.push(add(add(p, d1, r * Math.cos(q.theta)), d2, r * Math.sin(q.theta)));
  }
  for (const sign of [1, -1]) {
    const lines = pieces.filter((x) => x.sign === sign && x.points.length > 1).map((x) => x.points);
    if (lines.length === 0) continue;
    const color = sign > 0 ? PROBE_COLORS.dupinPositive : PROBE_COLORS.dupinNegative;
    g.add(mesh(tubeMesh(lines, span * SIZE.shaft * 0.6, 6), color));
  }
  return g;
}

/** Salınım çemberi bu kadar büyükse (kutu boyunun katı) çizilmez: neredeyse doğru. */
const MAX_CIRCLE = 3;

/**
 * Eğri probu: nokta, T/N/B birim okları (ekranda sabit boyda), ivme oku ve salınım çemberi.
 * Çember veri koordinatında kurulup ölçeklenir: eksenler farklı ölçekliyse elips görünür.
 */
export function buildCurveProbe(probe: CurveView, scale: Scale, span: number): Group {
  const group = new Group();
  const p = mul(probe.point, scale);
  const arrowFrom = (from: Point3, to: Point3, color: string, k = 1) =>
    mesh(
      arrowMesh(from, to, {
        shaft: span * SIZE.shaft * k,
        headLength: span * SIZE.head * k,
        headRadius: span * SIZE.headRadius * k,
      }),
      color,
    );
  const arrow = (to: Point3, color: string) => arrowFrom(p, to, color);
  const frameArrow = (v: Vec3 | null, color: string) => {
    if (!v) return;
    group.add(arrow(add(p, unit(mul(v, scale)), span * SIZE.normal), color));
  };
  // Bishop'ta ikinci ve üçüncü eksen M₁, M₂ (renkleri N ve B ile aynı: aynı rolde).
  const [U, V] = probe.bishop ? [probe.bishop.M1, probe.bishop.M2] : [probe.N, probe.B];
  frameArrow(probe.T, PROBE_COLORS.T);
  frameArrow(U, PROBE_COLORS.N);
  frameArrow(V, PROBE_COLORS.B);

  // Eğri boyunca küçük çerçeveler: Frenet'in takla attığı, Bishop'un dönmediği görülsün.
  for (const f of probe.along ?? []) {
    const q = mul(f.point, scale);
    const len = span * SIZE.along;
    group.add(arrowFrom(q, add(q, unit(mul(f.T, scale)), len), PROBE_COLORS.T, 0.5));
    group.add(arrowFrom(q, add(q, unit(mul(f.U, scale)), len), PROBE_COLORS.N, 0.5));
    group.add(arrowFrom(q, add(q, unit(mul(f.V, scale)), len), PROBE_COLORS.B, 0.5));
  }

  // İvme gerçek boyunda (kutuya göre sınırlı)
  const a = mul(probe.acceleration, scale);
  const al = Math.hypot(...a);
  if (al > 0)
    group.add(
      arrow(add(p, unit(a), Math.min(al, span * SIZE.maxGradient)), PROBE_COLORS.acceleration),
    );

  const osc = probe.osculating;
  if (osc && probe.T && probe.N && osc.radius * Math.max(...scale) < MAX_CIRCLE * span) {
    const ring: Point3[] = [];
    for (let i = 0; i <= 96; i++) {
      const th = (2 * Math.PI * i) / 96;
      const c = Math.cos(th);
      const s = Math.sin(th);
      ring.push(
        mul(
          [
            osc.center[0] + osc.radius * (c * probe.T[0] + s * probe.N[0]),
            osc.center[1] + osc.radius * (c * probe.T[1] + s * probe.N[1]),
            osc.center[2] + osc.radius * (c * probe.T[2] + s * probe.N[2]),
          ],
          scale,
        ),
      );
    }
    group.add(mesh(tubeMesh([ring], span * SIZE.shaft * 0.7), PROBE_COLORS.circle));
    group.add(
      mesh(pointMesh(mul(osc.center, scale), span * SIZE.handle * 0.6), PROBE_COLORS.circle),
    );
  }

  addCurveExtras(group, probe, p, scale, span);

  const point = mesh(pointMesh(p, span * SIZE.point), PROBE_COLORS.point);
  point.userData.probeHandle = 'point' satisfies ProbeHandle;
  group.add(point);
  return group;
}

/** Eğri ekleri: evolüt, eğrilik tarağı, salınım küresi, Darboux vektörü (tantriks köşede). */
function addCurveExtras(group: Group, probe: CurveView, p: Point3, scale: Scale, span: number) {
  const x = probe.extras;
  const thin = span * SIZE.shaft * 0.6;
  if (x.evolute?.length) {
    const pieces = x.evolute.map((piece) => piece.map((q) => mul(q, scale)));
    group.add(mesh(tubeMesh(pieces, thin, 6), PROBE_COLORS.circle));
  }
  if (x.comb?.length) {
    // Dişler bir atlayarak (bant gibi sık görünmesin); uç çizgisi tüm örneklerden
    const teeth = x.comb
      .filter((d, i) => i % 2 === 0 && d.tip.some((v, k) => v !== d.base[k]))
      .map((d) => [mul(d.base, scale), mul(d.tip, scale)]);
    const tips = x.comb.map((d) => mul(d.tip, scale));
    group.add(mesh(tubeMesh([...teeth, tips], thin * 0.7, 5), PROBE_COLORS.comb));
  }
  const sphere = x.sphere;
  if (sphere && sphere.radius * Math.max(...scale) < MAX_CIRCLE * span) {
    const ball = new Mesh(
      new SphereGeometry(sphere.radius, 32, 20),
      new MeshBasicMaterial({
        color: PROBE_COLORS.circle,
        wireframe: true,
        transparent: true,
        opacity: 0.3,
      }),
    );
    ball.position.set(...mul(sphere.center, scale));
    ball.scale.set(...scale);
    group.add(ball);
  }
  if (x.darboux) {
    const w = unit(mul(x.darboux, scale));
    group.add(
      mesh(
        arrowMesh(p, add(p, w, span * SIZE.normal * 1.2), {
          shaft: span * SIZE.shaft,
          headLength: span * SIZE.head,
          headRadius: span * SIZE.headRadius,
        }),
        PROBE_COLORS.darboux,
      ),
    );
  }
}
