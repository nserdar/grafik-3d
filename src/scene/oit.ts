import {
  Color,
  CustomBlending,
  DoubleSide,
  HalfFloatType,
  type Material,
  Mesh,
  MeshBasicMaterial,
  NormalBlending,
  OneFactor,
  OneMinusSrcAlphaFactor,
  type Object3D,
  type Camera,
  type Plane,
  type Scene,
  ShaderMaterial,
  Vector2,
  type WebGLProgramParametersWithUniforms,
  type WebGLRenderer,
  WebGLRenderTarget,
  ZeroFactor,
} from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';

/**
 * Ağırlıklı karışımlı sıradan bağımsız saydamlık (WBOIT, McGuire & Bavoil 2013).
 *
 * Yarı saydam yüzeyler sıralanmadan, iki çıkışlı (MRT) yarı-kayan noktalı bir hedefte
 * toplanır; iç içe geçen ya da kendini kesen yüzeylerde sıralama hatası (bir yüzün öbürünü
 * yanlışlıkla örtmesi) olmaz. WebGL2'de çıkış başına ayrı karışım yok; bu yüzden tek karışım
 * ayarı iki çıkışa birlikte uygulanır:
 *   RGB: (ONE, ONE) toplam   — çıkış 0: Σ C·α·w,  çıkış 1: Σ α·w
 *   A:   (ZERO, 1 − α) çarpım — çıkış 0: Π (1 − α) (görünürlük; temizlemede 1)
 * Birleştirme: renk = (Σ C·α·w) / (Σ α·w), örtme = 1 − Π (1 − α), opak görüntünün üstüne.
 */
export const OIT_DEFINE = 'WBOIT';

const OUTPUT = /* glsl */ `
#ifdef WBOIT
  {
    float oitAlpha = clamp(gl_FragColor.a, 0.0, 1.0);
    // Ağırlık: önde (küçük derinlik) ve opak olana daha çok (McGuire, denklem 10'un sadesi)
    float oitW = clamp(
      pow(min(1.0, oitAlpha * 10.0) + 0.01, 3.0) * 1e8 * pow(1.0 - gl_FragCoord.z * 0.9, 3.0),
      1e-2, 3e3);
    gl_FragColor = vec4(gl_FragColor.rgb * oitAlpha * oitW, oitAlpha);
    oitWeight = vec4(oitAlpha * oitW, 0.0, 0.0, oitAlpha);
  }
#endif
`;

/** Malzeme gölgelendiricisine WBOIT çıkışını ekler (tanım yokken etkisiz). */
export function patchOit(shader: WebGLProgramParametersWithUniforms) {
  shader.fragmentShader = shader.fragmentShader
    .replace(
      '#include <common>',
      `#include <common>\n#ifdef WBOIT\nlayout(location = 1) out highp vec4 oitWeight;\n#endif`,
    )
    .replace('#include <dithering_fragment>', `#include <dithering_fragment>\n${OUTPUT}`);
}

