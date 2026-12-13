import { scaleBounds, UNIT_SCALE, type Bounds, type Scale } from '../core/bounds.ts';
import type { Axis, Entry, Vec3 } from '../core/classify.ts';
import { bind, toSource, type CompiledSource, type Params } from '../core/compile.ts';
import { frenetCurve } from '../core/frenetCurve.ts';
import { helmholtzSplit } from '../core/helmholtz.ts';
import { bindDual, toDualSource, type DualSource } from '../core/dual.ts';
import { sampleCurve, type Point3 } from './curve.ts';
import { vectorField, type FieldFn, type FieldOptions } from './field.ts';
import { biotSavart, numericJacobian, type Wire } from '../core/biotSavart.ts';
import { coulombPotential } from '../core/charges.ts';
import { contourLevels, mapContours, sliceMap } from './sliceMap.ts';
import { streamlineMesh } from './streamlines.ts';
import { zeroSet } from './contour.ts';
import { linkPart, mergePainted, triadParts } from './frameMesh.ts';
import { arrowMesh, emptyMesh, mergeMeshes, pointMesh, segmentMesh } from './markers.ts';
import { boris, flowPath, rk4Drift } from '../core/boris.ts';
import { withCurvatureColors, type CurvatureSpec } from './curvatureMap.ts';
import { withDistanceColors } from './heatGeodesic.ts';
import { EXPLICIT_INPUTS, explicitSurface } from './explicit.ts';
import { adaptiveExplicit } from './adaptiveExplicit.ts';
import { implicitSurfaceAdaptive, implicitSurface } from './implicit.ts';
import { parametricSurface } from './parametric.ts';
import { adaptiveParametric } from './adaptiveParametric.ts';
import type { MeshData } from './mesh.ts';
import { toDataSpace } from './space.ts';
import { tubeMesh } from './tube.ts';
import { sliceLic } from './lic.ts';
import { surfaceLic } from './surfaceLic.ts';

/**
 * Worker'a gönderilen iş: yalnızca düz veri (structured clone ile kopyalanır).
 * İfadeler derlenmiş JS kaynağı olarak gider; worker math.js yüklemez.
 */
/** Yüzey LIC: alan bileşenleri (x, y, z girdili), parametreleri ve log renk seçeneği. */
export interface FlowSpec {
  comps: Vec3<CompiledSource>;
  params: Params;
  log?: boolean;
}

