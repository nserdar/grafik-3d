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
import { scaleBounds, UNIT_SCALE, type Bounds, type Scale } from '../core/bounds.ts';
import { formatTick, niceStep, ticks } from '../core/ticks.ts';
import { createLabel } from './labels.ts';
import type { SceneTheme } from './theme.ts';

type AxisName = 'x' | 'y' | 'z';
const AXES = ['x', 'y', 'z'] as const;
const UNIT: Record<AxisName, Vector3> = {
  x: new Vector3(1, 0, 0),
  y: new Vector3(0, 1, 0),
  z: new Vector3(0, 0, 1),
};

/**
 * Eksenler (ok uçlu), eksen adları, sayı etiketleri ve z = 0 ızgarası.
 *
 * Konumlar dünya koordinatındadır (veri × ölçek); grup ölçeklenmez, böylece etiketler
 * ve ok uçları eşit olmayan ölçekte basıklaşmaz. Her eksenin işaret adımı kendi
 * aralığına göre seçilir; etiketler veri değerini gösterir.
 */
export function createAxes(bounds: Bounds, theme: SceneTheme, scale: Scale = UNIT_SCALE): Group {
  const group = new Group();
  group.name = 'axes';

  const world = scaleBounds(bounds, scale);
  const span = Math.max(...AXES.map((a) => world[a][1] - world[a][0]));
  const arrowLen = span * 0.04;

  AXES.forEach((axis, i) => {
    const [min, max] = bounds[axis];
    const k = scale[i]!;
    const color = theme.axis[axis];
    const dir = UNIT[axis];
    const end = dir.clone().multiplyScalar(max * k + arrowLen);

    // Eksen çizgisi: min'den ok ucunun dibine kadar.
    const line = new Line(
      new BufferGeometry().setFromPoints([dir.clone().multiplyScalar(min * k), end]),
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
    for (const t of ticks(min, max, niceStep(max - min))) {
      if (t === 0 || t === max) continue;
      const label = createLabel(formatTick(t), {
        color: theme.label,
        pixelHeight: 13,
        center,
      });
      label.position.copy(dir).multiplyScalar(t * k);
      group.add(label);
    }
  });

  group.add(createGrid(bounds, scale, theme));
  return group;
}

/**
 * xy düzlemine paralel ızgara: z = 0 kutunun içindeyse orada, değilse kutunun tabanında.
 * Eksenlerin üzerine binen çizgiler atlanır.
 */
function createGrid(bounds: Bounds, scale: Scale, theme: SceneTheme): LineSegments {
  const [x0, x1] = bounds.x;
  const [y0, y1] = bounds.y;
  const [kx, ky, kz] = scale;
  const z = (bounds.z[0] <= 0 && bounds.z[1] >= 0 ? 0 : bounds.z[0]) * kz;
  const pos: number[] = [];
  for (const x of ticks(x0, x1, niceStep(x1 - x0))) {
    if (x !== 0) pos.push(x * kx, y0 * ky, z, x * kx, y1 * ky, z);
  }
  for (const y of ticks(y0, y1, niceStep(y1 - y0))) {
    if (y !== 0) pos.push(x0 * kx, y * ky, z, x1 * kx, y * ky, z);
  }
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
