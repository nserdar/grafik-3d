import { cancelFrame, requestFrame, runXrFrames, setXrFrames } from './frames.ts';
import {
  gpuGeometryKey,
  gpuGrid,
  installGpuExplicit,
  updateGpuExplicit,
  type GpuExplicitSpec,
} from './gpuExplicit.ts';
import {
  type BufferAttribute,
  Color,
  Fog,
  DirectionalLight,
  Group,
  HemisphereLight,
  InstancedMesh,
  type Material,
  Mesh,
  type MeshStandardMaterial,
  type Object3D,
  type Intersection,
  PerspectiveCamera,
  type Plane,
  type Quaternion,
  Raycaster,
  Scene,
  Sprite,
  Vector2,
  Vector3,
  WebGLRenderer,
  type WebGLRenderTarget,
} from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import {
  DEFAULT_BOUNDS,
  scaleBounds,
  UNIT_SCALE,
  type Bounds,
  type Scale,
} from '../core/bounds.ts';
import type { MeshData } from '../geometry/mesh.ts';
import { createAxes } from './axes.ts';
import { disposeObject } from './dispose.ts';
import { updateLabelScale } from './labels.ts';
import {
  applyStyle,
  boxClippingPlanes,
  createSurface,
  updateClipping,
  type SurfaceStyle,
} from './objects.ts';
import { ContactShadow } from './contactShadow.ts';
import { OitRenderer } from './oit.ts';
import { attachHands, type HandOptions } from './xrHands.ts';
import { xrRig } from './xrRig.ts';
import { DARK_THEME, LIGHT_THEME, PROJECTOR_THEME, type SceneTheme } from './theme.ts';
import {
  easeInOutCubic,
  fitDistance,
  fogRange,
  interpolateDirection,
  interpolatePose,
  type CameraPose,
  viewDirection,
  type Dir,
  type ViewPreset,
} from './views.ts';

const FOV = 40;
const Z_AXIS = new Vector3(0, 0, 1);
/** Hazır görünüme geçiş süresi. */
const VIEW_TRANSITION_MS = 450;
/** Sunum adımları arası kamera geçişi ve yüzey biçim değişimi. */
const FLY_MS = 900;
const MORPH_MS = 700;
/** allowMorph'tan sonra gelen ağların biçim değiştireceği süre (worker gecikmesi payı). */
const MORPH_WINDOW_MS = 2000;

/**
 * Vurgulanan nesnenin ışıması, kendi renginin bu katı: renk tonu korunur, nesne belirgin
 * biçimde aydınlanır (gri ışıma yüzeyi soldurur).
 */
const HIGHLIGHT_EMISSIVE = 0.6;

/** Nesnedeki ışıklı malzemelere ışıma ekler ya da kaldırır (ışıksız haritalar değişmez). */
function applyHighlight(root: Object3D, on: boolean) {
  root.traverse((o) => {
    if (!(o instanceof Mesh)) return;
    const m = o.material as { emissive?: Color; color?: Color };
    if (!m.emissive) return;
    if (on && m.color) m.emissive.copy(m.color).multiplyScalar(HIGHLIGHT_EMISSIVE);
    else m.emissive.setScalar(0);
  });
}

const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * Eski nesne aynı topolojide tek bir ağsa (aynı ızgarada yüzey) şu anki konum ve normalleri;
 * değilse (grup, örnekli oklar, farklı düğüm sayısı) null.
 */
function morphSource(
  old: Object3D | undefined,
  data: MeshData,
): { positions: Float32Array; normals: Float32Array } | null {
  if (!(old instanceof Mesh) || old instanceof InstancedMesh) return null;
  if (data.instances || data.extras?.length) return null;
  const g = old.geometry;
  const pos = g.getAttribute('position');
  const nrm = g.getAttribute('normal');
  if (!pos || !nrm || pos.array.length !== data.positions.length) return null;
  if ((g.getIndex()?.count ?? -1) !== data.indices.length) return null;
  return {
    positions: Float32Array.from(pos.array as Float32Array),
    normals: Float32Array.from(nrm.array as Float32Array),
  };
}

/**
 * three.js sahnesinin sahibi. React'ten bağımsızdır: bir kap elemanına bağlanır,
 * yalnızca bir şey değişince çizer (pil dostu).
 */
export class SceneView {
  readonly renderer: WebGLRenderer;
  readonly scene = new Scene();
  readonly camera = new PerspectiveCamera(FOV, 1, 0.01, 1000);
  readonly controls: OrbitControls;