export type MeshJob =
  | {
      kind: 'explicit';
      /** Kesit, kesişim, izdüşüm ekleri. */
      sections?: SectionOptions;
      /** Eğriliğe göre boyama (K, H, κ₁, κ₂). */
      curvature?: CurvatureSpec;
      /** Jeodezik uzaklık boyaması (ısı yöntemi): kaynak nokta. */
      distance?: { from: [number, number, number] };
      /** Yüzey LIC: dokulanan alan. */
      flow?: FlowSpec;
      axis: Axis;
      f: CompiledSource;
      bounds: Bounds;
      params: Params;
      resolution: number;
    }
  | {
      kind: 'implicit';
      /** Kesit, kesişim, izdüşüm ekleri. */
      sections?: SectionOptions;
      /** Eğriliğe göre boyama (K, H, κ₁, κ₂). */
      curvature?: CurvatureSpec;
      /** Jeodezik uzaklık boyaması (ısı yöntemi): kaynak nokta. */
      distance?: { from: [number, number, number] };
      f: CompiledSource;
      /** ∇f için otomatik türev kaynağı: kesin normaller. */
      df: DualSource;
      bounds: Bounds;
      params: Params;
      resolution: number;
    }
  | {
      kind: 'surface';
      /** Kesit, kesişim, izdüşüm ekleri. */
      sections?: SectionOptions;
      /** Eğriliğe göre boyama (K, H, κ₁, κ₂). */
      curvature?: CurvatureSpec;
      /** Jeodezik uzaklık boyaması (ısı yöntemi): kaynak nokta. */
      distance?: { from: [number, number, number] };
      /** Yüzey LIC: dokulanan alan. */
      flow?: FlowSpec;
      comps: Vec3<CompiledSource>;
      u: readonly [number, number];
      v: readonly [number, number];
      bounds: Bounds;
      params: Params;
      resolution: number;
    }
  | {
      /**
       * Koordinat çerçeveleri: 4 × 4'ler (satır düzeni), ana thread'de hesaplanmış. `axis`: eksen
       * oklarının boyu (veri birimi; sütun boyu 1 iken), `links`: ardışık başlangıçları birleştiren
       * bağlar (robot kolu).
       */
      kind: 'frame';
      ms: readonly (readonly number[])[];
      axis: number;
      links: boolean;
      bounds: Bounds;
      scale: Scale;
    }
  | {
      /** Nokta, ok ya da doğru parçası; uçlar ana thread'de çözülmüş koordinatlardır. */
      kind: 'marker';
      shape: MarkerShape;
      a: Point3;
      b: Point3;
      bounds: Bounds;
      scale: Scale;
    }
  | {
      kind: 'field';
      comps: Vec3<CompiledSource>;
      /** Jacobian için türev kaynakları (dilim haritası ya da curl okları gerektiğinde). */
      jacobian?: Vec3<DualSource>;
      /** charges alanında potansiyel V ve gradyanı (eşpotansiyeller için). */
      potential?: { f: CompiledSource; df: DualSource };
      /** Biot–Savart telleri: alan sembolik değil, bunlardan sayısal hesaplanır. */
      wires?: Wire[];
      bounds: Bounds;
      scale: Scale;
      params: Params;
      options: FieldOptions;
    }
  | {
      /** Yüklü parçacık: Boris itici ile yörünge (dünya koordinatında tüp). */
      kind: 'particle';
      /** flow: x′ = E(x) yörüngesi (RK4); yoksa Lorentz kuvveti (Boris). */
      mode?: 'flow';
      e: FieldSpec | null;
      b: FieldSpec | null;
      x0: Point3;
      v0: Point3;
      k: number;
      T: number;
      steps: number;
      bounds: Bounds;
      scale: Scale;
      params: Params;
    }
  | {
      /** frenet(κ, τ): Frenet–Serret ile eğri (s aralığında; başlangıç orijin, T = x̂). */
      kind: 'frenet';
      kappa: CompiledSource;
      tau: CompiledSource;
      s: readonly [number, number];
      steps: number;
      bounds: Bounds;
      scale: Scale;
      params: Params;
    }
  | {
      kind: 'curve';
      /** Kesit, kesişim, izdüşüm ekleri. */
      sections?: SectionOptions;
      comps: Vec3<CompiledSource>;
      t: readonly [number, number];
      bounds: Bounds;
      /** Tüp ekranda yuvarlak görünsün diye dünya ölçeği (bkz. displayScale). */
      scale: Scale;
      params: Params;
    };

export const EXPLICIT_RESOLUTION = 128;
/** Kenar başına düğüm; 64³ ≈ 262 bin değerlendirme. */
export const IMPLICIT_RESOLUTION = 64;
/** Kaydırıcı sürüklenirken kullanılan kaba çözünürlükler (bırakınca tam çözünürlük gelir). */
export const DRAFT_EXPLICIT_RESOLUTION = 48;
export const DRAFT_IMPLICIT_RESOLUTION = 32;
/** Parametrik yüzey: u ve v yönünde düğüm sayısı. */
export const SURFACE_RESOLUTION = 128;
export const DRAFT_SURFACE_RESOLUTION = 40;
/** Eğrilerin varsayılan parametre aralığı. */
export const DEFAULT_T_RANGE = [0, 2 * Math.PI] as const;
/**
 * Parametrik yüzeylerin varsayılan aralıkları: standart küre (cos u sin v, sin u sin v, cos v).
 * v ∈ [0, 2π] küreyi iki kez kaplar; üst üste binen katmanlar benekli görünebilir.
 */
export const DEFAULT_U_RANGE = [0, 2 * Math.PI] as const;
export const DEFAULT_V_RANGE = [0, Math.PI] as const;

/**
 * Yüzey/eğri ekleri: düzlemle kesit çizgisi (ve düzlemin kendisi), başka bir yüzeyle
 * kesişim eğrisi (onun örtük fonksiyonu G = 0), koordinat düzlemlerine izdüşüm (gölge).
 */
export interface SectionOptions {
  slice?: { axis: Axis; at: number; plane: boolean };
  /** Kesişilen yüzeyin örtük fonksiyonu G(x, y, z) (açık yüzeyde z − f(x, y)). */
  intersect?: CompiledSource;
  /** İzdüşüm düzlemlerinin normal eksenleri: 'z' → xy düzlemi (kutunun tabanı). */
  projection?: Axis[];
  /** Çizgi tüpleri ekranda yuvarlak olsun diye dünya ölçeği. */
  scale: Scale;
}

