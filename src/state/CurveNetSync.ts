import { Color, Group } from 'three';
import { familyLines, type LineFamily } from '../core/curvatureLines.ts';
import type { Vec3 } from '../core/geodesic.ts';
import { mergePainted, paint } from '../geometry/frameMesh.ts';
import type { MeshData } from '../geometry/mesh.ts';
import { tubeMesh } from '../geometry/tube.ts';
import { paintedMesh } from '../scene/overlayMesh.ts';
import { OverlaySync, type OverlayMetrics } from './OverlaySync.ts';
import { entryOf, resolveObjects } from './analyze.ts';
import { surfaceParam } from './geodesics.ts';
import { useObjects } from './objects.ts';

/**
 * Okabe–Ito: κ₁ kırmızımsı turuncu, κ₂ kırmızımsı mor, asimptotik yeşil (iki aile aynı renk).
 * Mavi yok: varsayılan yüzey rengi mavi.
 */
export const CURVE_NET_COLORS: Record<LineFamily, string> = {
  k1: '#d55e00',
  k2: '#cc79a7',
  a1: '#009e73',
  a2: '#009e73',
};

const FAMILIES = {
  none: [],
  principal: ['k1', 'k2'],
  asymptotic: ['a1', 'a2'],
  both: ['k1', 'k2', 'a1', 'a2'],
} as const satisfies Record<string, readonly LineFamily[]>;

/** Kalınlık kutunun en uzun kenarına (dünya), adım veri kutusuna oranla. */
const RADIUS = 0.0022;
const STEP = 0.006;
const MAX_STEPS = 700;
const SEEDS = 9;
const CELLS = 30;

/**
 * Eğri ağı: yüzeyde eğrilik çizgileri (asal yön aileleri) ve asimptotik eğriler. Ana iş
 * parçacığında, jeodeziklerle aynı (u, v) jetinden; satır ya da kutu değişince yeniden kurulur.
 */
export class CurveNetSync extends OverlaySync {
  protected build({ k, span, side, bounds }: OverlayMetrics): Group | null {
    const { objects } = useObjects.getState();
    const resolution = resolveObjects(objects);
    const parts: MeshData[] = [];
    const w = (p: Vec3): Vec3 => [p[0] * k[0], p[1] * k[1], p[2] * k[2]];
    const inBox = (p: Vec3) =>
      (['x', 'y', 'z'] as const).every((a, i) => p[i]! >= bounds[a][0] && p[i]! <= bounds[a][1]);

    for (const obj of objects) {
      const net = obj.shading.lines;
      if (!obj.visible || net === 'none' || resolution.issues[obj.id]) continue;
      const s = surfaceParam(obj, entryOf(obj, resolution), resolution.values, bounds);
      if (!s) continue;
      const [pu, pv] = s.periods;
      const inDomain = (u: number, v: number) =>
        (pu > 0 || (u >= s.u[0] && u <= s.u[1])) && (pv > 0 || (v >= s.v[0] && v <= s.v[1]));
      for (const family of FAMILIES[net]) {
        const lines = familyLines(s.jet, family, {
          step: STEP * side,
          maxSteps: MAX_STEPS,
          inDomain,
          inBox,
          periods: s.periods,
          u: s.u,
          v: s.v,
          seeds: SEEDS,
          cells: CELLS,
        });
        if (lines.length === 0) continue;
        const c = new Color(CURVE_NET_COLORS[family]);
        parts.push(
          paint(
            tubeMesh(
              lines.map((l) => l.map(w)),
              span * RADIUS,
              5,
            ),
            [c.r, c.g, c.b],
          ),
        );
      }
    }
    if (parts.length === 0) return null;
    const group = new Group();
    group.name = 'curve-net';
    group.add(paintedMesh(mergePainted(parts)));
    return group;
  }
}