  private bounds: Bounds;
  /** Eksen başına veri → dünya ölçeği (kutu küp olsun diye). */
  private scale: Scale = UNIT_SCALE;
  private theme: SceneTheme;
  private axes: Group | null = null;
  /** Kullanıcı nesneleri; anahtar listedeki satırın kimliği. */
  private readonly objects = new Map<string, Object3D>();
  private readonly objectGroup = new Group();
  private clip: Plane[];
  private frame = 0;
  private animation = 0;
  private morphUntil = 0;
  /** Bağlı vurgulanan satır (liste ↔ sahne). */
  private highlightId: string | null = null;
  private afterDraw: ((renderer: WebGLRenderer) => void) | null = null;
  private readonly surfaceListeners = new Set<(id: string) => void>();
  /** Derinlik ipuçları: temas gölgesi (sahne değişince yeniden çizilir) ve sis. */
  private shadow: ContactShadow | null = null;
  private shadowDirty = false;
  private readonly fog = new Fog(0x000000, 1, 2);
  private fogOn = false;
  /** Ağırlıklı karışımlı sıradan bağımsız saydamlık (kapalıysa three'nin nesne sıralaması). */
  private oit: OitRenderer | null = null;
  /** Projektör teması (sistem tercihinden bağımsız) ve eksen etiketi büyütmesi. */
  private projector = false;
  private labelScale = 1;
  private readonly themeListeners = new Set<() => void>();
  private readonly viewListeners = new Set<() => void>();
  private viewportHeight = 1;
  private bottomInset = 0;
  private insetApplied = false;
  /** Tuvalin panel tarafından kapatılmayan üst kısmının yüksekliği. */
  private visibleHeight = 1;
  private viewInitialized = false;
  private readonly resizeObserver: ResizeObserver;
  private readonly darkQuery = matchMedia('(prefers-color-scheme: dark)');
  /** VR oturumu sürerken kamerayı taşıyan grup (bkz. xrRig). */
  private xrRigGroup: Group | null = null;

  constructor(
    private readonly container: HTMLElement,
    bounds: Bounds = DEFAULT_BOUNDS,
  ) {
    this.bounds = bounds;
    this.clip = boxClippingPlanes(bounds);
    this.theme = this.darkQuery.matches ? DARK_THEME : LIGHT_THEME;

    this.renderer = new WebGLRenderer({ antialias: true });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    this.renderer.localClippingEnabled = true;
    this.objectGroup.name = 'objects';
    this.scene.add(this.objectGroup);
    container.appendChild(this.renderer.domElement);

    // Matematikteki gibi z yukarı.
    this.camera.up.set(0, 0, 1);
    this.scene.add(this.camera);

    // Yumuşak ortam ışığı + kameraya bağlı "kafa lambası": yüzey hangi açıdan bakılırsa aydınlık.
    this.scene.add(new HemisphereLight(0xffffff, 0x404050, 1.4));
    const headlight = new DirectionalLight(0xffffff, 1.8);
    headlight.position.set(1, 1.5, 2);
    this.camera.add(headlight);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.12;
    this.controls.screenSpacePanning = true;
    this.controls.addEventListener('change', this.requestRender);
    // Kullanıcı sahneyi tutunca görünüm geçişi durur.
    this.controls.addEventListener('start', this.stopAnimation);
    this.controls.addEventListener('end', this.emitViewChange);

    this.rebuildAxes();

    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(container);
    this.darkQuery.addEventListener('change', this.onColorSchemeChange);
    this.resize();
  }

  /** Bir sonraki animasyon karesinde çizim ister; aynı karede birden çok istek birleşir. */
  requestRender = () => {
    // VR'de çizim döngüsünü XR oturumu sürer
    if (this.xrRigGroup) return;
    if (!this.frame) this.frame = requestFrame(this.renderFrame);
  };

  /** VR oturumu sürüyor mu? */
  inXr(): boolean {
    return this.xrRigGroup !== null;
  }

  /**
   * Canlı sahneyi VR gözlükte açar (immersive-vr). Sahne masa boyuna küçültülüp kullanıcının
   * önüne konur; satırlarda yapılan değişiklikler gözlükte de anında görünür. Kullanıcı
   * hareketiyle (düğme tıklaması) çağrılmalı. Oturum bitince `onEnd` çağrılır.
   */
  async enterXr(onEnd: () => void, hands: HandOptions = {}): Promise<void> {
    const xr = navigator.xr;
    if (!xr) throw new Error('webxr-missing');
    if (this.xrRigGroup) return;
    const session = await xr.requestSession('immersive-vr', {
      optionalFeatures: ['local-floor', 'bounded-floor'],
    });
    cancelFrame(this.frame);
    this.frame = 0;
    this.stopAnimation();

    const { center, radius } = this.boxSphere();
    const rig = xrRig(center, radius);
    const group = new Group();
    group.name = 'xr-rig';
    group.position.copy(rig.position);
    group.quaternion.copy(rig.quaternion);
    group.scale.setScalar(rig.scale);
    this.scene.add(group);
    // Kamera (kafa lambasıyla) taşıyıcıya geçer; XR pozu taşıyıcıya göre yorumlanır
    const saved = {
      position: this.camera.position.clone(),
      quaternion: this.camera.quaternion.clone(),
      near: this.camera.near,
      far: this.camera.far,
      fov: this.camera.fov,
      pixelRatio: this.renderer.getPixelRatio(),
    };
    group.add(this.camera);
    this.camera.near = 0.02;
    this.camera.far = 100;
    this.xrRigGroup = group;
    this.controls.enabled = false;

    this.renderer.xr.enabled = true;
    try {
      this.renderer.xr.setReferenceSpaceType(
        session.enabledFeatures?.includes('local-floor') === false ? 'local' : 'local-floor',
      );
      await this.renderer.xr.setSession(session);
    } catch (e) {
      // Önce oturum bitsin: three kendi 'end' işleyicisinde tuval boyutunu (yarım kalan
      // kurulumda geçersiz değerlerle) geri yükler; bizimki ondan sonra düzeltir.
      await session.end().catch(() => {});
      this.leaveXr(saved);
      throw e;
    }
    // Kumandalar: tetik ya da yan tuşla tut, taşı, döndür; iki elle ölçekle
    group.updateMatrix();
    const controllers = attachHands(this.renderer, group, hands);
    // Gözlükte sayfanın kare döngüsü durur: oynatma ve animasyonlar XR karesinden sürülür
    setXrFrames(true);
    // XR'de sıradan bağımsız saydamlık ve köşe resimleri yok: düz çizim
    this.renderer.setAnimationLoop((time) => {
      runXrFrames(time);
      controllers.update();
      this.prepare(this.camera);
      this.renderer.setRenderTarget(null);
      this.renderer.render(this.scene, this.camera);
    });
    session.addEventListener('end', () => {
      controllers.dispose();
      this.leaveXr(saved);
      onEnd();
    });
  }