/** Worker'a giden alan tanımı: sembolik bileşenler ya da Biot–Savart telleri. */
export type FieldSpec = { comps: Vec3<CompiledSource> } | { wires: Wire[] };

/** Parçacık adım sayısı (tam / kaba). */
export const PARTICLE_STEPS = 4000;
export const DRAFT_PARTICLE_STEPS = 1000;
/** frenet(κ, τ): RK4 adımı (s aralığı başına). */
export const FRENET_STEPS = 4000;
/** Tüpte en çok bu kadar nokta (yörünge seyreltilir). */
const PARTICLE_TUBE_POINTS = 3000;

/** Girdinin türüne göre ek seçenekler (aralıklar, eksen ölçeği). */
export interface JobOptions {
  t?: readonly [number, number];
  u?: readonly [number, number];
  v?: readonly [number, number];
  scale?: Scale;
  field?: FieldOptions;
  /** Biot–Savart alanının telleri (çözümlemede örneklenmiş). */
  wires?: Wire[];
}

export const DEFAULT_FIELD_OPTIONS: FieldOptions = {
  scale: 'linear',
  density: 8,
  colorByMagnitude: true,
  slice: null,
  arrows: true,
  stream: null,
  map: null,
  curlArrows: false,
  equipotential: null,
};
/** Tüp yarıçapı, görüntü kutusunun en uzun kenarına oranla. */
const TUBE_RADIUS = 0.006;
/** Nokta ve ok boyutları, kutu boyuna oranla (dünya koordinatında). */
const POINT_RADIUS = 0.012;
const ARROW_HEAD_LENGTH = 0.045;
const ARROW_HEAD_RADIUS = 0.016;

export type MarkerShape = 'point' | 'vector' | 'segment';

/** Nokta (yalnızca a), a → b ok ya da a–b doğru parçası işi. */
export function markerJob(
  shape: MarkerShape,
  a: Point3,
  b: Point3,
  bounds: Bounds,
  scale: Scale = UNIT_SCALE,
): MeshJob {
  return { kind: 'marker', shape, a, b, bounds, scale };
}

/** Ana thread'de: girdiden iş tanımı. Henüz çizilmeyen türler için null. */
export function jobFromEntry(
  entry: Entry,
  bounds: Bounds,
  params: Params,
  options: JobOptions = {},
): MeshJob | null {
  const {
    t = DEFAULT_T_RANGE,
    u = DEFAULT_U_RANGE,
    v = DEFAULT_V_RANGE,
    scale = UNIT_SCALE,
    field = DEFAULT_FIELD_OPTIONS,
  } = options;
  switch (entry.kind) {
    case 'explicit':
      return {
        kind: 'explicit',
        axis: entry.axis,
        f: toSource(entry.expr, EXPLICIT_INPUTS[entry.axis]),
        bounds,
        params,
        resolution: EXPLICIT_RESOLUTION,
      };
    case 'implicit':
      return {
        kind: 'implicit',
        f: toSource(entry.expr, ['x', 'y', 'z']),
        df: toDualSource(entry.expr, ['x', 'y', 'z'], ['x', 'y', 'z'], 1),
        bounds,
        params,
        resolution: IMPLICIT_RESOLUTION,
      };
    case 'surface':
      return {
        kind: 'surface',
        comps: entry.comps.map((c) => toSource(c, ['u', 'v'])) as Vec3<CompiledSource>,
        u,
        v,
        bounds,
        params,
        resolution: SURFACE_RESOLUTION,
      };
    case 'curve':
      return {
        kind: 'curve',
        comps: entry.comps.map((c) => toSource(c, ['t'])) as Vec3<CompiledSource>,
        t,
        bounds,
        scale,
        params,
      };
    case 'field':
      if (entry.wires && !options.wires) return null;
      return {
        kind: 'field',
        comps: entry.comps.map((c) => toSource(c, ['x', 'y', 'z'])) as Vec3<CompiledSource>,
        ...(options.wires ? { wires: options.wires } : {}),
        ...(field.equipotential && entry.sources
          ? {
              potential: {
                f: toSource(coulombPotential(entry.sources), ['x', 'y', 'z']),
                df: toDualSource(
                  coulombPotential(entry.sources),
                  ['x', 'y', 'z'],
                  ['x', 'y', 'z'],
                  1,
                ),
              },
            }
          : {}),
        ...(!entry.wires &&
        (field.curlArrows ||
          (field.map && field.map.quantity !== 'magnitude' && field.map.quantity !== 'lic'))
          ? {
              jacobian: entry.comps.map((c) =>
                toDualSource(c, ['x', 'y', 'z'], ['x', 'y', 'z'], 1),
              ) as Vec3<DualSource>,
            }
          : {}),
        bounds,
        scale,
        params,
        options: field,
      };
    default:
      return null;
  }
}