const COMPOSITE = new ShaderMaterial({
  uniforms: { tAccum: { value: null }, tWeight: { value: null } },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = vec4(position.xy, 0.0, 1.0);
    }`,
  fragmentShader: /* glsl */ `
    uniform sampler2D tAccum;
    uniform sampler2D tWeight;
    varying vec2 vUv;
    void main() {
      vec4 accum = texture2D(tAccum, vUv);
      float reveal = accum.a;
      if (reveal > 0.9999) discard;
      vec3 color = accum.rgb / max(texture2D(tWeight, vUv).r, 1e-5);
      gl_FragColor = vec4(color, 1.0 - reveal);
      #include <colorspace_fragment>
    }`,
  transparent: true,
  blending: NormalBlending,
  depthTest: false,
  depthWrite: false,
});

interface Saved {
  blending: Material['blending'];
  blendSrc: Material['blendSrc'];
  blendDst: Material['blendDst'];
  blendSrcAlpha: Material['blendSrcAlpha'];
  blendDstAlpha: Material['blendDstAlpha'];
  depthWrite: boolean;
}

export class OitRenderer {
  private target: WebGLRenderTarget | null = null;
  private readonly quad = new FullScreenQuad(COMPOSITE);
  private readonly depthOnly = new MeshBasicMaterial({ colorWrite: false, side: DoubleSide });
  /** Kutuyla kesilmeyen yardımcılar (prob, jeodezik) için. */
  private readonly depthOnlyFree = new MeshBasicMaterial({ colorWrite: false, side: DoubleSide });
  private readonly size = new Vector2();

  /** Tarayıcı yarı-kayan noktalı hedefe çizebiliyor mu? */
  static supported(renderer: WebGLRenderer): boolean {
    return (
      renderer.extensions.has('EXT_color_buffer_float') ||
      renderer.extensions.has('EXT_color_buffer_half_float')
    );
  }

  /**
   * Sahneyi `output`'a (null: ekran) çizer. `group` altında yarı saydam ağ yoksa hiçbir şey
   * yapmaz ve false döner (normal çizim yapılmalı).
   */
  render(
    renderer: WebGLRenderer,
    scene: Scene,
    camera: Camera,
    group: Object3D,
    clip: Plane[],
    output: WebGLRenderTarget | null,
  ): boolean {
    const transparent: Mesh[] = [];
    const opaque: Mesh[] = [];
    group.traverseVisible((o) => {
      if (!(o instanceof Mesh)) return;
      const m = o.material as Material;
      if (m.transparent && m.opacity < 1) transparent.push(o);
      else opaque.push(o);
    });
    if (transparent.length === 0) return false;

    // 1. Opak her şey (eksenler, gölge, yardımcılar dahil) çıktıya
    transparent.forEach((m) => (m.visible = false));
    renderer.setRenderTarget(output);
    renderer.render(scene, camera);

    // 2. Birikim hedefi: opak ağların derinliği önce doldurulur (arkada kalanlar elensin)
    const target = this.ensureTarget(renderer, output);
    const autoClear = renderer.autoClear;
    const prevColor = renderer.getClearColor(new Color());
    const clearAlpha = renderer.getClearAlpha();
    renderer.autoClear = false;
    renderer.setRenderTarget(target);
    renderer.setClearColor(0x000000, 1);
    renderer.clear(true, true, false);

    // Derinlik ön doldurma: sahnedeki bütün opak ağlar (yalnızca satırlar değil; jeodezik,
    // prob, düşüş çizgisi gibi yardımcılar da yarı saydam yüzeyin önünde kalabilmeli). Satırlar
    // kutuyla kesilir, yardımcılar kesilmez. Çizgi ve yazılar renk yazacağı için gizlenir.
    this.depthOnly.clippingPlanes = clip;
    const saved = new Map<Mesh, Material | Material[]>();
    const muted: Object3D[] = [];
    const inGroup = new Set<Object3D>();
    group.traverse((o) => inGroup.add(o));
    scene.traverseVisible((o) => {
      if (o instanceof Mesh) {
        const m = o.material as Material;
        if (transparent.includes(o) || (m.transparent && m.opacity < 1)) return;
        saved.set(o, o.material);
        o.material = inGroup.has(o) ? this.depthOnly : this.depthOnlyFree;
      } else if (
        o !== scene &&
        o.visible &&
        !(o as { isLight?: boolean }).isLight &&
        o.children.length === 0
      ) {
        // Çizgi, nokta, yazı: ön doldurmada çizilmez
        muted.push(o);
      }
    });
    muted.forEach((o) => (o.visible = false));
    const background = scene.background;
    scene.background = null;
    renderer.render(scene, camera);
    scene.background = background;
    muted.forEach((o) => (o.visible = true));
    for (const [m, mat] of saved) m.material = mat;

    // 3. Yarı saydamlar: yalnızca onlar (ışıklar kalır), WBOIT çıkışı ve karışımıyla
    const hidden: Object3D[] = [];
    for (const child of scene.children) {
      const keep = child === group || child === camera || (child as { isLight?: boolean }).isLight;
      if (!keep && child.visible) {
        child.visible = false;
        hidden.push(child);
      }
    }
    opaque.forEach((m) => (m.visible = false));
    transparent.forEach((m) => (m.visible = true));
    const restore = transparent.map((m) => this.enter(m.material as Material));
    // Arka plan renkse three render() başında hedefi her durumda temizler (derinlik dahil):
    // ön doldurulan opak derinlik silinmesin diye geçici olarak kaldırılır.
    const bg = scene.background;
    scene.background = null;
    renderer.render(scene, camera);
    scene.background = bg;
    transparent.forEach((m, i) => this.leave(m.material as Material, restore[i]!));
    opaque.forEach((m) => (m.visible = true));
    hidden.forEach((c) => (c.visible = true));

    // 4. Birleştirme: çıktıdaki opak görüntünün üstüne
    renderer.setRenderTarget(output);
    COMPOSITE.uniforms.tAccum!.value = target.textures[0];
    COMPOSITE.uniforms.tWeight!.value = target.textures[1];
    this.quad.render(renderer);

    renderer.autoClear = autoClear;
    renderer.setClearColor(prevColor, clearAlpha);
    return true;
  }

  dispose() {
    this.target?.dispose();
    this.quad.dispose();
    this.depthOnly.dispose();
    this.depthOnlyFree.dispose();
  }

  private ensureTarget(renderer: WebGLRenderer, output: WebGLRenderTarget | null) {
    if (output) this.size.set(output.width, output.height);
    else renderer.getDrawingBufferSize(this.size);
    const { x: w, y: h } = this.size;
    if (!this.target || this.target.width !== w || this.target.height !== h) {
      this.target?.dispose();
      this.target = new WebGLRenderTarget(w, h, {
        count: 2,
        type: HalfFloatType,
        samples: 4,
        depthBuffer: true,
      });
    }
    return this.target;
  }

  private enter(m: Material): Saved {
    const saved: Saved = {
      blending: m.blending,
      blendSrc: m.blendSrc,
      blendDst: m.blendDst,
      blendSrcAlpha: m.blendSrcAlpha,
      blendDstAlpha: m.blendDstAlpha,
      depthWrite: m.depthWrite,
    };
    m.defines = { ...m.defines, [OIT_DEFINE]: '' };
    m.blending = CustomBlending;
    m.blendSrc = OneFactor;
    m.blendDst = OneFactor;
    m.blendSrcAlpha = ZeroFactor;
    m.blendDstAlpha = OneMinusSrcAlphaFactor;
    m.depthWrite = false;
    m.needsUpdate = true;
    return saved;
  }

  private leave(m: Material, saved: Saved) {
    const defines = { ...m.defines };
    delete defines[OIT_DEFINE];
    m.defines = defines;
    Object.assign(m, saved);
    m.needsUpdate = true;
  }
}