  /** Çalışan VR oturumunu kapatır. */
  exitXr() {
    void this.renderer.xr.getSession()?.end();
  }

  private leaveXr(saved: {
    position: Vector3;
    quaternion: Quaternion;
    near: number;
    far: number;
    fov: number;
    pixelRatio: number;
  }) {
    this.renderer.setAnimationLoop(null);
    setXrFrames(false);
    this.renderer.xr.enabled = false;
    const group = this.xrRigGroup;
    this.xrRigGroup = null;
    this.scene.add(this.camera);
    group?.removeFromParent();
    this.camera.position.copy(saved.position);
    this.camera.quaternion.copy(saved.quaternion);
    this.camera.near = saved.near;
    this.camera.far = saved.far;
    // three XR kameranın görüş açısını ve izdüşümünü gözlüğünkiyle değiştirir
    this.camera.fov = saved.fov;
    this.renderer.setPixelRatio(saved.pixelRatio);
    this.controls.enabled = true;
    this.resize();
    this.requestRender();
  }

  /**
   * Görüntü kutusunu ve eksen ölçeğini değiştirir. Nesneler veri koordinatında kalır,
   * nesne grubu ölçeklenir; kesme düzlemleri ve eksenler dünya koordinatındadır.
   * Kamera, bakış yönünü koruyarak yeni kutuya sığdırılır.
   */
  setBounds(bounds: Bounds, scale: Scale = UNIT_SCALE) {
    this.bounds = bounds;
    this.scale = scale;
    this.objectGroup.scale.set(...scale);
    this.clip = boxClippingPlanes(scaleBounds(bounds, scale));
    updateClipping(this.objectGroup, this.clip);
    if (this.shadow) {
      this.shadow.fit(scaleBounds(bounds, scale), this.clip);
      this.shadowDirty = true;
    }
    this.rebuildAxes();
    this.setView('current', false);
  }

  getBounds(): Bounds {
    return this.bounds;
  }

  getScale(): Scale {
    return this.scale;
  }

  /** Kamera konumu ve hedefi (dünya koordinatı). */
  getCamera(): { position: [number, number, number]; target: [number, number, number] } {
    return {
      position: this.camera.position.toArray() as [number, number, number],
      target: this.controls.target.toArray() as [number, number, number],
    };
  }

  /** Kamerayı doğrudan yerleştirir (paylaşılan bağlantıdan). */
  setCamera(
    position: readonly [number, number, number],
    target: readonly [number, number, number],
  ) {
    this.stopAnimation();
    this.controls.target.set(...target);
    this.camera.position.set(...position);
    this.controls.update();
    this.requestRender();
  }

  /** Kullanıcı kamerayı bıraktığında ya da görünüm geçişi bittiğinde çağrılır. */
  onViewChange(listener: () => void): () => void {
    this.viewListeners.add(listener);
    return () => this.viewListeners.delete(listener);
  }

  private emitViewChange = () => {
    for (const l of this.viewListeners) l();
  };

  /** `id` kimlikli yüzeyi ekler ya da yenisiyle değiştirir. */
  setSurface(id: string, data: MeshData, style: SurfaceStyle) {
    const from =
      performance.now() < this.morphUntil ? morphSource(this.objects.get(id), data) : null;
    this.removeObject(id);
    const mesh = createSurface(data, style, this.clip);
    mesh.name = id;
    this.objects.set(id, mesh);
    this.objectGroup.add(mesh);
    if (from && mesh instanceof Mesh) this.morph(mesh, from);
    if (id === this.highlightId) applyHighlight(mesh, true);
    this.shadowDirty = true;
    for (const l of this.surfaceListeners) l(id);
    this.requestRender();
  }

