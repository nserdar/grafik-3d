/**
 * WebGPU compute ile marching cubes: örtük yüzey f(x, y, z) = 0 sürüklenirken worker yerine
 * GPU'da üretilir (128³ düğüm birkaç milisaniyede), ağ geri okunur ve sahneye normal ağ
 * olarak verilir.
 *
 * - 1. geçiş: düğümlerde f (WGSL'e çevrilmiş ifade; parametreler tekdüze dizide).
 * - 2. geçiş: hücre başına küp durumu, üçgen tablosu; tepe noktaları atomik sayaçla ayrılan
 *   yere yazılır (indekssiz üçgen çorbası). Konum kenarda doğrusal ara değer, normal düğüm
 *   gradyanlarının (merkezi fark) ara değeri; sarım +∇f'ye çevrilir (CPU ağıyla aynı yön).
 *   Köşesi sonlu olmayan hücre atlanır (önizleme; kutup/sınır iyileştirmesi worker'da).
 * - Geri okuma iki aşamalı: önce sayaç, sonra yalnızca dolu kısım.
 * - Aynı anahtar (nesne) için çalışırken gelen yeni istek bekler; araya girenler null döner.
 */
import type { Bounds } from '../core/bounds.ts';
import { WGSL_PRELUDE } from '../core/glsl.ts';
import { TRI_TABLE } from '../geometry/mcTables.ts';
import type { MeshData } from '../geometry/mesh.ts';

export interface GpuImplicitSpec {
  /** f'nin WGSL gövdesi (x, y, z ve u_p kullanır). */
  body: string;
  params: number[];
  bounds: Bounds;
}

/** WebGPU bayrakları (belirtimdeki değerler; TS DOM kütüphanesi yalnızca türleri tanımlar). */
const BUFFER = { MAP_READ: 1, COPY_SRC: 4, COPY_DST: 8, UNIFORM: 64, STORAGE: 128 } as const;
const SHADER_COMPUTE = 4;
const MAP_READ = 1;

/** Eksen başına düğüm sayısı. */
export const GPU_IMPLICIT_NODES = 128;
/** En fazla tepe noktası (3 × 600K üçgen); taşarsa fazlası yazılmaz. */
const MAX_VERTICES = 1_800_000;
const FLOATS_PER_VERTEX = 6;

