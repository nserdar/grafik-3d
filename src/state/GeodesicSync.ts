import { BufferAttribute, BufferGeometry, Group, Mesh, MeshStandardMaterial } from 'three';
import { create } from 'zustand';
import type { Vec3 } from '../core/geodesic.ts';
import { pointMesh } from '../geometry/markers.ts';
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
}

export const useGeodesics = create<Record<string, GeodesicReadout>>(() => ({}));

export const GEODESIC_COLORS = {
  path: '#d55e00',
  start: '#f0e442',
  circles: '#f0e442',
  end: '#56b4e9',
  spokes: '#9a9aa8',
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