  /**
   * Açık yüzeyin GPU önizlemesi (kaydırıcı sürüklenirken): aynı ifade ve kutuysa yalnızca
   * tekdüzeler güncellenir; değilse düz ızgara kurulur ve köşe gölgelendiricisi yamanır.
   */
  setGpuSurface(id: string, spec: GpuExplicitSpec, style: SurfaceStyle) {
    const old = this.objects.get(id);
    const key = gpuGeometryKey(spec);
    if (old instanceof Mesh && old.userData.gpuKey === key) {
      updateGpuExplicit(old.material as Material, spec);
      applyStyle(old, style);
      this.requestRender();
      return;
    }
    // Renk ölçeği: önceki (worker) ağın aralığı korunur; yoksa kutu aralığı
    const extent =
      old instanceof Mesh
        ? ((old.material as Material).userData.extent as [number, number][] | undefined)
        : undefined;
    this.removeObject(id);
    const mesh = createSurface(gpuGrid(spec), style, this.clip);
    if (!(mesh instanceof Mesh)) return;
    const material = mesh.material as MeshStandardMaterial;
    if (extent) material.userData.extent = extent;
    else delete material.userData.extent;
    applyStyle(mesh, style);
    installGpuExplicit(material, spec);
    mesh.userData.gpuKey = key;
    // Konumlar gölgelendiricide: sınır küresi ızgaradan bilinmez
    mesh.frustumCulled = false;
    mesh.name = id;
    this.objects.set(id, mesh);
    this.objectGroup.add(mesh);
    if (id === this.highlightId) applyHighlight(mesh, true);
    this.shadowDirty = true;
    this.requestRender();
  }

  /** Satırın nesnesini parlatır (liste ↔ sahne bağlı vurgu); null kaldırır. */
  setHighlight(id: string | null) {
    if (id === this.highlightId) return;
    const old = this.highlightId && this.objects.get(this.highlightId);
    if (old) applyHighlight(old, false);
    this.highlightId = id;
    const obj = id && this.objects.get(id);
    if (obj) applyHighlight(obj, true);
    this.requestRender();
  }

  /** Ekrandaki noktanın altındaki görünür satır nesnesinin kimliği (kutu dışı sayılmaz). */
  pickObject(clientX: number, clientY: number): string | null {
    const targets = [...this.objects.values()].filter((o) => o.visible);
    for (const hit of this.raycast(clientX, clientY, targets)) {
      let o: Object3D | null = hit.object;
      while (o && o.parent !== this.objectGroup) o = o.parent;
      if (o?.name && this.objects.get(o.name) === o) return o.name;
    }
    return null;
  }

  /** Yeni ağın konum ve normallerini eski değerlerden yenisine MORPH_MS boyunca kaydırır. */
  private morph(mesh: Mesh, from: { positions: Float32Array; normals: Float32Array }) {
    const pos = mesh.geometry.getAttribute('position') as BufferAttribute;
    const nrm = mesh.geometry.getAttribute('normal') as BufferAttribute;
    const toP = Float32Array.from(pos.array as Float32Array);
    const toN = Float32Array.from(nrm.array as Float32Array);
    const p = pos.array as Float32Array;
    const n = nrm.array as Float32Array;
    // Ara biçim sınır küresinin dışına taşabilir
    mesh.frustumCulled = false;
    const start = performance.now();
    const step = (now: number) => {
      // Bu sırada yeni bir ağ geldiyse (ya da satır silindiyse) dur
      if (!mesh.parent) return;
      const t = easeInOutCubic(Math.min(1, (now - start) / MORPH_MS));
      for (let i = 0; i < p.length; i++) {
        p[i] = from.positions[i]! + (toP[i]! - from.positions[i]!) * t;
        n[i] = from.normals[i]! + (toN[i]! - from.normals[i]!) * t;
      }
      pos.needsUpdate = true;
      nrm.needsUpdate = true;
      this.requestRender();
      if (t < 1) requestFrame(step);
      else {
        mesh.frustumCulled = true;
        mesh.geometry.computeBoundingSphere();
      }
    };
    step(start);
  }

  /** Var olan nesnenin görünümünü günceller; nesne yoksa bir şey yapmaz. */
  setStyle(id: string, style: SurfaceStyle) {
    const obj = this.objects.get(id);
    if (!obj) return;
    applyStyle(obj, style);
    // Görünürlük ya da saydamlık gölgeyi değiştirebilir
    this.shadowDirty = true;
    this.requestRender();
  }

  removeObject(id: string) {
    const old = this.objects.get(id);
    if (!old) return;
    this.objectGroup.remove(old);
    disposeObject(old);
    this.objects.delete(id);
    this.shadowDirty = true;
    for (const l of this.surfaceListeners) l(id);
    this.requestRender();
  }

  /** Ekranda görünen satır nesneleri (dışa aktarım için), anahtar satır kimliği. */
  visibleObjects(): [string, Object3D][] {
    return [...this.objects].filter(([, o]) => o.visible);
  }

  /** Görüntü kutusu dünya koordinatında (nesneler bu kutuda kesilir). */
  worldBounds(): Bounds {
    return scaleBounds(this.bounds, this.scale);
  }

  /** Görünen alanın boyutu (CSS piksel; telefonda panelin üstü). */
  visibleSize(): { width: number; height: number } {
    return { width: this.container.clientWidth, height: this.visibleHeight };
  }

  /** Satırın sahnedeki nesnesi (ışın izleme için). */
  getObject(id: string): Object3D | undefined {
    return this.objects.get(id);
  }

  /**
   * Ekrandaki noktadan çıkan ışın. Kesişimler dünya koordinatındadır; kutu dışındakiler
   * (kesme düzlemleriyle gizlenen parçalar) elenir.
   */
  raycast(clientX: number, clientY: number, targets: Object3D[]): Intersection[] {
    const ray = this.rayAt(clientX, clientY);
    const box = scaleBounds(this.bounds, this.scale);
    const eps = 1e-6 * Math.max(box.x[1] - box.x[0], box.y[1] - box.y[0], box.z[1] - box.z[0]);
    const inside = (p: Vector3) =>
      p.x >= box.x[0] - eps &&
      p.x <= box.x[1] + eps &&
      p.y >= box.y[0] - eps &&
      p.y <= box.y[1] + eps &&
      p.z >= box.z[0] - eps &&
      p.z <= box.z[1] + eps;
    return ray.intersectObjects(targets, true).filter((i) => inside(i.point));
  }

