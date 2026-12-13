import { scaleBounds, type Bounds, type Scale } from '../core/bounds.ts';
import type { Axis } from '../core/classify.ts';
import { arrowMesh } from './markers.ts';
import type { MeshData } from './mesh.ts';

/**
 * Vektör alanı: kutu içinde düzenli ızgarada (ya da bir dilim düzleminde) oklar.
 *
 * Tek bir birim ok ağı (+z yönünde, boyu 1) ve her ok için bir örnek (instance) matrisi
 * üretilir; sahne bunları tek bir InstancedMesh ile çizer. Matrisler dünya koordinatındadır
 * (eksen ölçeği uygulanmış): oklar eksenler farklı ölçeklense de yuvarlak görünür.
 */

/** Ok boyu: büyüklükle orantılı, hepsi eşit ya da logaritmik. */
export type FieldScale = 'linear' | 'normalize' | 'log';

export interface FieldOptions {
  scale: FieldScale;
  /** Eksen başına örnek sayısı. */
  density: number;
  /** Okları |F|'ye göre renklendir (viridis); yoksa nesne rengi. */
  colorByMagnitude: boolean;
  /** Yalnızca bu düzlemde örnekle (ör. z = 0). */
  slice: { axis: Axis; at: number } | null;
  /** Okları çiz (akım çizgileri tek başına da gösterilebilir). */
  arrows: boolean;
  /** Akım çizgilerinin tohumları (veri koordinatı); kapalıysa null. `sinks`: çizgilerin durduğu noktalar (yükler). */
  stream: {
    seeds: readonly [number, number, number][];
    sinks?: readonly [number, number, number][];
    sinkRadius?: number;
  } | null;
  /** Dilimde renk haritası (div F, |curl F|, |F|); kapalıysa null. */
  map: {
    quantity: MapQuantity;
    axis: Axis;
    at: number;
    contours: boolean;
    /** LIC renginde |F| log ölçekte. */
    log?: boolean;
  } | null;
  /** Aynı ızgarada ayrı curl F okları. */
  curlArrows: boolean;
  /** Eşpotansiyel düzeyleri (charges alanında V = c); kapalıysa null. */
  equipotential: { levels: number[] } | null;
  /** Helmholtz: alan yerine eğrisiz ya da ıraksamasız parçasını çiz (bkz. core/helmholtz). */
  helmholtz?: HelmholtzPart;
}

export const HELMHOLTZ_PARTS = ['none', 'grad', 'solenoidal'] as const;
export type HelmholtzPart = Exclude<(typeof HELMHOLTZ_PARTS)[number], 'none'>;

export type MapQuantity = 'div' | 'curl' | 'magnitude' | 'lic';

/** Satırda saklanan ayarlar (paylaşım bağlantısına da yazılır). */
export type SliceAxis = 'none' | 'x' | 'y' | 'z';

export interface FieldSettings {
  scale: FieldScale;
  /** Eksen başına ok sayısı. */
  density: number;
  colorByMagnitude: boolean;
  /** Dilim düzlemi: yalnızca ekseni = sliceAt düzleminde oklar. */
  slice: SliceAxis;
  sliceAt: string;
  arrows: boolean;
  stream: StreamSettings;
  flux: FluxSettings;
  curl: CurlSettings;
  /** Dilim renk haritası: büyüklük ve düzlem. */
  map: {
    quantity: 'none' | MapQuantity;
    axis: Axis;
    at: string;
    contours?: boolean;
    /** LIC renginde |F| log ölçekte. */
    log?: boolean;
  };
  /** GPU parçacıkları (alan boyunca akan izler); yoksa kapalı. */
  particles?: ParticleSettings;
  curlArrows: boolean;
  /** Eşpotansiyel yüzeyler (yalnızca charges alanında): her işaret için düzey sayısı. */
  equipotential: { enabled: boolean; count: number };
  /** Helmholtz ayrışımı: çizilen parça (prob ve integraller F'yi kullanır). */
  helmholtz: (typeof HELMHOLTZ_PARTS)[number];
}

/** GPU parçacık adveksiyonu: parçacık sayısı (doku kenarının karesi) ve hız çarpanı. */
export interface ParticleSettings {
  count: number;
  speed: number;
}
export const PARTICLE_COUNTS = [4096, 16384, 65536] as const;
export const PARTICLE_SPEEDS = [0.5, 1, 2] as const;
export const DEFAULT_PARTICLES: ParticleSettings = { count: 16384, speed: 1 };

