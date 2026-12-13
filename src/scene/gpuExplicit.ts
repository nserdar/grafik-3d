/**
 * GPU'da açık yüzey önizlemesi: sabit (a, b) ızgarasının köşe gölgelendiricisinde
 * w = f(a, b) hesaplanır, normal merkezi farkla bulunur. Parametreler `u_p[]` tekdüzesidir:
 * kaydırıcı sürüklenirken ağ yeniden üretilmez, worker'a iş gitmez (sıfır CPU ağ maliyeti).
 * Boyama (yükseklik rengi, kontur, ızgara) parça gölgelendiricisinde vData'dan okunduğu için
 * aynen çalışır; vData burada kaydırılmış konuma bağlanır.
 */
import { Vector2, type Material, type WebGLProgramParametersWithUniforms } from 'three';
import type { Axis } from '../core/classify.ts';
import type { Bounds } from '../core/bounds.ts';
import { GLSL_MAX_PARAMS, GLSL_PRELUDE } from '../core/glsl.ts';
import { EXPLICIT_INPUTS } from '../geometry/explicit.ts';
import type { MeshData } from '../geometry/mesh.ts';

/** GPU önizlemesinin ızgara çözünürlüğü (köşe sayısı kenar başına). */
export const GPU_EXPLICIT_RESOLUTION = 160;

export interface GpuExplicitSpec {
  axis: Axis;
  /** f(a, b)'nin GLSL gövdesi (argümanlar EXPLICIT_INPUTS[axis] adlarıyla). */
  body: string;
  /** u_p[i] değerleri. */
  params: number[];
  bounds: Bounds;
}

/** Gölgelendiriciyi belirleyen kısım (parametre değerleri hariç). */
export function gpuShaderKey(spec: GpuExplicitSpec): string {
  return `${spec.axis}|${spec.body}`;
}

/** Ağ geometrisini belirleyen kısım. */
export function gpuGeometryKey(spec: GpuExplicitSpec): string {
  return `${gpuShaderKey(spec)}|${JSON.stringify(spec.bounds)}`;
}

const INDEX = { x: 0, y: 1, z: 2 } as const;

/** Düz (a, b) ızgarası: eksen bileşeni 0, gerçek konum gölgelendiricide. */
export function gpuGrid(spec: GpuExplicitSpec, n = GPU_EXPLICIT_RESOLUTION): MeshData {
  const [ia, ib] = EXPLICIT_INPUTS[spec.axis];
  const [a0, a1] = spec.bounds[ia];
  const [b0, b1] = spec.bounds[ib];
  const positions = new Float32Array(3 * n * n);
  const normals = new Float32Array(3 * n * n);
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const k = 3 * (i + j * n);
      positions[k + INDEX[ia]] = a0 + ((a1 - a0) * i) / (n - 1);
      positions[k + INDEX[ib]] = b0 + ((b1 - b0) * j) / (n - 1);
      normals[k + INDEX[spec.axis]] = 1;
    }
  const indices = new Uint32Array(6 * (n - 1) * (n - 1));
  let t = 0;
  for (let j = 0; j < n - 1; j++)
    for (let i = 0; i < n - 1; i++) {
      const k = i + j * n;
      indices.set([k, k + 1, k + n + 1, k, k + n + 1, k + n], t);
      t += 6;
    }
  return { positions, normals, indices };
}