  /** Ekrandaki noktadan çıkan ışın (dünya koordinatı). */
  rayAt(clientX: number, clientY: number): Raycaster {
    const rect = this.renderer.domElement.getBoundingClientRect();
    const ndc = new Vector2(
      ((clientX - rect.left) / rect.width) * 2 - 1,
      -((clientY - rect.top) / rect.height) * 2 + 1,
    );
    const ray = new Raycaster();
    ray.setFromCamera(ndc, this.camera);
    return ray;
  }

  /** Dünya koordinatındaki ek nesneler (prob gibi): nesne grubunun ölçeğinden etkilenmez. */
  addOverlay(obj: Object3D) {
    this.scene.add(obj);
    this.requestRender();
  }

  removeOverlay(obj: Object3D) {
    this.scene.remove(obj);
    disposeObject(obj);
    this.requestRender();
  }

  /**
   * Video kaydında kamera uzaklığı: ekrandaki yakınlaştırma oranı korunur, kutu yeni en-boy
   * oranına sığdırılır. `orbit` ise kamera z ekseni etrafında tam tur atacak: uzaklık, turun
   * her açısında sığacak kadardır (kare kare değişmez, görüntü "nefes almaz").
   */
  captureDistance(aspect: number, orbit: boolean): number {
    const center = this.controls.target;
    const offset = this.camera.position.clone().sub(center);
    const corners = this.boxCorners(center);
    const tanV = Math.tan((FOV * Math.PI) / 360);
    const { clientHeight: h } = this.container;
    const tanVisible = h > 0 ? tanV * (this.visibleHeight / h) : tanV;
    const dirAt = (turn: number) =>
      offset.clone().applyAxisAngle(Z_AXIS, turn).normalize().toArray() as Dir;
    const screenFit = fitDistance(dirAt(0), corners, tanVisible, tanV * this.camera.aspect);
    const turns = orbit ? Array.from({ length: 16 }, (_, i) => (i * Math.PI) / 8) : [0];
    const outFit = Math.max(
      ...turns.map((t) => fitDistance(dirAt(t), corners, tanV, tanV * aspect)),
    );
    return offset.length() * (outFit / screenFit);
  }

  /**
   * Klavyeyle döndürme: hedef etrafında yatay (z ekseni) ve dikey açı (radyan). Dikey açı
   * kutuplara varmadan durur (z yukarı tekilliği).
   */
  orbitBy(dAzimuth: number, dElevation: number) {
    this.stopAnimation();
    const target = this.controls.target;
    const off = this.camera.position.clone().sub(target);
    const r = off.length();
    const azimuth = Math.atan2(off.y, off.x) + dAzimuth;
    const limit = Math.PI / 2 - 0.02;
    const elevation = Math.max(-limit, Math.min(limit, Math.asin(off.z / r) + dElevation));
    this.camera.position.set(
      target.x + r * Math.cos(elevation) * Math.cos(azimuth),
      target.y + r * Math.cos(elevation) * Math.sin(azimuth),
      target.z + r * Math.sin(elevation),
    );
    this.afterKeyboardMove();
  }

  /** Klavyeyle yakınlaştırma: uzaklık `factor` ile çarpılır (sınırlar içinde). */
  zoomBy(factor: number) {
    this.stopAnimation();
    const target = this.controls.target;
    const off = this.camera.position.clone().sub(target);
    const d = Math.max(
      this.controls.minDistance,
      Math.min(this.controls.maxDistance, off.length() * factor),
    );
    this.camera.position.copy(target).addScaledVector(off.normalize(), d);
    this.afterKeyboardMove();
  }

  /** Klavyeyle kaydırma: ekran düzleminde, uzaklığın `dx`, `dy` katı kadar. */
  panBy(dx: number, dy: number) {
    this.stopAnimation();
    const d = this.camera.position.distanceTo(this.controls.target);
    const right = new Vector3().setFromMatrixColumn(this.camera.matrixWorld, 0);
    const up = new Vector3().setFromMatrixColumn(this.camera.matrixWorld, 1);
    const shift = right.multiplyScalar(dx * d).add(up.multiplyScalar(dy * d));
    this.camera.position.add(shift);
    this.controls.target.add(shift);
    this.afterKeyboardMove();
  }

  /** Kamera bakışı, sesli okuma için: yatay ve dikey açı (derece), hedefe uzaklık. */
  describeView(): { azimuth: number; elevation: number; distance: number } {
    const off = this.camera.position.clone().sub(this.controls.target);
    const r = off.length();
    const deg = (rad: number) => Math.round((rad * 180) / Math.PI);
    return {
      azimuth: ((deg(Math.atan2(off.y, off.x)) % 360) + 360) % 360,
      elevation: deg(Math.asin(off.z / r)),
      distance: r,
    };
  }

  private afterKeyboardMove() {
    this.camera.lookAt(this.controls.target);
    this.controls.update();
    this.requestRender();
    this.emitViewChange();
  }