/** Curl probu (çark): eksen sabit bir yönde ya da curl F yönünde. */
export interface CurlSettings {
  enabled: boolean;
  center: [number, number, number] | null;
  /** Çark ekseni: koordinat ekseni, curl F yönü (en hızlı dönüş) ya da serbest yön. */
  axis: 'x' | 'y' | 'z' | 'curl' | [number, number, number];
  /** Halka (ve çark) yarıçapı. */
  radius: number;
  /** Çarkı ω hızıyla döndür. */
  spin: boolean;
}

export const DEFAULT_CURL: CurlSettings = {
  enabled: false,
  center: null,
  axis: 'z',
  radius: 1,
  spin: true,
};

/** Diverjans probu: kapalı yüzeyden akı. */
export interface FluxSettings {
  enabled: boolean;
  shape: 'cube' | 'sphere';
  /** Merkez (veri koordinatı); null: kutunun ortası. */
  center: [number, number, number] | null;
  /** Küpte kenarın yarısı, kürede yarıçap. */
  size: number;
  /** Yüzey rengi: toplam F·n ya da tek bileşenin katkısı Fᵢnᵢ. */
  view: 'total' | 'x' | 'y' | 'z';
}

export const DEFAULT_FLUX: FluxSettings = {
  enabled: false,
  shape: 'cube',
  center: null,
  size: 1,
  view: 'total',
};

/** Akım çizgisi tohumlama: düzlemde ızgara, tırmık (doğru parçası) ya da tıklanan noktalar. */
export type Seeding = 'plane' | 'rake' | 'click' | 'charges';

/** Nokta yükü (sayısal): charges(…) alanlarında tohum ve durma noktaları için. */
export interface ChargePoint {
  p: [number, number, number];
  q: number;
}

export interface StreamSettings {
  enabled: boolean;
  seeding: Seeding;
  /** Tohum düzlemi: ekseni = at (tırmık ve tıklama da bu düzlemde). */
  axis: Axis;
  at: string;
  /** Düzlemde kenar başına, tırmıkta toplam tohum sayısı. */
  count: number;
  /** Tırmığın uçları, düzlemin iki ekseninde (z = c için (x, y)). */
  rake: [[number, number], [number, number]];
  /** Tıklanan tohumlar, düzlem koordinatında. */
  points: [number, number][];
}

export const DEFAULT_STREAM: StreamSettings = {
  enabled: false,
  seeding: 'plane',
  axis: 'z',
  at: '0',
  count: 5,
  rake: [
    [-3, -3],
    [3, 3],
  ],
  points: [],
};

export const MIN_SEEDS = 1;
export const MAX_SEEDS = 24;
export const MAX_CLICK_SEEDS = 50;

export const DEFAULT_FIELD: FieldSettings = {
  scale: 'linear',
  density: 8,
  colorByMagnitude: true,
  slice: 'none',
  sliceAt: '0',
  arrows: true,
  stream: DEFAULT_STREAM,
  flux: DEFAULT_FLUX,
  curl: DEFAULT_CURL,
  map: { quantity: 'none', axis: 'z', at: '0' },
  curlArrows: false,
  equipotential: { enabled: false, count: 3 },
  helmholtz: 'none',
};

/**
 * Eşpotansiyel düzeyleri: her işaretteki en büyük |q| için V = q/r, r kutu boyunun
 * %8'inden %40'ına eşit aralıklı (yüke yakın küçük, uzakta büyük kabuklar).
 */
export function equipotentialLevels(
  charges: readonly ChargePoint[],
  count: number,
  bounds: Bounds,
): number[] {
  const span = Math.max(...(['x', 'y', 'z'] as const).map((a) => bounds[a][1] - bounds[a][0]));
  const levels: number[] = [];
  for (const sign of [1, -1]) {
    const q = Math.max(
      0,
      ...charges.filter((c) => Math.sign(c.q) === sign).map((c) => Math.abs(c.q)),
    );
    if (q === 0) continue;
    for (let k = 0; k < count; k++) {
      const r = span * (count === 1 ? 0.2 : 0.08 + (0.32 * k) / (count - 1));
      levels.push((sign * q) / r);
    }
  }
  return levels;
}

