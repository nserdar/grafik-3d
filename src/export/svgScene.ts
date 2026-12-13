import { Vector3 } from 'three';
import type { SceneView } from '../scene/SceneView.ts';
import { collectParts } from './collect.ts';
import { renderSvg, type SvgLabel, type SvgLine } from './svg.ts';

type V3 = [number, number, number];

const AXIS_COLORS = ['#d9534f', '#4cae4c', '#428bca'] as const;

/**
 * Ekrandaki görünümün SVG'si: kamera aynen, görünen satırlar (kutuya kırpılmış) ve eksen
 * doğruları (kutu içinde, orijinden; orijin dışarıdaysa kutu kenarından) harfleriyle.
 */
export function sceneSvg(
  view: SceneView,
  names: ReadonlyMap<string, string>,
  transparent: boolean,
): { svg: string; triangles: number } {
  const camera = view.camera;
  camera.updateMatrixWorld();
  const { clientWidth: W, clientHeight: H } = view.renderer.domElement;
  const tmp = new Vector3();
  const project = (p: V3): [number, number, number] | null => {
    tmp.set(...p).applyMatrix4(camera.matrixWorldInverse);
    const depth = -tmp.z;
    if (depth <= camera.near) return null;
    tmp.set(...p).project(camera);
    return [((tmp.x + 1) / 2) * W, ((1 - tmp.y) / 2) * H, depth];
  };
  const box = view.worldBounds();
  const ranges = [box.x, box.y, box.z];
  const clampTo = (r: readonly [number, number]) => Math.min(r[1], Math.max(r[0], 0));
  const origin = ranges.map(clampTo) as V3;
  const lines: SvgLine[] = [];
  const labels: SvgLabel[] = [];
  ranges.forEach((r, i) => {
    const a = [...origin] as V3;
    const b = [...origin] as V3;
    a[i] = r[0];
    b[i] = r[1];
    lines.push({ a, b, color: AXIS_COLORS[i]!, width: 1.5 });
    const end = [...origin] as V3;
    end[i] = r[1] + 0.06 * (r[1] - r[0]);
    labels.push({ at: end, text: 'xyz'[i]!, color: AXIS_COLORS[i]! });
  });
  return renderSvg({
    parts: collectParts(view, names),
    lines,
    labels,
    project,
    eye: camera.position.toArray() as V3,
    background: transparent ? null : `#${view.backgroundColor().toString(16).padStart(6, '0')}`,
  });
}
