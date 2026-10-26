import {
  BufferGeometry,
  ConeGeometry,
  Float32BufferAttribute,
  Group,
  Line,
  LineBasicMaterial,
  LineSegments,
  Mesh,
  MeshBasicMaterial,
  Vector3,
} from 'three';
import type { Bounds } from '../core/bounds.ts';
import { formatTick, niceStep, ticks } from '../core/ticks.ts';
import { createLabel } from './labels.ts';
import type { SceneTheme } from './theme.ts';

type AxisName = 'x' | 'y' | 'z';
const UNIT: Record<AxisName, Vector3> = {
  x: new Vector3(1, 0, 0),
  y: new Vector3(0, 1, 0),
  z: new Vector3(0, 0, 1),
};

/** Eksenler (ok uçlu), eksen adları, sayı etiketleri ve z = 0 ızgarası. */
export function createAxes(bounds: Bounds, theme: SceneTheme): Group {
  const group = new Group();
  group.name = 'axes';

  const span = Math.max(...(['x', 'y', 'z'] as const).map((a) => bounds[a][1] - bounds[a][0]));
  const step = niceStep(span);
  const arrowLen = span * 0.04;

  for (const axis of ['x', 'y', 'z'] as const) {
    const [min, max] = bounds[axis];
    const color = theme.axis[axis];
    const dir = UNIT[axis];
    const end = dir.clone().multiplyScalar(max + arrowLen);

    // Eksen çizgisi: min'den ok ucunun dibine kadar.
    const line = new Line(
      new BufferGeometry().setFromPoints([dir.clone().multiplyScalar(min), end]),
      new LineBasicMaterial({ color }),
    );
    group.add(line);

    // Ok ucu: ConeGeometry +y yönünde, eksene döndür.
    const cone = new Mesh(
      new ConeGeometry(arrowLen * 0.35, arrowLen, 16),
      new MeshBasicMaterial({ color }),
    );
    cone.quaternion.setFromUnitVectors(UNIT.y, dir);
    cone.position.copy(end).addScaledVector(dir, arrowLen / 2);
    group.add(cone);

    const name = createLabel(axis, {
      color: `#${color.toString(16).padStart(6, '0')}`,
      pixelHeight: 20,
      bold: true,
      depthTest: false,
    });
    name.position.copy(end).addScaledVector(dir, arrowLen * 1.8);
    group.add(name);

    // Sayılar: x ve y'de noktanın altında, z'de sağında. 0 ve ok ucuna değen uç atlanır.
    const center: [number, number] = axis === 'z' ? [-0.25, 0.5] : [0.5, 1.15];
    for (const t of ticks(min, max, step)) {
      if (t === 0 || t === max) continue;
      const label = createLabel(formatTick(t), {
        color: theme.label,
        pixelHeight: 13,
        center,
      });
      label.position.copy(dir).multiplyScalar(t);
      group.add(label);
    }
  }

  group.add(createGrid(bounds, step, theme));
  return group;
}

/** z = 0 düzleminde, eksenlerin üzerine binmeyen ızgara çizgileri. */
function createGrid(bounds: Bounds, step: number, theme: SceneTheme): LineSegments {
  const [x0, x1] = bounds.x;
  const [y0, y1] = bounds.y;
  const pos: number[] = [];
  for (const x of ticks(x0, x1, step)) if (x !== 0) pos.push(x, y0, 0, x, y1, 0);
  for (const y of ticks(y0, y1, step)) if (y !== 0) pos.push(x0, y, 0, x1, y, 0);
  const geo = new BufferGeometry();
  geo.setAttribute('position', new Float32BufferAttribute(pos, 3));
  const grid = new LineSegments(
    geo,
    new LineBasicMaterial({
      color: theme.grid,
      transparent: true,
      opacity: theme.gridOpacity,
      depthWrite: false,
    }),
  );
  grid.name = 'grid';
  return grid;
}