/** Tohum düzleminin iki ekseni (veri ekseni sırası): z = c → (x, y), x = c → (y, z), y = c → (x, z). */
export function planeAxes(axis: Axis): [0 | 1 | 2, 0 | 1 | 2] {
  return axis === 'x' ? [1, 2] : axis === 'y' ? [0, 2] : [0, 1];
}

const AXIS_INDEX = { x: 0, y: 1, z: 2 } as const;

/** Düzlem koordinatından (u, v) uzay noktası. */
export function planePoint(
  axis: Axis,
  at: number,
  uv: readonly [number, number],
): [number, number, number] {
  const p: [number, number, number] = [0, 0, 0];
  const [a, b] = planeAxes(axis);
  p[AXIS_INDEX[axis]] = at;
  p[a] = uv[0];
  p[b] = uv[1];
  return p;
}

/** Yüklerin çevresindeki tohum küresi yarıçapı, kutunun en kısa kenarına oranla. */
export const CHARGE_SEED_RADIUS = 0.03;

/**
 * Akıya orantılı tohumlama (Gauss yasası): artı yüklerin (yoksa eksilerin) çevresinde küçük
 * kürede, yük başına |q|/max|q| · n çizgi, Fibonacci dağılımıyla eşit aralıklı.
 */
export function chargeSeeds(charges: readonly ChargePoint[], n: number, bounds: Bounds) {
  const positive = charges.filter((c) => c.q > 0);
  const used = positive.length ? positive : charges.filter((c) => c.q < 0);
  const max = Math.max(...used.map((c) => Math.abs(c.q)), 0);
  const r =
    CHARGE_SEED_RADIUS *
    Math.min(...(['x', 'y', 'z'] as const).map((a) => bounds[a][1] - bounds[a][0]));
  const seeds: [number, number, number][] = [];
  if (!(max > 0)) return { seeds, radius: r };
  const golden = Math.PI * (3 - Math.sqrt(5));
  for (const c of used) {
    const count = Math.max(1, Math.round((n * Math.abs(c.q)) / max));
    for (let i = 0; i < count; i++) {
      const y = 1 - (2 * (i + 0.5)) / count;
      const rad = Math.sqrt(1 - y * y);
      const th = golden * i;
      seeds.push([
        c.p[0] + r * rad * Math.cos(th),
        c.p[1] + r * y,
        c.p[2] + r * rad * Math.sin(th),
      ]);
    }
  }
  return { seeds, radius: r };
}

/** Ayarlara göre tohum noktaları (veri koordinatı); `at` düzlemin konumu. */
export function seedPoints(
  s: StreamSettings,
  at: number,
  bounds: Bounds,
): [number, number, number][] {
  const n = Math.round(Math.min(MAX_SEEDS, Math.max(MIN_SEEDS, s.count)));
  const [a, b] = planeAxes(s.axis);
  const names = ['x', 'y', 'z'] as const;
  switch (s.seeding) {
    case 'plane': {
      const [u0, u1] = bounds[names[a]];
      const [v0, v1] = bounds[names[b]];
      const out: [number, number, number][] = [];
      for (let j = 0; j < n; j++) {
        for (let i = 0; i < n; i++) {
          out.push(
            planePoint(s.axis, at, [
              u0 + ((i + 0.5) * (u1 - u0)) / n,
              v0 + ((j + 0.5) * (v1 - v0)) / n,
            ]),
          );
        }
      }
      return out;
    }
    case 'rake': {
      const [[pu, pv], [qu, qv]] = s.rake;
      return Array.from({ length: n }, (_, i) => {
        const t = n === 1 ? 0.5 : i / (n - 1);
        return planePoint(s.axis, at, [pu + t * (qu - pu), pv + t * (qv - pv)]);
      });
    }
    case 'click':
      return s.points.slice(0, MAX_CLICK_SEEDS).map((uv) => planePoint(s.axis, at, uv));
    case 'charges':
      return []; // yük konumları gerektirir: chargeSeeds
  }
}

