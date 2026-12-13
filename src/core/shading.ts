import type { CurvatureMode } from './curvature.ts';
import type { Bounds } from './bounds.ts';
import type { Entry } from './classify.ts';
import { niceStep } from './ticks.ts';

/**
 * Yüzey boyama ayarları (satırda saklanır) ve bunların görüntü kutusuna göre çözülmüş
 * hali (gölgelendiriciye giden değerler). Gölgelendirici: scene/shading.ts.
 */
/** Eğriliğe göre boyama kipleri. */
export const CURVATURE_MODES: readonly CurvatureMode[] = ['K', 'H', 'k1', 'k2'];

export function isCurvatureMode(mode: string): mode is CurvatureMode {
  return (CURVATURE_MODES as readonly string[]).includes(mode);
}

export interface ShadingSettings {
  /**
   * Düz renk, yüksekliğe (z) göre viridis ya da eğriliğe göre ıraksak ölçek: Gauss K, ortalama
   * H, asal κ₁ ≥ κ₂ (yalnızca yüzeylerde; worker'da düğüm başına hesaplanır).
   */
  colorMode: 'solid' | 'height' | CurvatureMode | 'distance' | 'flow';
  /** Jeodezik uzaklık boyamasında kaynak nokta (en yakın düğüme oturur); yoksa orijin. */
  distanceFrom?: [number, number, number];
  /** Yüzey LIC'de dokulanan vektör alanı satırının adı (ör. "E"); alanın teğet izdüşümü. */
  flowField?: string;
  /** Yüzey LIC renginde |F_teğet| log ölçekte. */
  flowLog?: boolean;
  /** Eş yükselti çizgileri. */
  contours: boolean;
  /** Yüzey üzerinde ızgara çizgileri: açık yüzeyde x/y, örtükte x/y/z, parametrikte u/v. */
  grid: boolean;
  /** Opaklık (0.1–1): içindekini göstermesi gereken yüzeyler (Gauss küresi) için. */
  opacity: number;
  /** Yüzey üzerinde eğri ağı: eğrilik çizgileri (asal yönler) ve/veya asimptotik eğriler. */
  lines: CurveNet;
}

export type CurveNet = 'none' | 'principal' | 'asymptotic' | 'both';
export const CURVE_NETS: readonly CurveNet[] = ['none', 'principal', 'asymptotic', 'both'];

export const DEFAULT_SHADING: ShadingSettings = {
  colorMode: 'solid',
  contours: false,
  grid: true,
  opacity: 1,
  lines: 'none',
};

export interface ResolvedShading {
  /** Yükseklik ekseni (0 = x, 1 = y, 2 = z): renk ve kontur bu eksene göre. */
  axis: 0 | 1 | 2;
  /**
   * Görüntü kutusunun bu eksendeki aralığı. Sahne renk ölçeğini ve kontur adımını yüzeyin
   * kendi yükseklik aralığına (bu aralıkla kesişimine) göre ayarlar.
   */
  range: readonly [number, number];
  heightColor: boolean;
  contours: boolean;
  /** Izgara: konum eksenlerinde (açık/örtük yüzey) ya da (u, v) parametrelerinde. */
  grid:
    | {
        source: 'position';
        axes: readonly [boolean, boolean, boolean];
        step: readonly [number, number, number];
      }
    | {
        source: 'params';
        /** Çizgi aralığı başına (u, v) sayısı ve başlangıç: çizgiler u0 + k·adım değil, k·adım'da. */
        divisions: readonly [number, number];
        offset: readonly [number, number];
      }
    | null;
}

const AXIS_INDEX = { x: 0, y: 1, z: 2 } as const;
const AXES = ['x', 'y', 'z'] as const;

/** Parametre aralığında çizgi adımı: π'nin katı olan aralıklarda π/8, yoksa yuvarlak sayı. */
export function paramStep(span: number): number {
  const turns = span / Math.PI;
  return Math.abs(turns - Math.round(turns)) < 1e-9 && turns >= 0.5
    ? Math.PI / 8
    : niceStep(span, 10);
}

/**
 * Girdinin türüne göre boyama değerleri; boyanmayan türlerde (nokta, ok, vektör alanı) null.
 * `params`: parametrik yüzeyin u ve v aralıkları.
 */
export function resolveShading(
  settings: ShadingSettings,
  entry: Entry,
  bounds: Bounds,
  params?: { u: readonly [number, number]; v: readonly [number, number] },
): ResolvedShading | null {
  const kind = entry.kind === 'function' ? 'explicit' : entry.kind;
  if (!['explicit', 'implicit', 'surface', 'curve'].includes(kind)) return null;
  const axis = entry.kind === 'explicit' ? AXIS_INDEX[entry.axis] : 2;
  const range = bounds[AXES[axis]];
  const base = {
    axis,
    range: [range[0], range[1]] as const,
    heightColor: settings.colorMode === 'height',
  };
  if (kind === 'curve') return { ...base, contours: false, grid: null };

  let grid: ResolvedShading['grid'] = null;
  if (settings.grid) {
    if (kind === 'surface' && params) {
      const [u, v] = [params.u, params.v];
      const su = paramStep(u[1] - u[0]);
      const sv = paramStep(v[1] - v[0]);
      grid = {
        source: 'params',
        divisions: [(u[1] - u[0]) / su, (v[1] - v[0]) / sv],
        offset: [u[0] / su, v[0] / sv],
      };
    } else if (kind !== 'surface') {
      grid = {
        source: 'position',
        // Açık yüzeyde yükseklik ekseni boyunca çizgi yok (onlar kontur).
        axes: [0, 1, 2].map((i) => kind === 'implicit' || i !== axis) as [
          boolean,
          boolean,
          boolean,
        ],
        step: AXES.map((a) => niceStep(bounds[a][1] - bounds[a][0])) as [number, number, number],
      };
    }
  }
  return { ...base, contours: settings.contours, grid };
}