/** Aynı işin kaba çözünürlüklü hali (eğriler zaten ucuz; değişmez). */
export function draftJob(job: MeshJob): MeshJob {
  switch (job.kind) {
    case 'explicit':
      return { ...job, resolution: Math.min(job.resolution, DRAFT_EXPLICIT_RESOLUTION) };
    case 'implicit':
      return { ...job, resolution: Math.min(job.resolution, DRAFT_IMPLICIT_RESOLUTION) };
    case 'marker':
    case 'frame':
      return job;
    case 'surface':
      return { ...job, resolution: Math.min(job.resolution, DRAFT_SURFACE_RESOLUTION) };
    case 'curve':
    case 'field':
      return job;
    case 'particle':
    case 'frenet':
      return { ...job, steps: Math.min(job.steps, DRAFT_PARTICLE_STEPS) };
  }
}

/** Worker'da (ya da testte): işi çalıştırıp ağı üretir; varsa kesit/kesişim/izdüşüm ekleri. */
export function runJob(job: MeshJob): MeshData {
  let mesh = buildMesh(job);
  if ('curvature' in job && job.curvature)
    mesh = withCurvatureColors(mesh, job.curvature, job.params, job.bounds);
  if ('distance' in job && job.distance) mesh = withDistanceColors(mesh, job.distance.from);
  if ((job.kind === 'surface' || job.kind === 'explicit') && job.flow) mesh = withFlow(job, mesh);
  return 'sections' in job && job.sections
    ? addSections(mesh, job.bounds, job.sections, 'params' in job ? job.params : {})
    : mesh;
}

