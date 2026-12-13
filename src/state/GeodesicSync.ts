import { BufferAttribute, BufferGeometry, Group, Mesh, MeshStandardMaterial } from 'three';
import { create } from 'zustand';
import type { Vec3 } from '../core/geodesic.ts';
import { arrowMesh, pointMesh } from '../geometry/markers.ts';
import type { MeshData } from '../geometry/mesh.ts';
import { tubeMesh } from '../geometry/tube.ts';
import { OverlaySync, type OverlayMetrics } from './OverlaySync.ts';
import { resolveObjects } from './analyze.ts';
import { geodesicOf } from './geodesics.ts';
import { useObjects } from './objects.ts';

/** Satırda gösterilen jeodezik okuması. */
export interface GeodesicReadout {
  arc: number;
  drift: number;
  clairaut: [number, number];
  stop: 'length' | 'domain' | 'singular';
  /** İki nokta kipi: kiriş |AB|, Newton adımı; yakınsamadıysa failed. */
  connect?: { chord: number; iterations: number; failed: boolean };
  /** Paralel taşıma kipi: holonomi Δφ, ∬K dA (radyan), |V| sapması; çizilemediyse failed. */
  transport?: { holonomy: number; curvature: number; drift: number; failed: boolean };
}

export const useGeodesics = create<Record<string, GeodesicReadout>>(() => ({}));

export const GEODESIC_COLORS = {
  path: '#d55e00',
  start: '#f0e442',
  circles: '#f0e442',
  end: '#56b4e9',
  spokes: '#9a9aa8',
  loop: '#009e73',
  vector: '#e69f00',
};

const EMPTY_READOUT: GeodesicReadout = {
  arc: NaN,
  drift: NaN,
  clairaut: [NaN, NaN],
  stop: 'length',
};

/** Kalınlıklar, kutunun en uzun kenarına (dünya) oranla. */
const PATH_RADIUS = 0.005;
const SPOKE_RADIUS = 0.0018;
const CIRCLE_RADIUS = 0.003;
const START_RADIUS = 0.014;
const LOOP_RADIUS = 0.0035;
/** Taşınan vektör oku: boy kutunun oranı, tur başına ok sayısı. */
const VECTOR_LENGTH = 0.07;
const VECTOR_COUNT = 24;

function mesh(data: MeshData, color: string): Mesh {
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(data.positions, 3));
  g.setAttribute('normal', new BufferAttribute(data.normals, 3));
  g.setIndex(new BufferAttribute(data.indices, 1));
  return new Mesh(g, new MeshStandardMaterial({ color, roughness: 0.5 }));
}

/**
 * Jeodezikleri sahneye çizer: yol (sapma göstergesiyle birlikte satırda okunur), başlangıç
 * noktası, istenirse yelpaze ve jeodezik çemberler. Satır, prob (açık yüzeyde nişan) ya da
 * aralık değişince karede bir kez yeniden hesaplanır.
 */
export class GeodesicSync extends OverlaySync {
  protected build({ k, span, bounds }: OverlayMetrics): Group | null {
    const { objects } = useObjects.getState();
    const resolution = resolveObjects(objects);
    const w = (p: Vec3): Vec3 => [p[0] * k[0], p[1] * k[1], p[2] * k[2]];
    const readouts: Record<string, GeodesicReadout> = {};
    const all = new Group();
    all.name = 'geodesics';

    for (const obj of objects) {
      if (!obj.visible) continue;
      const view = geodesicOf(obj, resolution, bounds);
      if (!view) continue;
      const group = new Group();
      group.name = `geodesic-${obj.id}`;
      const geo = view.geodesic;
      if (geo && geo.points.length > 1) {
        group.add(mesh(tubeMesh([geo.points.map(w)], span * PATH_RADIUS, 8), GEODESIC_COLORS.path));
        readouts[obj.id] = {
          arc: geo.arc,
          drift: geo.drift,
          clairaut: geo.clairaut,
          stop: geo.stop,
        };
      }
      if (view.connect) {
        const { end, ...info } = view.connect;
        readouts[obj.id] = { ...(readouts[obj.id] ?? EMPTY_READOUT), connect: info };
        group.add(mesh(pointMesh(w(end), span * START_RADIUS), GEODESIC_COLORS.end));
      }
      if (view.transport) {
        const { points, vectors, ...info } = view.transport;
        readouts[obj.id] = { ...(readouts[obj.id] ?? EMPTY_READOUT), transport: info };
        if (points.length > 1) {
          group.add(mesh(tubeMesh([points.map(w)], span * LOOP_RADIUS, 8), GEODESIC_COLORS.loop));
          group.add(transportArrows(points, vectors, w, span));
        }
      }
      group.add(mesh(pointMesh(w(view.start), span * START_RADIUS), GEODESIC_COLORS.start));
      if (view.circles) {
        const spokes = view.circles.spokes.filter((s) => s.length > 1).map((s) => s.map(w));
        if (spokes.length)
          group.add(mesh(tubeMesh(spokes, span * SPOKE_RADIUS, 5), GEODESIC_COLORS.spokes));
        // Çember: ardışık tanımlı noktalar parçalar hâlinde, kapanırsa başa bağlanır
        const rings: Vec3[][] = [];
        for (const circle of view.circles.circles) {
          let run: Vec3[] = [];
          circle.forEach((p) => {
            if (p) run.push(w(p));
            else {
              if (run.length > 1) rings.push(run);
              run = [];
            }
          });
          if (circle.every(Boolean) && run.length > 2) run.push(run[0]!);
          if (run.length > 1) rings.push(run);
        }
        if (rings.length)
          group.add(mesh(tubeMesh(rings, span * CIRCLE_RADIUS, 6), GEODESIC_COLORS.circles));
      }
      all.add(group);
    }
    useGeodesics.setState(readouts, true);
    return all;
  }
}

/**
 * Taşınan vektör okları: eğri boyunca eşit aralıkla; ilki (başlangıç) sarı, son tur sonu
 * mavi, arada turuncu. Dünya ölçeğinde (k) çizilir: yön dünyada normalize edilir.
 */
function transportArrows(
  points: Vec3[],
  vectors: Vec3[],
  w: (p: Vec3) => Vec3,
  span: number,
): Group {
  const g = new Group();
  const n = points.length - 1;
  const size = { headLength: span * 0.018, headRadius: span * 0.008, shaft: span * 0.0028 };
  const arrow = (i: number, color: string, scale = 1) => {
    const p = w(points[i]!);
    const q = w([
      points[i]![0] + vectors[i]![0],
      points[i]![1] + vectors[i]![1],
      points[i]![2] + vectors[i]![2],
    ]);
    const d = [q[0] - p[0], q[1] - p[1], q[2] - p[2]];
    const len = Math.hypot(...d);
    if (!(len > 0)) return;
    const s = (span * VECTOR_LENGTH * scale) / len;
    g.add(mesh(arrowMesh(p, [p[0] + d[0]! * s, p[1] + d[1]! * s, p[2] + d[2]! * s], size), color));
  };
  for (let k = 1; k < VECTOR_COUNT; k++) {
    arrow(Math.round((k * n) / VECTOR_COUNT), GEODESIC_COLORS.vector);
  }
  arrow(0, GEODESIC_COLORS.start, 1.25);
  arrow(n, GEODESIC_COLORS.end, 1.25);
  return g;
}
