import { Color, Group } from 'three';
import { boundaryLoop } from '../core/boundaryLoop.ts';
import type { Entry } from '../core/classify.ts';
import { compile } from '../core/compile.ts';
import type { Vec3 } from '../core/probe.ts';
import type { Point3 } from '../geometry/curve.ts';
import { mergePainted, paint, FRAME_SIZES } from '../geometry/frameMesh.ts';
import { arrowMesh } from '../geometry/markers.ts';
import type { MeshData } from '../geometry/mesh.ts';
import { tubeMesh } from '../geometry/tube.ts';
import { paintedMesh } from '../scene/overlayMesh.ts';
import type { SceneView } from '../scene/SceneView.ts';
import { lenzSign, sampleAt } from '../ui/faradaySweep.ts';
import { OverlaySync, type OverlayMetrics } from './OverlaySync.ts';
import { resolveObjects, surfaceRanges } from './analyze.ts';
import { useObjects } from './objects.ts';

/** Okabe–Ito kırmızımsı mor: turuncu yüzeyden ve mavi alandan ayrışır. */
const LENZ_COLOR = '#cc79a7';
/** Sınır başına ok sayısı (kenar başına en az bir). */
const ARROWS = 6;

/**
 * Lenz okları: faraday(B, S, T) satırında indüklenen akımın yönü, S'nin sınırı boyunca. ε > 0
 * iken pozitif yönde (rᵤ × rᵥ'ye göre sağ el), ε < 0 iken ters; ok boyu |ε| / maks |ε| ile
 * büyür, ε ≈ 0 iken çizilmez. T (ya da tarama sonucu) değişince yeniden kurulur.
 */
export class LenzSync extends OverlaySync {
  constructor(view: SceneView) {
    super(view);
    this.watch(
      useObjects.subscribe((s, prev) => {
        if (s.drawState !== prev.drawState) this.schedule();
      }),
    );
  }

  protected build({ k, bounds, span, side }: OverlayMetrics): Group | null {
    const { objects, drawState } = useObjects.getState();
    const resolution = resolveObjects(objects);
    const { values } = resolution;
    const parts: MeshData[] = [];
    const c = new Color(LENZ_COLOR);
    const rgb = [c.r, c.g, c.b] as const;
    const world = (p: Vec3): Point3 => [p[0] * k[0], p[1] * k[1], p[2] * k[2]];

    for (const obj of objects) {
      const sweep = drawState[obj.id]?.integral?.sweep;
      const refs = resolution.integrals[obj.id];
      const entry = resolution.entries[obj.id];
      if (!obj.visible || !sweep || !refs || entry?.kind !== 'integral' || !entry.param) continue;
      const T = values[entry.param];
      const target = resolution.entries[refs.targetId] as
        Extract<Entry, { kind: 'surface' }> | undefined;
      const targetObj = objects.find((o) => o.id === refs.targetId);
      if (T === undefined || !target || target.kind !== 'surface' || !targetObj) continue;
      const emf = sampleAt(sweep, 'emf', T);
      const sign = Number.isFinite(emf) ? lenzSign(sweep, emf) : 0;
      if (sign === 0) continue;
      const ranges = surfaceRanges(targetObj, target, values, bounds);
      if (!ranges) continue;
      const fns = target.comps.map((n) => compile(n, ['u', 'v']));
      const S = (u: number, v: number): Vec3 => [
        fns[0]!(u, v, values),
        fns[1]!(u, v, values),
        fns[2]!(u, v, values),
      ];
      const loop = boundaryLoop(S, ranges.u, ranges.v, 1e-6 * side).map((e) => e.map(world));
      if (loop.length === 0) continue;

      parts.push(paint(tubeMesh(loop, span * 0.004), rgb));
      const max = Math.max(...sweep.emf.filter(Number.isFinite).map(Math.abs));
      const length = span * 0.07 * (0.35 + 0.65 * Math.min(1, Math.abs(emf) / max));
      const size = {
        shaft: span * FRAME_SIZES.shaft * 1.5,
        headLength: Math.min(length * 0.6, span * FRAME_SIZES.headLength),
        headRadius: span * FRAME_SIZES.headRadius * 1.4,
      };
      const perEdge = Math.max(1, Math.round(ARROWS / loop.length));
      for (const edge of loop) {
        const n = edge.length - 1;
        for (let j = 0; j < perEdge; j++) {
          const i = Math.min(n - 1, Math.floor(((j + 0.5) * n) / perEdge));
          const a = edge[i]!;
          const b = edge[i + 1]!;
          const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
          const len = Math.hypot(d[0]!, d[1]!, d[2]!);
          if (!(len > 0)) continue;
          const s = (sign * length) / len;
          const mid: Point3 = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2];
          const from: Point3 = [
            mid[0] - (s * d[0]!) / 2,
            mid[1] - (s * d[1]!) / 2,
            mid[2] - (s * d[2]!) / 2,
          ];
          const to: Point3 = [
            mid[0] + (s * d[0]!) / 2,
            mid[1] + (s * d[1]!) / 2,
            mid[2] + (s * d[2]!) / 2,
          ];
          parts.push(paint(arrowMesh(from, to, size), rgb));
        }
      }
    }
    if (parts.length === 0) return null;
    const group = new Group();
    group.name = 'lenz';
    group.add(paintedMesh(mergePainted(parts)));
    return group;
  }
}
