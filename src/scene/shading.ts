import type { ResolvedShading } from '../core/shading.ts';
import { niceStep } from '../core/ticks.ts';
import { patchOit } from './oit.ts';
import {
  Vector2,
  Vector3,
  type MeshStandardMaterial,
  type WebGLProgramParametersWithUniforms,
} from 'three';

/**
 * Yüzey boyama: yüksekliğe göre viridis rengi, eş yükselti (kontur) çizgileri ve yüzey
 * üzerindeki ızgara çizgileri. Hepsi parça gölgelendiricisinde (fragment shader) çizilir:
 * ağ yeniden üretilmez, çizgiler her yakınlaştırmada ince ve keskin kalır (fwidth).
 *
 * Konumlar veri koordinatındadır (nesne grubu ölçeklenmeden önceki `position`).
 */
interface ShadingUniforms {
  uHeightAxis: { value: Vector3 };
  uHeightRange: { value: Vector2 };
  uContourStep: { value: number };
  uGridMask: { value: Vector3 };
  uGridStep: { value: Vector3 };
  uDivisions: { value: Vector2 };
  uParamOffset: { value: Vector2 };
}

const VERTEX_HEAD = /* glsl */ `
varying vec3 vData;
#ifdef GRID_PARAMS
attribute vec2 aParam;
varying vec2 vParam;
#endif
`;

const VERTEX_BODY = /* glsl */ `
vData = position;
#ifdef GRID_PARAMS
vParam = aParam;
#endif
`;

const FRAGMENT_HEAD = /* glsl */ `
varying vec3 vData;
#ifdef GRID_PARAMS
varying vec2 vParam;
#endif
uniform vec3 uHeightAxis;
uniform vec2 uHeightRange;
uniform float uContourStep;
uniform vec3 uGridMask;
uniform vec3 uGridStep;
uniform vec2 uDivisions;
uniform vec2 uParamOffset;

// viridis, 6. derece polinom yaklaşımı (sRGB)
vec3 viridis(float t) {
  const vec3 c0 = vec3(0.2777273272234177, 0.005407344544966578, 0.3340998053353061);
  const vec3 c1 = vec3(0.1050930431085774, 1.404613529898575, 1.384590162594685);
  const vec3 c2 = vec3(-0.3308618287255563, 0.214847559468213, 0.09509516302823659);
  const vec3 c3 = vec3(-4.634230498983486, -5.799100973351585, -19.33244095627987);
  const vec3 c4 = vec3(6.228269936347081, 14.17993336680509, 56.69055260068105);
  const vec3 c5 = vec3(4.776384997670288, -13.74514537774601, -65.35303263337234);
  const vec3 c6 = vec3(-5.435455855934631, 4.645852612178535, 26.3124352495832);
  return c0 + t * (c1 + t * (c2 + t * (c3 + t * (c4 + t * (c5 + t * c6)))));
}

vec3 srgbToLinear(vec3 c) {
  return mix(c / 12.92, pow((c + 0.055) / 1.055, vec3(2.4)), step(vec3(0.04045), c));
}

// x'in tam sayı değerlerinde yaklaşık 1 piksel kalınlığında, kenarı yumuşak çizgi.
float lineAt(float x) {
  float w = fwidth(x);
  if (w <= 0.0 || w > 0.5) return 0.0; // çok sık çizgiler gri bir örtüye dönmesin
  float d = abs(fract(x - 0.5) - 0.5) / w;
  return 1.0 - clamp(d - 0.25, 0.0, 1.0);
}
`;

const FRAGMENT_BODY = /* glsl */ `
float heightValue = dot(vData, uHeightAxis);
#ifdef HEIGHT_COLOR
float ht = clamp((heightValue - uHeightRange.x) / max(uHeightRange.y - uHeightRange.x, 1e-9), 0.0, 1.0);
diffuseColor.rgb = srgbToLinear(clamp(viridis(ht), 0.0, 1.0));
#endif
float gridLine = 0.0;
#ifdef GRID_POSITION
vec3 g = vData / uGridStep;
gridLine = max(max(uGridMask.x * lineAt(g.x), uGridMask.y * lineAt(g.y)), uGridMask.z * lineAt(g.z));
#endif
#ifdef GRID_PARAMS
vec2 gp = vParam * uDivisions + uParamOffset;
gridLine = max(lineAt(gp.x), lineAt(gp.y));
#endif
diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 0.45, gridLine * 0.6);
#ifdef CONTOURS
float contour = lineAt(heightValue / uContourStep);
diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 0.2, contour * 0.85);
#endif
`;