export interface InstanceData {
  /** 16 × count, sütun düzeninde 4×4 matrisler (three.js Matrix4 düzeni). */
  matrices: Float32Array;
  /** 3 × count doğrusal RGB; renk büyüklükten değilse null. */
  colors: Float32Array | null;
  count: number;
  /** Matrisler dünya koordinatında: sahne nesneyi 1/ölçek ile yerleştirir. */
  worldScale: Scale;
  /** Sonlu |F| değerlerinin aralığı (renk ölçeği için); örnek yoksa null. */
  magnitude: [number, number] | null;
}

export type FieldFn = (x: number, y: number, z: number, out: Float64Array) => void;

/** Ok, hücrenin bu kadarını kaplar (en uzun ok). */
const FILL = 0.85;
export const MIN_DENSITY = 2;
export const MAX_DENSITY = 20;

/** Birim ok: (0,0,0) → (0,0,1). Örnek matrisi tek biçimli ölçekler; biçim hep aynı kalır. */
export function unitArrow(): MeshData {
  return arrowMesh([0, 0, 0], [0, 0, 1], { shaft: 0.035, headLength: 0.3, headRadius: 0.1 }, 12);
}

/** Örnek noktaları: hücre merkezleri (veri koordinatı). Dilimde dilim ekseni sabit. */
export function samplePoints(bounds: Bounds, options: FieldOptions): Float64Array {
  const n = Math.round(Math.min(MAX_DENSITY, Math.max(MIN_DENSITY, options.density)));
  const axes = (['x', 'y', 'z'] as const).map((a) => {
    if (options.slice?.axis === a) return [options.slice.at];
    const [lo, hi] = bounds[a];
    return Array.from({ length: n }, (_, i) => lo + ((i + 0.5) * (hi - lo)) / n);
  });
  const [xs, ys, zs] = axes as [number[], number[], number[]];
  const out = new Float64Array(xs.length * ys.length * zs.length * 3);
  let k = 0;
  for (const z of zs) {
    for (const y of ys) {
      for (const x of xs) {
        out[k++] = x;
        out[k++] = y;
        out[k++] = z;
      }
    }
  }
  return out;
}

export function vectorField(
  f: FieldFn,
  bounds: Bounds,
  scale: Scale,
  options: FieldOptions,
): MeshData & { instances: InstanceData } {
  const { slice } = options;
  if (slice && !(slice.at >= bounds[slice.axis][0] && slice.at <= bounds[slice.axis][1])) {
    return { ...unitArrow(), instances: emptyInstances(scale) };
  }
  const points = options.arrows ? samplePoints(bounds, options) : new Float64Array();
  const count = points.length / 3;

  // Değerler ve büyüklükler
  const values = new Float64Array(points.length);
  const mags = new Float64Array(count);
  const out = new Float64Array(3);
  let lo = Infinity;
  let hi = 0;
  for (let i = 0; i < count; i++) {
    out.fill(NaN);
    f(points[3 * i]!, points[3 * i + 1]!, points[3 * i + 2]!, out);
    values.set(out, 3 * i);
    const m = Math.hypot(out[0]!, out[1]!, out[2]!);
    mags[i] = m;
    if (Number.isFinite(m)) {
      lo = Math.min(lo, m);
      hi = Math.max(hi, m);
    }
  }

  // En uzun ok: hücre boyunun FILL katı (dünya koordinatında).
  const world = scaleBounds(bounds, scale);
  const n = Math.round(Math.min(MAX_DENSITY, Math.max(MIN_DENSITY, options.density)));
  const cell = Math.min(
    ...(['x', 'y', 'z'] as const)
      .filter((a) => slice?.axis !== a)
      .map((a) => (world[a][1] - world[a][0]) / n),
  );
  const maxLength = FILL * cell;
  const length = lengthScale(options.scale, hi, maxLength);

  const matrices = new Float32Array(16 * count);
  const colors = options.colorByMagnitude ? new Float32Array(3 * count) : null;
  let used = 0;
  for (let i = 0; i < count; i++) {
    const m = mags[i]!;
    if (!(Number.isFinite(m) && m > 0)) continue;
    // Yön dünya koordinatında: bileşenler eksen ölçeğiyle çarpılır.
    const dx = values[3 * i]! * scale[0];
    const dy = values[3 * i + 1]! * scale[1];
    const dz = values[3 * i + 2]! * scale[2];
    const d = Math.hypot(dx, dy, dz);
    const L = length(m);
    if (!(d > 0 && L > 0)) continue;
    const w: [number, number, number] = [dx / d, dy / d, dz / d];
    const [u, v] = basis(w);
    // Ok örnek noktasında ortalanır.
    const cx = points[3 * i]! * scale[0] - (w[0] * L) / 2;
    const cy = points[3 * i + 1]! * scale[1] - (w[1] * L) / 2;
    const cz = points[3 * i + 2]! * scale[2] - (w[2] * L) / 2;
    matrices.set(
      [
        u[0] * L,
        u[1] * L,
        u[2] * L,
        0,
        v[0] * L,
        v[1] * L,
        v[2] * L,
        0,
        w[0] * L,
        w[1] * L,
        w[2] * L,
        0,
        cx,
        cy,
        cz,
        1,
      ],
      16 * used,
    );
    if (colors) colors.set(viridis(hi > lo ? (m - lo) / (hi - lo) : 0.5), 3 * used);
    used++;
  }

  return {
    ...unitArrow(),
    instances: {
      matrices: matrices.slice(0, 16 * used),
      colors: colors ? colors.slice(0, 3 * used) : null,
      count: used,
      worldScale: scale,
      magnitude: Number.isFinite(lo) ? [lo, hi] : null,
    },
  };
}