function buildMesh(job: MeshJob): MeshData {
  const p = 'params' in job ? job.params : {};
  switch (job.kind) {
    case 'explicit': {
      const f = bind(job.f, p);
      // Tam çözünürlükte quadtree (inceltme + süreksizlik kırma); taslakta yoğun ızgara
      if (job.resolution >= EXPLICIT_RESOLUTION) {
        // eslint-disable-next-line @typescript-eslint/no-unused-vars
        const { adaptive, ...mesh } = adaptiveExplicit((a, b) => f(a, b), job.axis, job.bounds);
        return mesh;
      }
      return explicitSurface((a, b) => f(a, b), job.axis, job.bounds, job.resolution);
    }
    case 'implicit': {
      const f = bind(job.f, p);
      const df = bindDual(job.df, p);
      // Tam çözünürlükte seyrek ince ızgara (etkin ~200³); taslakta ve ısı yönteminde
      // (çok tepe noktası Poisson çözümünü yavaşlatır) yoğun ızgara.
      if (job.resolution >= IMPLICIT_RESOLUTION && !job.distance) {
        // eslint-disable-next-line @typescript-eslint/no-unused-vars
        const { adaptive, ...mesh } = implicitSurfaceAdaptive(
          (x, y, z) => f(x, y, z),
          job.bounds,
          {},
          df,
        );
        return mesh;
      }
      return implicitSurface((x, y, z) => f(x, y, z), job.bounds, job.resolution, df);
    }
    case 'frame': {
      const k = job.scale;
      const { x, y, z } = scaleBounds(job.bounds, k);
      const span = Math.max(x[1] - x[0], y[1] - y[0], z[1] - z[0]);
      // Çok çerçevede (robot) oklar biraz incelir
      const thin = job.ms.length > 1 ? 0.7 : 1;
      const parts: MeshData[] = [];
      job.ms.forEach((m, i) => {
        parts.push(...triadParts(m, job.axis, span, k, thin));
        if (job.links && i > 0) parts.push(linkPart(job.ms[i - 1]!, m, span, k));
      });
      return toDataSpace(mergePainted(parts), k);
    }
    case 'marker': {
      // Dünya koordinatında kur (eksen ölçeği uygulanmış): küre küre, ok yuvarlak kalsın.
      const k = job.scale;
      const a: Point3 = [job.a[0] * k[0], job.a[1] * k[1], job.a[2] * k[2]];
      const b: Point3 = [job.b[0] * k[0], job.b[1] * k[1], job.b[2] * k[2]];
      const { x, y, z } = scaleBounds(job.bounds, k);
      const span = Math.max(x[1] - x[0], y[1] - y[0], z[1] - z[0]);
      const mesh =
        job.shape === 'point'
          ? pointMesh(a, span * POINT_RADIUS)
          : job.shape === 'vector'
            ? arrowMesh(a, b, {
                shaft: span * TUBE_RADIUS,
                headLength: span * ARROW_HEAD_LENGTH,
                headRadius: span * ARROW_HEAD_RADIUS,
              })
            : segmentMesh(a, b, span * TUBE_RADIUS);
      return toDataSpace(mesh, k);
    }
    case 'surface': {
      const [fx, fy, fz] = job.comps.map((c) => bind(c, p)) as Vec3<ReturnType<typeof bind>>;
      const n = job.resolution;
      // Tam çözünürlükte quadtree (dikiş ve kutup birleşimiyle); taslakta yoğun ızgara.
      // Eğrilik boyaması (∫∫K dA: düzgün ızgarada periyodik yamuk kuralı çok doğru) ve
      // jeodezik uzaklık (ısı yöntemi) düzenli ağda kalır.
      if (n >= SURFACE_RESOLUTION && !job.distance && !job.curvature) {
        // eslint-disable-next-line @typescript-eslint/no-unused-vars
        const { adaptive, ...mesh } = adaptiveParametric(
          (u, v) => [fx(u, v), fy(u, v), fz(u, v)],
          job.u,
          job.v,
          job.bounds,
        );
        return mesh;
      }
      return parametricSurface(
        (u, v) => [fx(u, v), fy(u, v), fz(u, v)],
        job.u,
        job.v,
        job.bounds,
        n,
        n,
      );
    }
    case 'field': {
      const base: FieldFn = job.wires ? biotSavart(job.wires) : compiledField(job.comps, p);
      // Helmholtz: alanın yerine seçilen parça; türevler (div/curl haritası) sayısal
      const part = job.options.helmholtz;
      const f: FieldFn = part ? helmholtzSplit(base, job.bounds)[part] : base;
      const mesh: MeshData = vectorField(f, job.bounds, job.scale, job.options);
      const stream = job.options.stream;
      if (stream && stream.seeds.length > 0) {
        const lines = streamlineMesh(f, job.bounds, job.scale, {
          seeds: stream.seeds,
          ...(stream.sinks ? { sinks: stream.sinks, sinkRadius: stream.sinkRadius ?? 0 } : {}),
          colorBySpeed: job.options.colorByMagnitude,
        });
        const { speedRange, ...extra } = lines;
        mesh.extras = [{ ...extra, role: 'stream', ...(speedRange ? { range: speedRange } : {}) }];
      }
      const extras = mesh.extras ?? [];
      // Jacobian: sembolik alanda otomatik türev, Biot–Savart'ta merkezi fark.
      const b = job.bounds;
      const h = 1e-4 * Math.max(b.x[1] - b.x[0], b.y[1] - b.y[0], b.z[1] - b.z[0]);
      const jac =
        job.jacobian && !part
          ? jacobianOf(job.jacobian, p)
          : job.wires || part
            ? (numericJacobian(f, h) as (x: number, y: number, z: number) => Mat3)
            : undefined;
      const curl =
        jac &&
        ((x: number, y: number, z: number): [number, number, number] => {
          const J = jac(x, y, z);
          return [J[2][1] - J[1][2], J[0][2] - J[2][0], J[1][0] - J[0][1]];
        });
      if (job.options.curlArrows && curl) {
        const curlField: FieldFn = (x, y, z, out) => out.set(curl(x, y, z));
        extras.push({
          ...vectorField(curlField, job.bounds, job.scale, {
            ...job.options,
            arrows: true,
            colorByMagnitude: false,
          }),
          color: CURL_ARROW_COLOR,
          role: 'curl',
        });
      }
      const map = job.options.map;
      if (map?.quantity === 'lic') {
        extras.push({
          ...sliceLic(f, map.axis, map.at, job.bounds, 256, map.log === true),
          role: 'map',
        });
      } else if (map) {
        const out = new Float64Array(3);
        const g =
          map.quantity === 'magnitude'
            ? (x: number, y: number, z: number) => (
                f(x, y, z, out),
                Math.hypot(out[0]!, out[1]!, out[2]!)
              )
            : map.quantity === 'div' && jac
              ? (x: number, y: number, z: number) => {
                  const J = jac(x, y, z);
                  return J[0][0] + J[1][1] + J[2][2];
                }
              : curl
                ? (x: number, y: number, z: number) => Math.hypot(...curl(x, y, z))
                : null;
        if (g) {
          const { values, ...plane } = sliceMap(
            g,
            map.axis,
            map.at,
            job.bounds,
            map.quantity === 'div' ? 'diverging' : 'sequential',
          );
          const contours = map.contours && plane.range ? contourLevels(plane.range) : null;
          extras.push({
            ...plane,
            role: 'map',
            ...(contours?.step ? { contourStep: contours.step } : {}),
          });
          if (contours?.levels.length) {
            const k = job.scale;
            const world = scaleBounds(job.bounds, k);
            const span = Math.max(
              world.x[1] - world.x[0],
              world.y[1] - world.y[0],
              world.z[1] - world.z[0],
            );
            const lines = mapContours(plane, values, contours.levels).map((l) =>
              l.map((q) => [q[0] * k[0], q[1] * k[1], q[2] * k[2]] as Point3),
            );
            if (lines.length)
              extras.push({
                ...toDataSpace(tubeMesh(lines, span * CONTOUR_RADIUS, 6), k),
                color: MAP_CONTOUR_COLOR,
                role: 'map',
              });
          }
        }
      }
      const eq = job.options.equipotential;
      if (eq && job.potential) {
        const V = bind(job.potential.f, p);
        const dV = bindDual(job.potential.df, p);
        for (const c of eq.levels) {
          const surface = implicitSurface(
            (x, y, z) => V(x, y, z) - c,
            job.bounds,
            EQUIPOTENTIAL_RESOLUTION,
            (x, y, z, out) => dV(x, y, z, out) - c,
          );
          extras.push({
            ...surface,
            role: 'equipotential',
            color: c > 0 ? '#d55e00' : '#0072b2',
            opacity: 0.3,
          });
        }
      }
      if (extras.length) mesh.extras = extras;
      return mesh;
    }
    case 'particle': {
      const E = job.e && fieldOf(job.e, p);
      const B = job.b && fieldOf(job.b, p);
      const flow = job.mode === 'flow' && E;
      const traj = flow
        ? {
            points: flowPath(E, job.x0, job.T, job.steps),
            steps: job.steps,
            ke0: 0,
            ke1: 0,
            work: 0,
            drift: 0,
          }
        : boris(E, B, job.x0, job.v0, job.k, job.T, job.steps);
      const rk4 = flow ? 0 : rk4Drift(E, B, job.x0, job.v0, job.k, job.T, job.steps);
      const [kx, ky, kz] = job.scale;
      const world = scaleBounds(job.bounds, job.scale);
      const span = Math.max(
        world.x[1] - world.x[0],
        world.y[1] - world.y[0],
        world.z[1] - world.z[0],
      );
      const count = traj.points.length / 3;
      const stride = Math.max(1, Math.ceil(count / PARTICLE_TUBE_POINTS));
      const pts: Point3[] = [];
      for (let i = 0; i < count; i += stride) {
        pts.push([
          traj.points[3 * i]! * kx,
          traj.points[3 * i + 1]! * ky,
          traj.points[3 * i + 2]! * kz,
        ]);
      }
      const last = traj.points.slice(-3);
      const endPoint: Point3 = [last[0]! * kx, last[1]! * ky, last[2]! * kz];
      if (stride > 1) pts.push(endPoint);
      const parts = [pointMesh(endPoint, span * POINT_RADIUS * 1.2)];
      if (pts.length >= 2) parts.unshift(tubeMesh([pts], span * TUBE_RADIUS * 0.8));
      const mesh: MeshData = toDataSpace(mergeMeshes(parts), job.scale);
      if (flow) return mesh;
      mesh.particle = {
        ke0: traj.ke0,
        ke1: traj.ke1,
        work: traj.work,
        drift: traj.drift,
        rk4,
        stopped: traj.steps < job.steps,
      };
      return mesh;
    }
    case 'frenet': {
      const kappa = bind(job.kappa, p);
      const tau = bind(job.tau, p);
      const [s0, s1] = job.s;
      const c = frenetCurve(kappa, tau, s0, s1, job.steps);
      if (!c) return emptyMesh();
      const [kx, ky, kz] = job.scale;
      const world = scaleBounds(job.bounds, job.scale);
      const span = Math.max(
        world.x[1] - world.x[0],
        world.y[1] - world.y[0],
        world.z[1] - world.z[0],
      );
      const pts = c.points.map((q): Point3 => [q[0] * kx, q[1] * ky, q[2] * kz]);
      const mesh = toDataSpace(
        mergeMeshes([tubeMesh([pts], span * TUBE_RADIUS), pointMesh(pts[0]!, span * POINT_RADIUS)]),
        job.scale,
      );
      const h = (s1 - s0) / job.steps;
      mesh.frenet = {
        length: (c.points.length - 1) * h,
        requested: s1 - s0,
        start: s0,
        gap: c.gap,
        drift: c.drift,
      };
      return mesh;
    }
    case 'curve': {
      const [fx, fy, fz] = job.comps.map((c) => bind(c, p)) as Vec3<ReturnType<typeof bind>>;
      const [kx, ky, kz] = job.scale;
      // Eğri dünya (ekran) koordinatında örneklenir ve tüp orada kurulur: eksenler farklı
      // ölçeklense de tüp kesiti ekranda yuvarlak, örnekleme sıklığı ekrana göre olur.
      const world = scaleBounds(job.bounds, job.scale);
      const pieces = sampleCurve((t) => [fx(t) * kx, fy(t) * ky, fz(t) * kz], ...job.t, world);
      const { x, y, z } = world;
      const span = Math.max(x[1] - x[0], y[1] - y[0], z[1] - z[0]);
      return toDataSpace(tubeMesh(pieces, span * TUBE_RADIUS), job.scale);
    }
  }
}