  /** Ekrandaki bakıştan z ekseni etrafında `turn` radyan dönmüş, hedefe `distance` uzaklıkta duruş. */
  orbitPose(turn: number, distance: number): CameraPose {
    const center = this.controls.target;
    const offset = this.camera.position.clone().sub(center).applyAxisAngle(Z_AXIS, turn);
    const p = center.clone().addScaledVector(offset.normalize(), distance);
    return { position: [p.x, p.y, p.z], target: [center.x, center.y, center.z] };
  }

  /**
   * Kamerayı verilen duruşa kaydırarak götürür (sunum adımları): yön yörüngede, uzaklık
   * üstel, hedef doğrusal. Hareket azaltma tercihinde ya da `animate` false ise doğrudan.
   */
  flyTo(
    position: readonly [number, number, number],
    target: readonly [number, number, number],
    animate = true,
  ) {
    this.stopAnimation();
    const from = this.getCamera();
    const to: CameraPose = { position, target };
    const place = (p: CameraPose) => {
      this.controls.target.set(...p.target);
      this.camera.position.set(...p.position);
      this.controls.update();
      this.draw();
    };
    if (!animate || reducedMotion() || document.hidden) {
      place(to);
      this.emitViewChange();
      return;
    }
    const start = performance.now();
    const step = (now: number) => {
      const t = Math.min(1, (now - start) / FLY_MS);
      place(interpolatePose(from, to, easeInOutCubic(t)));
      this.animation = t < 1 ? requestFrame(step) : 0;
      if (t >= 1) this.emitViewChange();
    };
    this.animation = requestFrame(step);
  }

  /**
   * Bundan sonra `windowMs` içinde gelen ağlar, aynı topolojideyse (aynı ızgara) eski
   * hallerinden yenisine biçim değiştirerek geçer. Hareket azaltma tercihinde kapalı.
   */
  allowMorph(windowMs = MORPH_WINDOW_MS) {
    if (reducedMotion()) return;
    this.morphUntil = performance.now() + windowMs;
  }

  /**
   * Sahneyi `pose` duruşundaki kameradan `target`'a çizer (video karesi, PNG). Ana kamera
   * kullanılır (kafa lambası ona bağlı) ve aynı çağrıda eski haline döner; ekrana yansımaz. `labelHeight`: eksen
   * etiketlerinin hesaplanacağı sanal görüntü yüksekliği (CSS pikseli gibi). `transparent`
   * ise arka plan saydam (PNG için).
   */
  renderCapture(
    target: WebGLRenderTarget,
    pose: CameraPose,
    labelHeight: number,
    transparent = false,
  ) {
    const cam = this.camera;
    const saved = {
      position: cam.position.clone(),
      quaternion: cam.quaternion.clone(),
      aspect: cam.aspect,
      view: cam.view ? { ...cam.view } : null,
    };
    cam.position.set(...pose.position);
    cam.lookAt(...pose.target);
    cam.aspect = target.width / target.height;
    cam.clearViewOffset();
    cam.updateProjectionMatrix();
    // Tüm etiketler (eksenler ve katmanlardaki ad etiketleri)
    this.scene.traverse((o) => {
      if (o instanceof Sprite) updateLabelScale(o, labelHeight / this.labelScale, FOV);
    });

    // Saydam arka plan (PNG): sahne arka planı kaldırılır, temizleme rengi saydam.
    const background = this.scene.background;
    const clearColor = this.renderer.getClearColor(new Color());
    const clearAlpha = this.renderer.getClearAlpha();
    if (transparent) {
      this.scene.background = null;
      this.renderer.setClearColor(0x000000, 0);
    }
    this.prepare(cam);
    this.renderScene(cam, target);
    this.renderer.setRenderTarget(null);
    if (transparent) {
      this.scene.background = background;
      this.renderer.setClearColor(clearColor, clearAlpha);
    }

    cam.position.copy(saved.position);
    cam.quaternion.copy(saved.quaternion);
    cam.aspect = saved.aspect;
    if (saved.view?.enabled) {
      const v = saved.view;
      cam.setViewOffset(v.fullWidth, v.fullHeight, v.offsetX, v.offsetY, v.width, v.height);
    }
    cam.updateProjectionMatrix();
    this.updateLabels();
  }

  /** Kayıt sırasında kullanıcı sahneyi döndüremesin. */
  setControlsEnabled(enabled: boolean) {
    this.controls.enabled = enabled;
  }

  /** Kamerayı görüntü kutusunun tamamını gösteren ana görünüme hemen getirir. */
  resetView() {
    this.setView('home', false);
  }

