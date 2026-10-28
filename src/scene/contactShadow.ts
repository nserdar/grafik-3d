import {
  DoubleSide,
  type Material,
  Mesh,
  MeshBasicMaterial,
  MeshDepthMaterial,
  type Object3D,
  OrthographicCamera,
  PlaneGeometry,
  type Plane,
  ShaderMaterial,
  WebGLRenderTarget,
  type WebGLRenderer,
} from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { HorizontalBlurShader } from 'three/addons/shaders/HorizontalBlurShader.js';
import { VerticalBlurShader } from 'three/addons/shaders/VerticalBlurShader.js';
import type { Bounds } from '../core/bounds.ts';

/** Gölge dokusunun çözünürlüğü ve bulanıklığı. */
const SIZE = 512;
const BLUR = 2.2;
/**
 * Koyuluk: alfa = (1 − yükseklik oranı)^FALLOFF · DARKNESS. Tabana değen parça koyu, kutunun
 * ortasındaki yüzey belli belirsiz (ortada duran yüzey tabanı siyah bir kareye çevirmesin).
 */
const DARKNESS = 1.0;
const FALLOFF = 2.5;
/** Tabanın hemen üstü: kutu ızgarasıyla titreşmesin. */
const LIFT = 1e-3;

/**
 * Temas gölgesi (three.js "contact shadows" yöntemi): nesneler tabandan yukarı bakan
 * ortografik kamerayla, yüksekliğe göre solan siyah olarak bir dokuya çizilir; doku iki
 * geçişte bulanıklaştırılıp kutunun tabanına serilir. Gölge kameradan bağımsızdır: yalnızca
 * sahne değişince yeniden hesaplanır.
 */
export class ContactShadow {
  readonly plane: Mesh;
  private readonly target = new WebGLRenderTarget(SIZE, SIZE);
  private readonly blurTarget = new WebGLRenderTarget(SIZE, SIZE);
  private readonly camera = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private readonly depth: MeshDepthMaterial;
  private readonly hBlur = new ShaderMaterial(HorizontalBlurShader);
  private readonly vBlur = new ShaderMaterial(VerticalBlurShader);
  private readonly quad = new FullScreenQuad();

  constructor() {
    this.target.texture.generateMipmaps = false;
    this.blurTarget.texture.generateMipmaps = false;
    this.plane = new Mesh(
      new PlaneGeometry(1, 1),
      new MeshBasicMaterial({ map: this.target.texture, transparent: true, depthWrite: false }),
    );
    this.plane.renderOrder = -1;
    this.plane.name = 'contact-shadow';
    this.depth = new MeshDepthMaterial({ side: DoubleSide });
    // Derinlik yerine: siyah, alfa = (1 − yükseklik oranı)^FALLOFF · koyuluk
    this.depth.onBeforeCompile = (shader) => {
      shader.uniforms.darkness = { value: DARKNESS };
      shader.fragmentShader = `uniform float darkness;\n${shader.fragmentShader.replace(
        'gl_FragColor = vec4( vec3( 1.0 - fragCoordZ ), opacity );',
        `gl_FragColor = vec4( vec3( 0.0 ), pow( 1.0 - fragCoordZ, ${FALLOFF.toFixed(1)} ) * darkness );`,
      )}`;
    };
    // Derinlik testi açık: tabana en yakın parça kalır, üst üste binenler koyulaşmaz.
    this.camera.up.set(0, 1, 0);
  }

  /** Kutuya yerleştirir: düzlem tabanda, kamera tabandan yukarı bakar. */
  fit(box: Bounds, clip: Plane[]) {
    const w = box.x[1] - box.x[0];
    const h = box.y[1] - box.y[0];
    const height = box.z[1] - box.z[0];
    const cx = (box.x[0] + box.x[1]) / 2;
    const cy = (box.y[0] + box.y[1]) / 2;
    this.plane.scale.set(w, h, 1);
    this.plane.position.set(cx, cy, box.z[0] + LIFT * height);
    // Yukarı bakan kamera: x sağa, y yukarı görüntüde ayna olmasın diye ters çevrilir
    this.camera.left = -w / 2;
    this.camera.right = w / 2;
    this.camera.top = h / 2;
    this.camera.bottom = -h / 2;
    this.camera.near = 0;
    this.camera.far = height;
    this.camera.position.set(cx, cy, box.z[0]);
    this.camera.lookAt(cx, cy, box.z[1]);
    this.camera.scale.set(-1, 1, 1);
    this.camera.updateProjectionMatrix();
    this.camera.updateMatrixWorld();
    this.depth.clippingPlanes = clip;
  }

  /** `root` altındaki görünür ağların gölgesini yeniden çizer. */
  update(renderer: WebGLRenderer, root: Object3D) {
    const swapped: [Mesh, Material | Material[]][] = [];
    root.traverseVisible((o) => {
      if (o instanceof Mesh) {
        swapped.push([o, o.material]);
        o.material = this.depth;
      }
    });
    const before = renderer.getRenderTarget();
    const clearAlpha = renderer.getClearAlpha();
    renderer.setClearAlpha(0);
    renderer.setRenderTarget(this.target);
    renderer.clear();
    renderer.render(root, this.camera);
    for (const [mesh, material] of swapped) mesh.material = material;

    // İki geçişli bulanıklık (yatay → ara doku → dikey → gölge dokusu)
    this.hBlur.uniforms.tDiffuse!.value = this.target.texture;
    this.hBlur.uniforms.h!.value = BLUR / SIZE;
    this.quad.material = this.hBlur;
    renderer.setRenderTarget(this.blurTarget);
    this.quad.render(renderer);
    this.vBlur.uniforms.tDiffuse!.value = this.blurTarget.texture;
    this.vBlur.uniforms.v!.value = BLUR / SIZE;
    this.quad.material = this.vBlur;
    renderer.setRenderTarget(this.target);
    this.quad.render(renderer);

    renderer.setRenderTarget(before);
    renderer.setClearAlpha(clearAlpha);
  }

  dispose() {
    this.target.dispose();
    this.blurTarget.dispose();
    this.depth.dispose();
    this.hBlur.dispose();
    this.vBlur.dispose();
    this.quad.dispose();
    this.plane.geometry.dispose();
    (this.plane.material as MeshBasicMaterial).dispose();
  }
}
