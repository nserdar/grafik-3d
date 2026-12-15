import { cancelFrame, requestFrame } from '../scene/frames.ts';
import {
  BufferAttribute,
  BufferGeometry,
  DataTexture,
  FloatType,
  GLSL3,
  HalfFloatType,
  LineSegments,
  Mesh,
  NearestFilter,
  OrthographicCamera,
  PlaneGeometry,
  RawShaderMaterial,
  RGBAFormat,
  Scene,
  Vector3,
  WebGLRenderTarget,
} from 'three';
import type { Bounds } from '../core/bounds.ts';
import type { Entry } from '../core/classify.ts';
import { GLSL_MAX_PARAMS, toGlsl } from '../core/glsl.ts';
import { DRAW_FRAGMENT, drawVertex, QUAD_VERTEX, simFragment } from '../scene/particleShaders.ts';
import type { SceneView } from '../scene/SceneView.ts';
import { entryOf, evaluateConstant, resolveObjects } from './analyze.ts';
import { fieldFunction } from './flux.ts';
import { useObjects } from './objects.ts';
import { useSettings } from './settings.ts';

/** Ortalama ömür (sn), iz uzunluğu (sn cinsinden hız × süre), en uzun kare adımı. */
const LIFE = 3;
const TAIL = 0.4;
const MAX_DT = 1 / 20;
/** Hız ölçeği: |F|'nin %95'lik değerinde parçacık saniyede kutu boyunun bu kadarını gider. */
const TRAVEL = 0.15;

/** Alan satırının GPU'ya çevrilebilir hali; çevrilemezse neden. */
export type GpuField =
  { ok: true; bodies: string[]; params: string[] } | { ok: false; reason: 'wires' | 'unsupported' };

export function gpuField(entry: Entry): GpuField {
  if (entry.kind !== 'field') return { ok: false, reason: 'unsupported' };
  if (entry.wires) return { ok: false, reason: 'wires' };
  try {
    const g = toGlsl(entry.comps, ['x', 'y', 'z']);
    return { ok: true, bodies: g.bodies, params: g.params };
  } catch {
    return { ok: false, reason: 'unsupported' };
  }
}

/** Hız ölçeği için |F|'nin %95'lik değeri (ızgara örneği; düzlem kısıtında düzlemde). */
export function typicalSpeed(
  f: (x: number, y: number, z: number, out: Float64Array) => void,
  bounds: Bounds,
  mask: readonly [number, number, number],
  plane: { axis: number; at: number } | null,
  n = 10,
): number {
  const out = new Float64Array(3);
  const speeds: number[] = [];
  const axes = ['x', 'y', 'z'] as const;
  const at = (a: number, i: number) =>
    plane?.axis === a
      ? plane.at
      : bounds[axes[a]!][0] + ((i + 0.5) / n) * (bounds[axes[a]!][1] - bounds[axes[a]!][0]);
  for (let i = 0; i < n; i++)
    for (let j = 0; j < n; j++)
      for (let k = 0; k < (plane ? 1 : n); k++) {
        const ijk = plane ? [i, j, j] : [i, j, k];
        // Düzlemde iki serbest eksen i, j ile taranır
        let free = 0;
        const p = [0, 1, 2].map((a) => (plane?.axis === a ? at(a, 0) : at(a, ijk[free++]!)));
        out.fill(NaN);
        f(p[0]!, p[1]!, p[2]!, out);
        const s = Math.hypot(out[0]! * mask[0], out[1]! * mask[1], out[2]! * mask[2]);
        if (Number.isFinite(s)) speeds.push(s);
      }
  if (speeds.length === 0) return 0;
  speeds.sort((a, b) => a - b);
  return speeds[Math.floor(0.95 * (speeds.length - 1))]!;
}

interface Sim {
  key: string;
  size: number;
  targets: [WebGLRenderTarget, WebGLRenderTarget];
  current: 0 | 1;
  /** İlk adımda okunacak başlangıç durumu. */
  seed: DataTexture | null;
  simScene: Scene;
  simMaterial: RawShaderMaterial;
  lines: LineSegments;
  drawMaterial: RawShaderMaterial;
}

/**
 * GPU parçacık adveksiyonu: alanı GLSL'e çevrilebilen ve parçacıkları açık alan satırları
 * için durum dokusunda RK2 benzetimi ve iz çizgisi çizimi. Kare döngüsü yalnızca en az bir
 * benzetim varken ve hareket azaltma tercihi yokken çalışır.
 */