/** Köşe gölgelendiricisi yaması (three'nin standart malzeme kaynağı üzerinde). */
export function patchVertex(source: string, spec: GpuExplicitSpec): string {
  const [ia, ib] = EXPLICIT_INPUTS[spec.axis];
  const A = INDEX[ia];
  const B = INDEX[ib];
  const W = INDEX[spec.axis];
  const head = `
uniform float u_p[${GLSL_MAX_PARAMS}];
uniform vec2 u_h;
uniform vec2 u_range;
${GLSL_PRELUDE}
float g_f(float ${ia}, float ${ib}) { return ${spec.body}; }
`;
  const normal = `
vec3 g_pos = position;
float g_a = position[${A}];
float g_b = position[${B}];
float g_w = g_f(g_a, g_b);
g_pos[${W}] = isnan(g_w) ? g_nan() : clamp(g_w, u_range.x, u_range.y);
vec3 g_ta = vec3(0.0);
vec3 g_tb = vec3(0.0);
g_ta[${A}] = 2.0 * u_h.x;
g_ta[${W}] = g_f(g_a + u_h.x, g_b) - g_f(g_a - u_h.x, g_b);
g_tb[${B}] = 2.0 * u_h.y;
g_tb[${W}] = g_f(g_a, g_b + u_h.y) - g_f(g_a, g_b - u_h.y);
vec3 g_n = cross(g_ta, g_tb);
vec3 objectNormal = length(g_n) > 0.0 && !any(isnan(g_n)) ? normalize(g_n) : vec3(${[0, 1, 2].map((c) => (c === W ? '1.0' : '0.0')).join(', ')});
`;
  const out = source
    .replace('#include <common>', `#include <common>\n${head}`)
    .replace('#include <beginnormal_vertex>', normal)
    .replace('#include <begin_vertex>', 'vec3 transformed = g_pos;')
    .replace('vData = position;', 'vData = g_pos;');
  return out;
}

interface GpuUniforms {
  u_p: { value: number[] };
  u_h: { value: Vector2 };
  u_range: { value: Vector2 };
}

/**
 * Malzemeye GPU yamasını ekler (varsa önceki onBeforeCompile'dan, ör. boyama ya da OIT,
 * sonra). Tekrar çağrılabilir: boyama sonradan kurulup onBeforeCompile'ı değiştirirse.
 */
export function installGpuExplicit(material: Material, spec: GpuExplicitSpec) {
  const uniforms: GpuUniforms = (material.userData.gpu as GpuUniforms | undefined) ?? {
    u_p: { value: new Array<number>(GLSL_MAX_PARAMS).fill(0) },
    u_h: { value: new Vector2() },
    u_range: { value: new Vector2() },
  };
  material.userData.gpu = uniforms;
  material.userData.gpuSpec = spec;
  const prev = material.onBeforeCompile;
  const prevKey = material.customProgramCacheKey.bind(material);
  if (!material.userData.gpuPatched || material.userData.gpuPatched !== prev) {
    const patched = (shader: WebGLProgramParametersWithUniforms, renderer: unknown) => {
      (prev as (s: WebGLProgramParametersWithUniforms, r: unknown) => void).call(
        material,
        shader,
        renderer,
      );
      Object.assign(shader.uniforms, material.userData.gpu as GpuUniforms);
      shader.vertexShader = patchVertex(
        shader.vertexShader,
        material.userData.gpuSpec as GpuExplicitSpec,
      );
    };
    material.onBeforeCompile = patched as Material['onBeforeCompile'];
    material.userData.gpuPatched = patched;
    material.customProgramCacheKey = () =>
      `${prevKey()}|gpu:${gpuShaderKey(material.userData.gpuSpec as GpuExplicitSpec)}`;
  }
  updateGpuExplicit(material, spec);
  material.needsUpdate = true;
}

/** Yalnızca tekdüzeleri günceller (parametre değeri değişti; yeniden derleme yok). */
export function updateGpuExplicit(material: Material, spec: GpuExplicitSpec) {
  const u = material.userData.gpu as GpuUniforms | undefined;
  if (!u) return;
  material.userData.gpuSpec = spec;
  const [ia, ib] = EXPLICIT_INPUTS[spec.axis];
  const n = GPU_EXPLICIT_RESOLUTION;
  const span = (r: readonly [number, number]) => r[1] - r[0];
  u.u_h.value.set((0.5 * span(spec.bounds[ia])) / (n - 1), (0.5 * span(spec.bounds[ib])) / (n - 1));
  const [lo, hi] = spec.bounds[spec.axis];
  // CPU açık yüzeyi gibi: kutunun bir boy dışına kadar kırp, ötesi kesme düzlemiyle gizlenir
  u.u_range.value.set(lo - (hi - lo), hi + (hi - lo));
  for (let i = 0; i < GLSL_MAX_PARAMS; i++) u.u_p.value[i] = spec.params[i] ?? 0;
}
