/**
 * GPU parçacık adveksiyonu gölgelendiricileri (GLSL ES 3.0, RawShaderMaterial). Durum dokusu
 * texel başına (x, y, z, yaş) tutar (veri koordinatı). Benzetim geçişi RK2 adımı atar; ömrü
 * dolan, kutudan çıkan ya da tanımsıza düşen parçacık kutuda rastgele yerde yeniden doğar.
 * Çizim geçişi her parçacığı hız yönünde kısa bir iz çizgisi olarak çizer (baş opak, kuyruk
 * saydam), rengi |F|'ye göre viridis.
 */
import { GLSL_MAX_PARAMS, GLSL_PRELUDE } from '../core/glsl.ts';

/** Alan fonksiyonu F(q) ve ortak yardımcılar; düzlem kısıtında maskeli bileşen sıfırlanır. */
function common(bodies: readonly string[]): string {
  return `
precision highp float;
precision highp int;
uniform float u_p[${GLSL_MAX_PARAMS}];
uniform vec3 u_mask;
${GLSL_PRELUDE}
vec3 F(vec3 q) {
  float x = q.x; float y = q.y; float z = q.z;
  return vec3(${bodies.join(', ')}) * u_mask;
}
float hash(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}
bool bad(vec3 v) { return any(isnan(v)) || any(isinf(v)); }
/** Parçacığa özgü ömür: ortalama ömrün 0,5–1,5 katı. */
float lifeOf(ivec2 ij, float life) { return life * (0.5 + hash(vec2(ij) + 0.5)); }
`;
}

export const QUAD_VERTEX = `
in vec3 position;
void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }
`;

export function simFragment(bodies: readonly string[]): string {
  return `${common(bodies)}
uniform sampler2D u_state;
uniform float u_dt;
uniform float u_k;
uniform float u_time;
uniform float u_life;
uniform vec3 u_min;
uniform vec3 u_max;
uniform int u_axis;
uniform float u_at;
out vec4 o;
void main() {
  ivec2 ij = ivec2(gl_FragCoord.xy);
  vec4 s = texelFetch(u_state, ij, 0);
  vec3 p = s.xyz;
  float age = s.w + u_dt;
  float h = u_dt * u_k;
  vec3 k1 = F(p);
  vec3 k2 = F(p + 0.5 * h * k1);
  vec3 q = p + h * k2;
  bool outside = any(lessThan(q, u_min)) || any(greaterThan(q, u_max));
  if (age > lifeOf(ij, u_life) || outside || bad(q) || bad(k1) || s.w < 0.0) {
    vec2 seed = vec2(ij) + fract(u_time * 0.6180339) * vec2(101.3, 57.1);
    q = mix(u_min, u_max, vec3(hash(seed), hash(seed + 17.1), hash(seed + 31.7)));
    if (u_axis >= 0) q[u_axis] = u_at;
    age = 0.0;
  }
  o = vec4(q, age);
}
`;
}

/** Viridis yaklaşığı (sRGB). */
const VIRIDIS = `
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
`;

export function drawVertex(bodies: readonly string[]): string {
  return `${common(bodies)}
${VIRIDIS}
in vec3 position;
uniform mat4 modelViewMatrix;
uniform mat4 projectionMatrix;
uniform sampler2D u_state;
uniform vec3 u_scale;
uniform float u_k;
uniform float u_tail;
uniform float u_life;
uniform float u_fmax;
out vec4 v_color;
void main() {
  ivec2 ij = ivec2(position.xy);
  vec4 s = texelFetch(u_state, ij, 0);
  vec3 p = s.xyz;
  vec3 f = F(p);
  float speed = length(f);
  bool tail = position.z > 0.5;
  vec3 q = tail ? p - f * u_k * u_tail : p;
  float life = lifeOf(ij, u_life);
  float a = smoothstep(0.0, 0.4, s.w) * (1.0 - smoothstep(life - 0.5, life, s.w));
  if (tail || bad(f) || s.w < 0.0) a = 0.0;
  v_color = vec4(viridis(clamp(speed / u_fmax, 0.0, 1.0)), a);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(q * u_scale, 1.0);
}
`;
}

export const DRAW_FRAGMENT = `
precision highp float;
in vec4 v_color;
out vec4 o;
void main() { o = v_color; }
`;