function definesOf(s: ResolvedShading): Record<string, string> {
  const d: Record<string, string> = {};
  if (s.heightColor) d.HEIGHT_COLOR = '';
  if (s.contours) d.CONTOURS = '';
  if (s.grid?.source === 'position') d.GRID_POSITION = '';
  if (s.grid?.source === 'params') d.GRID_PARAMS = '';
  return d;
}

const AXIS_VECTORS = [new Vector3(1, 0, 0), new Vector3(0, 1, 0), new Vector3(0, 0, 1)];

/**
 * Ağın yükseklik ekseni boyunca aralığı (installShading'e verilen ağdan, önbellekli) ile
 * görüntü aralığının kesişimi; yüzey düzse ya da kesişim boşsa görüntü aralığı.
 */
function fitRange(material: MeshStandardMaterial, s: ResolvedShading): [number, number] {
  const extent = (material.userData.extent as [number, number, number][] | undefined)?.[s.axis];
  const lo = Math.max(s.range[0], extent?.[0] ?? -Infinity);
  const hi = Math.min(s.range[1], extent?.[1] ?? Infinity);
  return hi - lo > 1e-9 * (s.range[1] - s.range[0]) ? [lo, hi] : [s.range[0], s.range[1]];
}

/** Konumların eksen başına [en küçük, en büyük] değeri. */
export function extentOf(positions: Float32Array): [number, number][] {
  const ext: [number, number][] = [
    [Infinity, -Infinity],
    [Infinity, -Infinity],
    [Infinity, -Infinity],
  ];
  for (let i = 0; i < positions.length; i++) {
    const e = ext[i % 3]!;
    const v = positions[i]!;
    if (v < e[0]) e[0] = v;
    if (v > e[1]) e[1] = v;
  }
  return ext;
}

/** Gölgelendirici eklentisini malzemeye bir kez kurar; değerler `applyShading` ile güncellenir. */
export function installShading(material: MeshStandardMaterial, shading: ResolvedShading) {
  const uniforms: ShadingUniforms = {
    uHeightAxis: { value: new Vector3(0, 0, 1) },
    uHeightRange: { value: new Vector2(0, 1) },
    uContourStep: { value: 1 },
    uGridMask: { value: new Vector3() },
    uGridStep: { value: new Vector3(1, 1, 1) },
    uDivisions: { value: new Vector2(16, 16) },
    uParamOffset: { value: new Vector2() },
  };
  material.userData.shading = uniforms;
  material.onBeforeCompile = (shader: WebGLProgramParametersWithUniforms) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${VERTEX_HEAD}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${VERTEX_BODY}`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${FRAGMENT_HEAD}`)
      .replace('#include <color_fragment>', `#include <color_fragment>\n${FRAGMENT_BODY}`);
    // Sıradan bağımsız saydamlık çıkışı (yalnızca o geçişte tanımlı)
    patchOit(shader);
  };
  // Aynı kaynak, farklı tanımlar: three program önbelleğini tanımlarla ayırır.
  material.customProgramCacheKey = () => 'grafik3d-shading';
  applyShading(material, shading);
}

export function applyShading(material: MeshStandardMaterial, shading: ResolvedShading) {
  const u = material.userData.shading as ShadingUniforms | undefined;
  if (!u) return;
  // Renk ölçeği ve kontur adımı: yüzeyin yükseklik aralığı ∩ görüntü aralığı.
  const [lo, hi] = fitRange(material, shading);
  u.uHeightAxis.value.copy(AXIS_VECTORS[shading.axis]!);
  u.uHeightRange.value.set(lo, hi);
  u.uContourStep.value = niceStep(hi - lo, 10);
  if (shading.grid?.source === 'position') {
    u.uGridMask.value.set(...(shading.grid.axes.map(Number) as [number, number, number]));
    u.uGridStep.value.set(...shading.grid.step);
  }
  if (shading.grid?.source === 'params') {
    u.uDivisions.value.set(...shading.grid.divisions);
    u.uParamOffset.value.set(...shading.grid.offset);
  }

  const defines = definesOf(shading);
  const old = (material.defines ?? {}) as Record<string, string>;
  if (Object.keys(defines).sort().join() !== Object.keys(old).sort().join()) {
    material.defines = defines;
    material.needsUpdate = true;
  }
}