  /**
   * Hazır görünüme geçer. `animate` ise kamera hedef etrafında yörüngede döner;
   * kullanıcı bu sırada sahneye dokunursa animasyon durur. Hareket azaltma tercihi
   * açıksa ya da sayfa görünmüyorsa doğrudan atlanır.
   */
  setView(preset: ViewPreset | 'current', animate = true) {
    this.stopAnimation();
    const { center, radius } = this.boxSphere();
    this.controls.minDistance = radius * 0.05;
    this.controls.maxDistance = radius * 20;
    this.camera.near = radius * 0.01;
    this.camera.far = radius * 50;
    this.camera.updateProjectionMatrix();

    const offset = this.camera.position.clone().sub(this.controls.target);
    const fromDistance = offset.length();
    const current = offset.clone().normalize().toArray() as Dir;
    const to =
      preset === 'current' && fromDistance > 0
        ? current
        : viewDirection(preset === 'current' ? 'home' : preset);
    const from: Dir = fromDistance > 0 ? current : to;

    // Kutunun 8 köşesi de ekrana sığsın (telefon dikeyde yatay açı dar; uzun kutuda dikey).
    const tanV = Math.tan((FOV * Math.PI) / 360);
    // Dikeyde yalnızca görünen alan (panelin üstü) kullanılır.
    const { clientHeight: h } = this.container;
    const tanVisible = h > 0 ? tanV * (this.visibleHeight / h) : tanV;
    const distance = fitDistance(
      to,
      this.boxCorners(center),
      tanVisible,
      tanV * this.camera.aspect,
    );
    const fromTarget = this.controls.target.clone();

    const place = (dir: Dir, dist: number, target: Vector3) => {
      this.controls.target.copy(target);
      this.camera.position
        .set(...dir)
        .multiplyScalar(dist)
        .add(target);
      this.controls.update();
      this.draw();
    };

    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!animate || reduced || document.hidden || fromDistance === 0) {
      place(to, distance, center);
      // Yalnızca kullanıcının istediği görünüm değişikliği bildirilir (adres çubuğu güncellensin);
      // kutu ya da panel yerleşince yapılan otomatik sığdırma bildirilmez.
      if (animate) this.emitViewChange();
      return;
    }