/** Eşpotansiyel yüzeylerin çözünürlüğü (kenar başına): birkaç düzey birlikte çizilir. */
const EQUIPOTENTIAL_RESOLUTION = 48;

/** Ayrı curl F ok katmanının rengi (Okabe–Ito kırmızımsı mor). */
export const CURL_ARROW_COLOR = '#cc79a7';

type Mat3 = [[number, number, number], [number, number, number], [number, number, number]];

/** Türev kaynaklarından Jacobian: J[i][j] = ∂Fᵢ/∂xⱼ. */
function jacobianOf(src: Vec3<DualSource>, p: Params) {
  const ds = src.map((s) => bindDual(s, p));
  const out = new Float64Array(4);
  return (x: number, y: number, z: number): Mat3 =>
    ds.map((d) => {
      d(x, y, z, out);
      return [out[1]!, out[2]!, out[3]!];
    }) as Mat3;
}

/** Derlenmiş bileşenlerden alan fonksiyonu. */
/**
 * Yüzey LIC: ağ parametre ızgarasında (taslakta 128², tamda 256²) yeniden kurulur; ızgara
 * çizgileri gibi ekler korunur.
 */
function withFlow(
  job: Extract<MeshJob, { kind: 'surface' | 'explicit' }>,
  mesh: MeshData,
): MeshData {
  const flow = job.flow!;
  const field = compiledField(flow.comps, flow.params);
  const n = job.resolution < SURFACE_RESOLUTION ? 128 : 256;
  const log = flow.log === true;
  let lic: MeshData;
  if (job.kind === 'surface') {
    const [fx, fy, fz] = job.comps.map((c) => bind(c, job.params)) as Vec3<ReturnType<typeof bind>>;
    lic = surfaceLic(
      (u, v) => [fx(u, v), fy(u, v), fz(u, v)],
      job.u,
      job.v,
      field,
      job.bounds,
      n,
      log,
    );
  } else {
    const f = bind(job.f, job.params);
    const [ia, ib] = EXPLICIT_INPUTS[job.axis];
    const at = { x: 0, y: 1, z: 2 } as const;
    lic = surfaceLic(
      (a, b) => {
        const p: [number, number, number] = [0, 0, 0];
        p[at[ia]] = a;
        p[at[ib]] = b;
        p[at[job.axis]] = f(a, b);
        return p;
      },
      job.bounds[ia],
      job.bounds[ib],
      field,
      job.bounds,
      n,
      log,
    );
    // Açık yüzeyin ızgara çizgileri konumdan çizilir; params gerekmez
    delete lic.params;
  }
  return { ...lic, ...(mesh.extras ? { extras: mesh.extras } : {}) };
}