const SHADER_BODY = /* wgsl */ `
struct Grid { lo: vec4f, step: vec4f, n: vec4u, }
@group(0) @binding(0) var<uniform> grid: Grid;
@group(0) @binding(1) var<uniform> u_p: array<vec4f, 4>;
@group(0) @binding(2) var<storage, read_write> field: array<f32>;
@group(0) @binding(3) var<storage, read> tri: array<i32>;
@group(0) @binding(4) var<storage, read_write> outv: array<f32>;
@group(0) @binding(5) var<storage, read_write> counter: atomic<u32>;

var<private> CORNER: array<vec3u, 8> = array<vec3u, 8>(
  vec3u(0u, 0u, 0u), vec3u(1u, 0u, 0u), vec3u(1u, 1u, 0u), vec3u(0u, 1u, 0u),
  vec3u(0u, 0u, 1u), vec3u(1u, 0u, 1u), vec3u(1u, 1u, 1u), vec3u(0u, 1u, 1u));
var<private> EDGE_A: array<u32, 12> = array<u32, 12>(0u, 1u, 3u, 0u, 4u, 5u, 7u, 4u, 0u, 1u, 2u, 3u);
var<private> EDGE_B: array<u32, 12> = array<u32, 12>(1u, 2u, 2u, 3u, 5u, 6u, 6u, 7u, 4u, 5u, 6u, 7u);

fn index(p: vec3u) -> u32 { return p.x + grid.n.x * (p.y + grid.n.x * p.z); }

fn value(p: vec3u) -> f32 { return field[index(p)]; }

/** Düğümde ∇f (merkezi fark, kenarda tek yanlı); sonlu değilse 0. */
fn gradient(p: vec3u) -> vec3f {
  let m = grid.n.x - 1u;
  var g = vec3f(0.0);
  for (var a = 0u; a < 3u; a++) {
    var lo = p;
    var hi = p;
    if (p[a] > 0u) { lo[a] = p[a] - 1u; }
    if (p[a] < m) { hi[a] = p[a] + 1u; }
    let d = (value(hi) - value(lo)) / (f32(hi[a] - lo[a]) * grid.step[a]);
    if (g_finite(d)) { g[a] = d; }
  }
  return g;
}

@compute @workgroup_size(4, 4, 4)
fn sampleField(@builtin(global_invocation_id) id: vec3u) {
  let n = grid.n.x;
  if (id.x >= n || id.y >= n || id.z >= n) { return; }
  let q = grid.lo.xyz + vec3f(id) * grid.step.xyz;
  let x = q.x;
  let y = q.y;
  let z = q.z;
  field[index(id)] = f32(BODY);
}

@compute @workgroup_size(4, 4, 4)
fn march(@builtin(global_invocation_id) id: vec3u) {
  let m = grid.n.x - 1u;
  if (id.x >= m || id.y >= m || id.z >= m) { return; }
  var v: array<f32, 8>;
  var cube = 0u;
  for (var c = 0u; c < 8u; c++) {
    v[c] = value(id + CORNER[c]);
    if (!g_finite(v[c])) { return; }
    if (v[c] < 0.0) { cube |= 1u << c; }
  }
  if (cube == 0u || cube == 255u) { return; }
  let row = cube * 16u;
  var count = 0u;
  while (count < 15u && tri[row + count] != -1) { count += 3u; }
  if (count == 0u) { return; }
  let base = atomicAdd(&counter, count);
  if (base + count > grid.n.w) { return; }
  for (var t = 0u; t < count; t += 3u) {
    var p: array<vec3f, 3>;
    var nrm: array<vec3f, 3>;
    for (var k = 0u; k < 3u; k++) {
      let e = u32(tri[row + t + k]);
      let a = EDGE_A[e];
      let b = EDGE_B[e];
      let va = v[a];
      let vb = v[b];
      let s = select(0.5, clamp(va / (va - vb), 0.0, 1.0), va != vb);
      let pa = id + CORNER[a];
      let pb = id + CORNER[b];
      p[k] = grid.lo.xyz + mix(vec3f(pa), vec3f(pb), s) * grid.step.xyz;
      let g = mix(gradient(pa), gradient(pb), s);
      let len = length(g);
      nrm[k] = select(vec3f(0.0), g / len, len > 0.0 && g_finite(len));
    }
    let face = cross(p[1] - p[0], p[2] - p[0]);
    var order = vec3u(0u, 1u, 2u);
    var oriented = face;
    if (dot(face, nrm[0] + nrm[1] + nrm[2]) < 0.0) {
      order = vec3u(0u, 2u, 1u);
      oriented = -face;
    }
    // Gradyan yoksa (düz bölge) yüz normali
    let fl = length(oriented);
    let fallback = select(vec3f(0.0, 0.0, 1.0), oriented / fl, fl > 0.0);
    for (var k = 0u; k < 3u; k++) {
      let src = order[k];
      var nk = nrm[src];
      if (dot(nk, nk) == 0.0) { nk = fallback; }
      let o = (base + t + k) * 6u;
      outv[o] = p[src].x;
      outv[o + 1u] = p[src].y;
      outv[o + 2u] = p[src].z;
      outv[o + 3u] = nk.x;
      outv[o + 4u] = nk.y;
      outv[o + 5u] = nk.z;
    }
  }
}
`;

/** Gölgelendirici kaynağı (testte de denetlenir). */
export function marchingShader(body: string): string {
  return `${WGSL_PRELUDE}\n${SHADER_BODY.replace('BODY', body)}`;
}

interface Pipelines {
  sample: GPUComputePipeline;
  march: GPUComputePipeline;
}

interface Waiting {
  spec: GpuImplicitSpec;
  resolve: (m: MeshData | null) => void;
}

export class GpuMarching {
  private readonly layout: GPUBindGroupLayout;
  private readonly pipelineLayout: GPUPipelineLayout;
  private readonly pipelines = new Map<string, Promise<Pipelines | null>>();
  private readonly gridBuffer: GPUBuffer;
  private readonly paramBuffer: GPUBuffer;
  private readonly fieldBuffer: GPUBuffer;
  private readonly triBuffer: GPUBuffer;
  private readonly outBuffer: GPUBuffer;
  private readonly counterBuffer: GPUBuffer;
  private readonly countRead: GPUBuffer;
  private readonly outRead: GPUBuffer;
  private busy = false;
  private readonly waiting = new Map<string, Waiting>();