export class ParticleSync {
  private readonly sims = new Map<string, Sim>();
  private readonly unsubscribers: (() => void)[];
  private readonly camera = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private readonly quad = new PlaneGeometry(2, 2);
  private frame = 0;
  private last = 0;
  private time = 0;
  private readonly reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  private readonly floatType: typeof FloatType | typeof HalfFloatType;

  constructor(private readonly view: SceneView) {
    this.floatType = view.renderer.extensions.has('EXT_color_buffer_float')
      ? FloatType
      : HalfFloatType;
    this.unsubscribers = [
      useObjects.subscribe((s, prev) => {
        if (s.objects !== prev.objects) this.sync();
      }),
      useSettings.subscribe((s, prev) => {
        if (s.bounds !== prev.bounds || s.equalScale !== prev.equalScale) this.sync();
      }),
    ];
    this.sync();
  }

  dispose() {
    cancelFrame(this.frame);
    this.unsubscribers.forEach((u) => u());
    for (const id of [...this.sims.keys()]) this.remove(id);
    this.quad.dispose();
  }

  sync() {
    const { objects } = useObjects.getState();
    const resolution = resolveObjects(objects);
    const bounds = this.view.getBounds();
    const scale = this.view.getScale();
    const seen = new Set<string>();
    for (const obj of objects) {
      const settings = obj.field.particles;
      if (!obj.visible || !settings) continue;
      const entry = entryOf(obj, resolution);
      const gpu = gpuField(entry);
      const field = fieldFunction(entry, resolution.values);
      if (!gpu.ok || !field) continue;
      // Dilim seçiliyse parçacıklar o düzlemde kalır
      const axis = ['x', 'y', 'z'].indexOf(obj.field.slice);
      const at = axis >= 0 ? evaluateConstant(obj.field.sliceAt, resolution.values) : 0;
      if (!Number.isFinite(at)) continue;
      const mask: [number, number, number] = [1, 1, 1];
      if (axis >= 0) mask[axis] = 0;
      const plane = axis >= 0 ? { axis, at } : null;
      const fmax = typicalSpeed(field.f, bounds, mask, plane);
      if (!(fmax > 0)) continue;
      seen.add(obj.id);
      const size = Math.round(Math.sqrt(settings.count));
      const key = `${gpu.bodies.join(';')}|${size}`;
      let sim = this.sims.get(obj.id);
      if (sim && sim.key !== key) {
        this.remove(obj.id);
        sim = undefined;
      }
      sim ??= this.create(obj.id, key, size, gpu.bodies, bounds);
      const span = Math.max(
        bounds.x[1] - bounds.x[0],
        bounds.y[1] - bounds.y[0],
        bounds.z[1] - bounds.z[0],
      );
      const k = (TRAVEL * span * settings.speed) / fmax;
      const p = new Array<number>(GLSL_MAX_PARAMS).fill(0);
      gpu.params.forEach((name, i) => (p[i] = resolution.values[name] ?? 0));
      const lo = new Vector3(bounds.x[0], bounds.y[0], bounds.z[0]);
      const hi = new Vector3(bounds.x[1], bounds.y[1], bounds.z[1]);
      const m = new Vector3(...mask);
      for (const mat of [sim.simMaterial, sim.drawMaterial]) {
        const u = mat.uniforms;
        u.u_p!.value = p;
        u.u_mask!.value = m;
        u.u_k!.value = k;
        u.u_life!.value = LIFE;
      }
      const su = sim.simMaterial.uniforms;
      su.u_min!.value = lo;
      su.u_max!.value = hi;
      su.u_axis!.value = axis;
      su.u_at!.value = at;
      const du = sim.drawMaterial.uniforms;
      du.u_scale!.value = new Vector3(...scale);
      du.u_tail!.value = TAIL;
      du.u_fmax!.value = fmax;
    }
    for (const id of [...this.sims.keys()]) if (!seen.has(id)) this.remove(id);
    // Hareket azaltmada tek seferlik ısınma: izler durağan ama yönü gösterir
    if (this.reducedMotion.matches) {
      for (let i = 0; i < 30; i++) this.step(MAX_DT);
      this.view.requestRender();
    }
    this.ensureAnimation();
  }