/** |F| → ok boyu (dünya). */
export function lengthScale(mode: FieldScale, max: number, maxLength: number) {
  if (!(max > 0)) return () => 0;
  switch (mode) {
    case 'linear':
      return (m: number) => (m / max) * maxLength;
    case 'normalize':
      return () => maxLength * 0.8;
    case 'log':
      // Küçük büyüklükler de görünsün: log(1 + m/ε) / log(1 + max/ε), ε = max/100.
      return (m: number) => (Math.log1p((100 * m) / max) / Math.log1p(100)) * maxLength;
  }
}

/** w'ya dik, sağ elli birim taban: u × v = w. */
function basis(w: readonly [number, number, number]) {
  const ref = Math.abs(w[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0];
  let u: [number, number, number] = [
    w[1] * ref[2]! - w[2] * ref[1]!,
    w[2] * ref[0]! - w[0] * ref[2]!,
    w[0] * ref[1]! - w[1] * ref[0]!,
  ];
  const len = Math.hypot(...u);
  u = [u[0] / len, u[1] / len, u[2] / len];
  const v: [number, number, number] = [
    w[1] * u[2] - w[2] * u[1],
    w[2] * u[0] - w[0] * u[2],
    w[0] * u[1] - w[1] * u[0],
  ];
  return [u, v] as const;
}

function emptyInstances(scale: Scale): InstanceData {
  return {
    matrices: new Float32Array(),
    colors: null,
    count: 0,
    worldScale: scale,
    magnitude: null,
  };
}

/** viridis renk haritasının 11 duraklı sRGB örneği. */
const VIRIDIS = [
  [0.267, 0.005, 0.329],
  [0.283, 0.141, 0.458],
  [0.254, 0.265, 0.53],
  [0.207, 0.372, 0.553],
  [0.164, 0.471, 0.558],
  [0.128, 0.567, 0.551],
  [0.135, 0.659, 0.518],
  [0.267, 0.749, 0.441],
  [0.478, 0.821, 0.318],
  [0.741, 0.873, 0.15],
  [0.993, 0.906, 0.144],
] as const;

/** t ∈ [0, 1] → sRGB (0–1), duraklar arası doğrusal ara değer. */
function viridisSrgb(t: number): [number, number, number] {
  const x = Math.min(1, Math.max(0, t)) * (VIRIDIS.length - 1);
  const i = Math.min(VIRIDIS.length - 2, Math.floor(x));
  const f = x - i;
  const a = VIRIDIS[i]!;
  const b = VIRIDIS[i + 1]!;
  return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f];
}

/** Örnek renkleri doğrusal RGB'dir (three.js çalışma renk uzayı). */
export function viridis(t: number): [number, number, number] {
  const [r, g, b] = viridisSrgb(t);
  return [srgbToLinear(r), srgbToLinear(g), srgbToLinear(b)];
}

/** Arayüzdeki renk ölçeği şeridi için. */
export function viridisCss(t: number): string {
  return `rgb(${viridisSrgb(t)
    .map((c) => Math.round(255 * c))
    .join(' ')})`;
}

const srgbToLinear = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