  private constructor(private readonly device: GPUDevice) {
    const n = GPU_IMPLICIT_NODES;
    const usage = BUFFER;
    this.gridBuffer = device.createBuffer({ size: 48, usage: usage.UNIFORM | usage.COPY_DST });
    this.paramBuffer = device.createBuffer({ size: 64, usage: usage.UNIFORM | usage.COPY_DST });
    this.fieldBuffer = device.createBuffer({ size: 4 * n * n * n, usage: usage.STORAGE });
    this.triBuffer = device.createBuffer({
      size: 4 * TRI_TABLE.length,
      usage: usage.STORAGE | usage.COPY_DST,
    });
    device.queue.writeBuffer(this.triBuffer, 0, Int32Array.from(TRI_TABLE));
    const outBytes = 4 * FLOATS_PER_VERTEX * MAX_VERTICES;
    this.outBuffer = device.createBuffer({ size: outBytes, usage: usage.STORAGE | usage.COPY_SRC });
    this.counterBuffer = device.createBuffer({
      size: 4,
      usage: usage.STORAGE | usage.COPY_SRC | usage.COPY_DST,
    });
    this.countRead = device.createBuffer({ size: 4, usage: usage.MAP_READ | usage.COPY_DST });
    this.outRead = device.createBuffer({ size: outBytes, usage: usage.MAP_READ | usage.COPY_DST });
    const entry = (binding: number, type: GPUBufferBindingType): GPUBindGroupLayoutEntry => ({
      binding,
      visibility: SHADER_COMPUTE,
      buffer: { type },
    });
    this.layout = device.createBindGroupLayout({
      entries: [
        entry(0, 'uniform'),
        entry(1, 'uniform'),
        entry(2, 'storage'),
        entry(3, 'read-only-storage'),
        entry(4, 'storage'),
        entry(5, 'storage'),
      ],
    });
    this.pipelineLayout = device.createPipelineLayout({ bindGroupLayouts: [this.layout] });
  }

  static async create(): Promise<GpuMarching | null> {
    try {
      const gpu = (navigator as Navigator & { gpu?: GPU }).gpu;
      const adapter = await gpu?.requestAdapter();
      if (!adapter) return null;
      const need = 4 * FLOATS_PER_VERTEX * MAX_VERTICES;
      if (adapter.limits.maxStorageBufferBindingSize < need) return null;
      const device = await adapter.requestDevice({
        requiredLimits: { maxStorageBufferBindingSize: need, maxBufferSize: need },
      });
      return new GpuMarching(device);
    } catch {
      return null;
    }
  }

  /** f = 0 ağını üretir; çevrilemeyen/derlenemeyen ifadede ya da araya giren istekte null. */
  run(key: string, spec: GpuImplicitSpec): Promise<MeshData | null> {
    return new Promise((resolve) => {
      this.waiting.get(key)?.resolve(null);
      this.waiting.set(key, { spec, resolve });
      void this.pump();
    });
  }

  private async pump() {
    if (this.busy) return;
    const next = this.waiting.entries().next();
    if (next.done) return;
    const [key, job] = next.value;
    this.waiting.delete(key);
    this.busy = true;
    let mesh: MeshData | null;
    try {
      mesh = await this.execute(job.spec);
    } catch {
      mesh = null;
    }
    this.busy = false;
    job.resolve(mesh);
    void this.pump();
  }

  private pipelinesFor(body: string): Promise<Pipelines | null> {
    let p = this.pipelines.get(body);
    if (!p) {
      p = (async () => {
        const device = this.device;
        device.pushErrorScope('validation');
        const module = device.createShaderModule({ code: marchingShader(body) });
        const info = await module.getCompilationInfo();
        const make = (entryPoint: string) =>
          device.createComputePipelineAsync({
            layout: this.pipelineLayout,
            compute: { module, entryPoint },
          });
        try {
          if (info.messages.some((m) => m.type === 'error')) return null;
          const [sample, march] = await Promise.all([make('sampleField'), make('march')]);
          return { sample, march };
        } catch {
          return null;
        } finally {
          await device.popErrorScope();
        }
      })();
      // Önbellek sınırı: farklı ifadeler birikmesin
      if (this.pipelines.size > 16) this.pipelines.clear();
      this.pipelines.set(body, p);
    }
    return p;
  }