  private create(
    id: string,
    key: string,
    size: number,
    bodies: readonly string[],
    bounds: Bounds,
  ): Sim {
    const options = {
      type: this.floatType,
      format: RGBAFormat,
      minFilter: NearestFilter,
      magFilter: NearestFilter,
      depthBuffer: false,
    };
    const targets: [WebGLRenderTarget, WebGLRenderTarget] = [
      new WebGLRenderTarget(size, size, options),
      new WebGLRenderTarget(size, size, options),
    ];
    // Başlangıç: kutuda rastgele konum, yaşlar dağınık (hepsi birden doğmasın)
    const data = new Float32Array(4 * size * size);
    const axes = ['x', 'y', 'z'] as const;
    for (let i = 0; i < size * size; i++) {
      for (let a = 0; a < 3; a++) {
        const [l, h] = bounds[axes[a]!];
        data[4 * i + a] = l + Math.random() * (h - l);
      }
      data[4 * i + 3] = Math.random() * LIFE;
    }
    const seed = new DataTexture(data, size, size, RGBAFormat, FloatType);
    seed.needsUpdate = true;
    const simMaterial = new RawShaderMaterial({
      glslVersion: GLSL3,
      vertexShader: QUAD_VERTEX,
      fragmentShader: simFragment(bodies),
      uniforms: {
        u_state: { value: seed },
        u_dt: { value: 0 },
        u_k: { value: 1 },
        u_time: { value: 0 },
        u_life: { value: LIFE },
        u_min: { value: new Vector3() },
        u_max: { value: new Vector3() },
        u_axis: { value: -1 },
        u_at: { value: 0 },
        u_p: { value: new Array<number>(GLSL_MAX_PARAMS).fill(0) },
        u_mask: { value: new Vector3(1, 1, 1) },
      },
      depthTest: false,
      depthWrite: false,
    });
    const simScene = new Scene();
    simScene.add(new Mesh(this.quad, simMaterial));
    // Parçacık başına iki köşe: (i, j, 0) baş, (i, j, 1) kuyruk
    const refs = new Float32Array(6 * size * size);
    for (let j = 0; j < size; j++)
      for (let i = 0; i < size; i++) {
        const k = 6 * (i + j * size);
        refs.set([i, j, 0, i, j, 1], k);
      }
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new BufferAttribute(refs, 3));
    const drawMaterial = new RawShaderMaterial({
      glslVersion: GLSL3,
      vertexShader: drawVertex(bodies),
      fragmentShader: DRAW_FRAGMENT,
      uniforms: {
        u_state: { value: seed },
        u_scale: { value: new Vector3(1, 1, 1) },
        u_k: { value: 1 },
        u_tail: { value: TAIL },
        u_life: { value: LIFE },
        u_fmax: { value: 1 },
        u_p: { value: new Array<number>(GLSL_MAX_PARAMS).fill(0) },
        u_mask: { value: new Vector3(1, 1, 1) },
      },
      transparent: true,
      depthWrite: false,
    });
    const lines = new LineSegments(geometry, drawMaterial);
    lines.frustumCulled = false;
    lines.name = `particles-${id}`;
    lines.renderOrder = 2;
    this.view.addOverlay(lines);
    const sim: Sim = {
      key,
      size,
      targets,
      current: 0,
      seed,
      simScene,
      simMaterial,
      lines,
      drawMaterial,
    };
    this.sims.set(id, sim);
    return sim;
  }

  private remove(id: string) {
    const sim = this.sims.get(id);
    if (!sim) return;
    this.view.removeOverlay(sim.lines);
    sim.targets.forEach((t) => t.dispose());
    sim.seed?.dispose();
    sim.simMaterial.dispose();
    this.sims.delete(id);
  }

  /** Bütün benzetimleri dt kadar ilerletir (ping-pong). */
  private step(dt: number) {
    const renderer = this.view.renderer;
    const previous = renderer.getRenderTarget();
    this.time += dt;
    for (const sim of this.sims.values()) {
      const next = (1 - sim.current) as 0 | 1;
      const u = sim.simMaterial.uniforms;
      u.u_state!.value = sim.seed ?? sim.targets[sim.current].texture;
      u.u_dt!.value = dt;
      u.u_time!.value = this.time;
      renderer.setRenderTarget(sim.targets[next]);
      renderer.render(sim.simScene, this.camera);
      sim.current = next;
      if (sim.seed) {
        sim.seed.dispose();
        sim.seed = null;
      }
      sim.drawMaterial.uniforms.u_state!.value = sim.targets[next].texture;
    }
    renderer.setRenderTarget(previous);
  }

  private ensureAnimation() {
    if (this.sims.size === 0 || this.reducedMotion.matches) {
      cancelFrame(this.frame);
      this.frame = 0;
      this.last = 0;
      return;
    }
    if (!this.frame) this.frame = requestFrame(this.tick);
  }

  private tick = (now: number) => {
    const dt = this.last ? Math.min(MAX_DT, (now - this.last) / 1000) : 0;
    this.last = now;
    if (dt > 0) {
      this.step(dt);
      this.view.requestRender();
    }
    this.frame = requestFrame(this.tick);
  };
}