function compiledField(comps: Vec3<CompiledSource>, p: Params): FieldFn {
  const [fx, fy, fz] = comps.map((c) => bind(c, p)) as Vec3<ReturnType<typeof bind>>;
  return (x, y, z, out) => {
    out[0] = fx(x, y, z);
    out[1] = fy(x, y, z);
    out[2] = fz(x, y, z);
  };
}

/** Alan tanımından değerlendirici. */
function fieldOf(spec: FieldSpec, p: Params): FieldFn {
  return 'wires' in spec ? biotSavart(spec.wires) : compiledField(spec.comps, p);
}

const AXIS_INDEX = { x: 0, y: 1, z: 2 } as const;
/** Kesit ve kesişim tüplerinin yarıçapı, kutu boyuna oranla. */
const SECTION_RADIUS = 0.008;
/** Dilim haritası konturları: ince, koyu (renk haritasının her tonunda okunur). */
const CONTOUR_RADIUS = 0.003;
const MAP_CONTOUR_COLOR = '#1a1a1a';
export const SECTION_COLORS = { slice: '#f0e442', intersection: '#d55e00', projection: '#888888' };

/** Ana ağa ek katmanlar (veri koordinatında). */
function addSections(mesh: MeshData, bounds: Bounds, s: SectionOptions, p: Params): MeshData {
  const extras = [...(mesh.extras ?? [])];
  const world = scaleBounds(bounds, s.scale);
  const span = Math.max(world.x[1] - world.x[0], world.y[1] - world.y[0], world.z[1] - world.z[0]);
  const count = mesh.positions.length / 3;
  const tubes = (lines: Point3[][], color: string, role: MeshData['role']) => {
    if (!lines.length) return;
    const k = s.scale;
    const w = lines.map((l) => l.map((q) => [q[0] * k[0], q[1] * k[1], q[2] * k[2]] as Point3));
    // Yüzeylerin içine yarı gömülü kalır: kalın tüp ki seçilsin
    extras.push({ ...toDataSpace(tubeMesh(w, span * SECTION_RADIUS, 8), k), color, role });
  };

  if (s.slice && count > 0) {
    const i = AXIS_INDEX[s.slice.axis];
    const values = new Float64Array(count);
    for (let v = 0; v < count; v++) values[v] = mesh.positions[3 * v + i]! - s.slice.at;
    tubes(zeroSet(mesh, values), SECTION_COLORS.slice, 'section');
    if (s.slice.plane) extras.push(slicePlane(s.slice.axis, s.slice.at, bounds));
  }
  if (s.intersect && count > 0) {
    const G = bind(s.intersect, p);
    const values = new Float64Array(count);
    for (let v = 0; v < count; v++) {
      values[v] = G(mesh.positions[3 * v]!, mesh.positions[3 * v + 1]!, mesh.positions[3 * v + 2]!);
    }
    tubes(zeroSet(mesh, values), SECTION_COLORS.intersection, 'intersection');
  }
  for (const axis of s.projection ?? []) {
    if (count === 0) continue;
    // Kutunun tabanına (eksenin alt sınırına) yassı kopya: gölge gibi
    const i = AXIS_INDEX[axis];
    const positions = Float32Array.from(mesh.positions);
    const at = bounds[axis][0] + 1e-3 * (bounds[axis][1] - bounds[axis][0]);
    for (let v = 0; v < count; v++) positions[3 * v + i] = at;
    const normals = new Float32Array(mesh.normals.length);
    for (let v = 0; v < count; v++) normals[3 * v + i] = 1;
    extras.push({
      positions,
      normals,
      indices: Uint32Array.from(mesh.indices),
      color: SECTION_COLORS.projection,
      opacity: 0.35,
      role: 'projection',
    });
  }
  return extras.length ? { ...mesh, extras } : mesh;
}

/** Kesit düzlemi: kutunun içinde yarı saydam kare. */
function slicePlane(axis: Axis, at: number, b: Bounds): MeshData {
  const i = AXIS_INDEX[axis];
  const [a1, a2] = ([0, 1, 2] as const).filter((j) => j !== i);
  const names = ['x', 'y', 'z'] as const;
  const corner = (u: 0 | 1, v: 0 | 1) => {
    const q = [0, 0, 0];
    q[i] = at;
    q[a1!] = b[names[a1!]][u];
    q[a2!] = b[names[a2!]][v];
    return q;
  };
  const normal = [0, 0, 0];
  normal[i] = 1;
  return {
    positions: Float32Array.from([
      ...corner(0, 0),
      ...corner(1, 0),
      ...corner(1, 1),
      ...corner(0, 1),
    ]),
    normals: Float32Array.from([...normal, ...normal, ...normal, ...normal]),
    indices: Uint32Array.from([0, 1, 2, 0, 2, 3]),
    color: SECTION_COLORS.projection,
    opacity: 0.18,
    role: 'section',
  };
}