  private async execute(spec: GpuImplicitSpec): Promise<MeshData | null> {
    const pipes = await this.pipelinesFor(spec.body);
    if (!pipes) return null;
    const device = this.device;
    const n = GPU_IMPLICIT_NODES;
    const { x, y, z } = spec.bounds;
    const grid = new ArrayBuffer(48);
    new Float32Array(grid, 0, 8).set([
      x[0],
      y[0],
      z[0],
      0,
      (x[1] - x[0]) / (n - 1),
      (y[1] - y[0]) / (n - 1),
      (z[1] - z[0]) / (n - 1),
      0,
    ]);
    new Uint32Array(grid, 32, 4).set([n, 0, 0, MAX_VERTICES]);
    device.queue.writeBuffer(this.gridBuffer, 0, grid);
    const params = new Float32Array(16);
    params.set(spec.params.slice(0, 16));
    device.queue.writeBuffer(this.paramBuffer, 0, params);
    device.queue.writeBuffer(this.counterBuffer, 0, new Uint32Array([0]));

    const bind = device.createBindGroup({
      layout: this.layout,
      entries: [
        this.gridBuffer,
        this.paramBuffer,
        this.fieldBuffer,
        this.triBuffer,
        this.outBuffer,
        this.counterBuffer,
      ].map((buffer, binding) => ({ binding, resource: { buffer } })),
    });
    const groups = Math.ceil(n / 4);
    const enc = device.createCommandEncoder();
    const pass = enc.beginComputePass();
    pass.setBindGroup(0, bind);
    pass.setPipeline(pipes.sample);
    pass.dispatchWorkgroups(groups, groups, groups);
    pass.setPipeline(pipes.march);
    pass.dispatchWorkgroups(groups, groups, groups);
    pass.end();
    enc.copyBufferToBuffer(this.counterBuffer, 0, this.countRead, 0, 4);
    device.queue.submit([enc.finish()]);

    await this.countRead.mapAsync(MAP_READ);
    const count = new Uint32Array(this.countRead.getMappedRange())[0]!;
    this.countRead.unmap();
    if (count === 0) return emptyMesh();
    // Taştı: bazı hücreler yazılmadı; worker'a bırak
    if (count > MAX_VERTICES) return null;

    const bytes = 4 * FLOATS_PER_VERTEX * count;
    const copy = device.createCommandEncoder();
    copy.copyBufferToBuffer(this.outBuffer, 0, this.outRead, 0, bytes);
    device.queue.submit([copy.finish()]);
    await this.outRead.mapAsync(MAP_READ, 0, bytes);
    const data = new Float32Array(this.outRead.getMappedRange(0, bytes).slice(0));
    this.outRead.unmap();
    return splitVertices(data, count);
  }
}

function emptyMesh(): MeshData {
  return {
    positions: new Float32Array(0),
    normals: new Float32Array(0),
    indices: new Uint32Array(0),
  };
}

/** Ardışık (konum, normal) çiftlerini ayrı dizilere böler; indeksler sıralı. */
export function splitVertices(data: Float32Array, count: number): MeshData {
  const positions = new Float32Array(3 * count);
  const normals = new Float32Array(3 * count);
  const indices = new Uint32Array(count);
  for (let v = 0; v < count; v++) {
    const o = FLOATS_PER_VERTEX * v;
    positions[3 * v] = data[o]!;
    positions[3 * v + 1] = data[o + 1]!;
    positions[3 * v + 2] = data[o + 2]!;
    normals[3 * v] = data[o + 3]!;
    normals[3 * v + 1] = data[o + 4]!;
    normals[3 * v + 2] = data[o + 5]!;
    indices[v] = v;
  }
  return { positions, normals, indices };
}

let shared: Promise<GpuMarching | null> | null = null;
let ready: GpuMarching | null = null;

/** Uygulama açılışında bir kez başlatılır; hazırsa `gpuMarching()` örneği verir. */
export function initGpuMarching(): Promise<GpuMarching | null> {
  shared ??= GpuMarching.create().then((g) => (ready = g));
  return shared;
}

export function gpuMarching(): GpuMarching | null {
  return ready;
}