    const start = performance.now();
    const step = (now: number) => {
      const t = Math.min(1, (now - start) / VIEW_TRANSITION_MS);
      const e = easeInOutCubic(t);
      place(
        interpolateDirection(from, to, e),
        fromDistance + (distance - fromDistance) * e,
        fromTarget.clone().lerp(center, e),
      );
      this.animation = t < 1 ? requestFrame(step) : 0;
      if (t >= 1) this.emitViewChange();
    };
    this.animation = requestFrame(step);
  }

  private stopAnimation = () => {
    if (this.animation) cancelFrame(this.animation);
    this.animation = 0;
  };

  dispose() {
    this.exitXr();
    cancelFrame(this.frame);
    this.stopAnimation();
    this.resizeObserver.disconnect();
    this.darkQuery.removeEventListener('change', this.onColorSchemeChange);
    this.controls.dispose();
    this.shadow?.dispose();
    this.oit?.dispose();
    disposeObject(this.scene);
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }

  private renderFrame = () => {
    this.frame = 0;
    // Sönümleme sürerken update() 'change' yayar ve bir sonraki kareyi kendisi ister.
    this.controls.update();
    this.draw();
  };

  /** Ekrana çizim: önce derinlik ipuçları güncellenir; sonra varsa üst katman (Gauss resmi). */
  private draw() {
    this.prepare(this.camera);
    this.renderScene(this.camera, null);
    this.afterDraw?.(this.renderer);
  }

  /** Ana çizimden sonra ekrana çizen ek (köşedeki küçük resimler); null kaldırır. */
  setAfterDraw(fn: ((renderer: WebGLRenderer) => void) | null) {
    this.afterDraw = fn;
    this.requestRender();
  }

  /** Bir satırın ağı sahneye konunca ya da kaldırılınca haber verir. */
  onSurfaceChange(listener: (id: string) => void): () => void {
    this.surfaceListeners.add(listener);
    return () => this.surfaceListeners.delete(listener);
  }

  /** Kameranın hedeften kameraya doğru birim yönü. */
  viewDirection(): Vector3 {
    return this.camera.position.clone().sub(this.controls.target).normalize();
  }

  /** Sahne zemin rengi (temaya göre). */
  backgroundColor(): number {
    return this.theme.background;
  }

  /** Sıradan bağımsız saydamlık açıksa ve yarı saydam nesne varsa onunla, değilse düz çizim. */
  private renderScene(cam: PerspectiveCamera, target: WebGLRenderTarget | null) {
    if (this.oit?.render(this.renderer, this.scene, cam, this.objectGroup, this.clip, target)) {
      return;
    }
    this.renderer.setRenderTarget(target);
    this.renderer.render(this.scene, cam);
  }

  /** Çizimden önce: gerekiyorsa temas gölgesini yeniden hesaplar, sisi kameraya göre ayarlar. */
  private prepare(cam: PerspectiveCamera) {
    if (this.shadow && this.shadowDirty) {
      this.shadowDirty = false;
      this.shadow.update(this.renderer, this.objectGroup);
    }
    if (this.fogOn) {
      const { center, radius } = this.boxSphere();
      const [near, far] = fogRange(cam.position.distanceTo(center), radius);
      this.fog.color.setHex(this.theme.background);
      this.fog.near = near;
      this.fog.far = far;
    }
  }

  /**
   * Derinlik ipuçları: temas gölgesi (kutu tabanında), sis (uzak parçalar zemin rengine
   * doğru solar) ve iç içe yarı saydam yüzeyler için sıradan bağımsız saydamlık.
   */
  setDepthCues(cues: { shadow: boolean; fog: boolean; oit: boolean }) {
    if (cues.oit && !this.oit && OitRenderer.supported(this.renderer)) {
      this.oit = new OitRenderer();
    } else if (!cues.oit && this.oit) {
      this.oit.dispose();
      this.oit = null;
    }
    if (cues.shadow && !this.shadow) {
      this.shadow = new ContactShadow();
      this.shadow.fit(scaleBounds(this.bounds, this.scale), this.clip);
      this.scene.add(this.shadow.plane);
      this.shadowDirty = true;
    } else if (!cues.shadow && this.shadow) {
      this.scene.remove(this.shadow.plane);
      this.shadow.dispose();
      this.shadow = null;
    }
    this.fogOn = cues.fog;
    this.scene.fog = cues.fog ? this.fog : null;
    this.requestRender();
  }

  private resize() {
    const { clientWidth: w, clientHeight: h } = this.container;
    if (w === 0 || h === 0) return;
    this.renderer.setSize(w, h, false);
    this.applyProjection(w, h);
    this.updateLabels();
    // Ana görünüm en-boy oranına bağlı; kap ilk kez boyut aldığında kur.
    if (!this.viewInitialized) {
      this.viewInitialized = true;
      this.resetView();
    }
    // Boyut değişince tuval temizlenir; aynı karede yeniden çiz ki titreme olmasın.
    this.renderFrame();
  }

  /**
   * Görünen alan tuvalin üst kısmıysa (telefonda alttan açılan panel), kameranın merkezi
   * o alanın ortasına kaydırılır. Tuval tam ekranda kalır, panelin arkası da çizilir;
   * ölçek değişmez (panel açılıp kapanınca sahne yakınlaşıp uzaklaşmaz), yalnızca merkez kayar.
   */
  private applyProjection(w: number, h: number) {
    this.visibleHeight = Math.max(h - this.bottomInset, h * 0.3);
    this.camera.aspect = w / h;
    const shift = (h - this.visibleHeight) / 2;
    if (shift > 0) this.camera.setViewOffset(w, h, 0, shift, w, h);
    else this.camera.clearViewOffset();
    this.camera.updateProjectionMatrix();
    this.viewportHeight = h;
  }

  /** Alttan kapanan alanın yüksekliği (CSS piksel); sahne bunun üstüne ortalanır. */
  setBottomInset(px: number) {
    if (px === this.bottomInset) return;
    const first = this.bottomInset === 0 && !this.insetApplied;
    this.bottomInset = px;
    this.insetApplied = true;
    const { clientWidth: w, clientHeight: h } = this.container;
    if (w === 0 || h === 0) return;
    this.applyProjection(w, h);
    this.updateLabels();
    // İlk kez (açılışta) panel yerleşince kutu görünen alana sığdırılır; sonraki panel
    // hareketlerinde kullanıcının yakınlaştırması korunur.
    if (first) this.setView('current', false);
    else this.requestRender();
  }

  private rebuildAxes() {
    if (this.axes) {
      this.scene.remove(this.axes);
      disposeObject(this.axes);
    }
    this.axes = createAxes(this.bounds, this.theme, this.scale);
    this.scene.add(this.axes);
    this.scene.background = new Color(this.theme.background);
    this.updateLabels();
  }

  /** Sabit piksel boyutlu etiketlerin ölçeği (eksenler ve katmanlar); yeni etiketten sonra da çağrılır. */
  updateLabels() {
    this.scene.traverse((o) => {
      if (o instanceof Sprite) updateLabelScale(o, this.viewportHeight / this.labelScale, FOV);
    });
  }

  /** Etiket yazı rengi (tema). */
  labelColor(): string {
    return this.theme.label;
  }

  /** Tema (koyu/açık/projektör) değişince. */
  onThemeChange(listener: () => void): () => void {
    this.themeListeners.add(listener);
    return () => this.themeListeners.delete(listener);
  }

  /** Görünüm tercihleri: projektör teması ve eksen etiketlerinin büyütmesi. */
  setDisplay(projector: boolean, labelScale: number) {
    if (projector === this.projector && labelScale === this.labelScale) return;
    this.projector = projector;
    this.labelScale = labelScale;
    this.onColorSchemeChange();
  }

  private themeOf(): SceneTheme {
    if (this.projector) return PROJECTOR_THEME;
    return this.darkQuery.matches ? DARK_THEME : LIGHT_THEME;
  }

  private onColorSchemeChange = () => {
    this.theme = this.themeOf();
    this.rebuildAxes();
    this.themeListeners.forEach((l) => l());
    this.requestRender();
  };

  /** Dünya kutusunun köşeleri, `center`'a göre. */
  private boxCorners(center: Vector3): Dir[] {
    const { x, y, z } = scaleBounds(this.bounds, this.scale);
    const out: Dir[] = [];
    for (const cx of x)
      for (const cy of y)
        for (const cz of z) {
          out.push([cx - center.x, cy - center.y, cz - center.z]);
        }
    return out;
  }

  /** Dünya koordinatındaki kutunun çevrel küresi. */
  private boxSphere() {
    const { x, y, z } = scaleBounds(this.bounds, this.scale);
    const min = new Vector3(x[0], y[0], z[0]);
    const max = new Vector3(x[1], y[1], z[1]);
    return {
      center: min.clone().add(max).multiplyScalar(0.5),
      radius: max.distanceTo(min) / 2,
    };
  }
}
