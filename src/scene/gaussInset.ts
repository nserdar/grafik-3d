import {
  BufferAttribute,
  BufferGeometry,
  Color,
  DoubleSide,
  EdgesGeometry,
  LineBasicMaterial,
  LineSegments,
  Mesh,
  MeshBasicMaterial,
  PerspectiveCamera,
  Raycaster,
  Scene,
  SphereGeometry,
  Vector2,
  Vector3,
  type WebGLRenderer,
} from 'three';
import { viridis } from '../geometry/field.ts';

/** Küçük resmin kenar boyu (CSS px): görünen alanın kısa kenarına oranla, sınırlı. */
const FRACTION = 0.3;
const MIN = 140;
const MAX = 240;
const MARGIN = 12;
const PATCH_COLOR = 0xf0e442;
const MARKER_COLOR = 0xf0e442;

export interface InsetRect {
  /** Tuvalin solundan ve üstünden (CSS px). */
  left: number;
  top: number;
  size: number;
}

/**
 * Bağlı Gauss haritası küçük resmi: birim küre ve yüzeyin normallerinin küredeki görüntüsü
 * (yüzeyle aynı üçgenleme, yüksekliğe göre renk: yüzeydeki yer ile küredeki yer eşleşir),
 * probun normali (işaret) ve prob çevresindeki yamanın görüntüsü. Kamera ana kameranın bakış
 * yönünü izler; böylece küre sahneyle aynı yönden görülür.
 */
export class GaussInset {
  private readonly scene = new Scene();
  private readonly camera = new PerspectiveCamera(30, 1, 0.1, 20);
  private readonly image = new Mesh(
    new BufferGeometry(),
    new MeshBasicMaterial({
      vertexColors: true,
      side: DoubleSide,
      transparent: true,
      opacity: 0.9,
    }),
  );
  private readonly patch = new Mesh(
    new BufferGeometry(),
    new MeshBasicMaterial({ color: PATCH_COLOR, side: DoubleSide, depthTest: false }),
  );
  private readonly marker = new Mesh(
    new SphereGeometry(0.06, 16, 12),
    new MeshBasicMaterial({ color: MARKER_COLOR, depthTest: false }),
  );
  private readonly ball: Mesh;
  private readonly wire: LineSegments;
  private positions: Float32Array | null = null;
  private readonly curve = new LineSegments(
    new BufferGeometry(),
    new LineBasicMaterial({ color: 0xd55e00 }),
  );
  /** Tantriks noktaları ve t değerleri (küreye tıklayınca en yakın T'nin t'si). */
  private curvePoints: { T: number[][]; t: number[] } | null = null;

  constructor() {
    this.ball = new Mesh(
      new SphereGeometry(0.995, 48, 32),
      new MeshBasicMaterial({
        color: 0x808090,
        transparent: true,
        opacity: 0.12,
        depthWrite: false,
      }),
    );
    this.wire = new LineSegments(
      new EdgesGeometry(new SphereGeometry(1, 12, 8), 1),
      new LineBasicMaterial({ color: 0x808090, transparent: true, opacity: 0.35 }),
    );
    this.patch.renderOrder = 2;
    this.marker.renderOrder = 3;
    this.marker.visible = false;
    this.scene.add(this.ball, this.wire, this.image, this.patch, this.curve, this.marker);
    this.camera.up.set(0, 0, 1);
  }

  /** Görünen alanın sağ alt köşesindeki yer (tuval CSS pikseli). */
  static rect(width: number, visibleHeight: number): InsetRect {
    const size = Math.max(MIN, Math.min(MAX, FRACTION * Math.min(width, visibleHeight)));
    return { left: width - size - MARGIN, top: visibleHeight - size - MARGIN, size };
  }

  /**
   * Yüzeyin ağından görüntüyü kurar: düğüm konumu = birim normal. Renk yüzeydeki yüksekliğe
   * (z) göre viridis.
   */
  setSurface(positions: Float32Array, normals: Float32Array, indices: ArrayLike<number>) {
    this.positions = positions;
    const count = positions.length / 3;
    const unit = new Float32Array(3 * count);
    let lo = Infinity;
    let hi = -Infinity;
    for (let k = 0; k < count; k++) {
      const z = positions[3 * k + 2]!;
      if (z < lo) lo = z;
      if (z > hi) hi = z;
    }
    const colors = new Float32Array(3 * count);
    for (let k = 0; k < count; k++) {
      const n = [normals[3 * k]!, normals[3 * k + 1]!, normals[3 * k + 2]!];
      const l = Math.hypot(...n) || 1;
      unit.set([n[0]! / l, n[1]! / l, n[2]! / l], 3 * k);
      const t = hi > lo ? (positions[3 * k + 2]! - lo) / (hi - lo) : 0.5;
      colors.set(viridis(t), 3 * k);
    }
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(unit, 3));
    g.setAttribute('color', new BufferAttribute(colors, 3));
    g.setIndex(Array.from(indices));
    this.image.geometry.dispose();
    this.image.geometry = g;
  }

  /** Yüzey görüntüsünü kaldırır (eğri tantriksi gösterilirken). */
  clearSurface() {
    this.positions = null;
    this.image.geometry.dispose();
    this.image.geometry = new BufferGeometry();
  }

  /** Küre üzerinde bir eğri (tantriks: birim teğetlerin izi); null kaldırır. */
  setCurve(pieces: { T: readonly number[][]; t: readonly number[] }[] | null) {
    const seg: number[] = [];
    const T: number[][] = [];
    const ts: number[] = [];
    for (const p of pieces ?? []) {
      for (let i = 0; i < p.T.length; i++) {
        T.push([...p.T[i]!]);
        ts.push(p.t[i]!);
        if (i > 0) seg.push(...p.T[i - 1]!, ...p.T[i]!);
      }
    }
    this.curvePoints = pieces ? { T, t: ts } : null;
    this.curve.geometry.dispose();
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(Float32Array.from(seg), 3));
    this.curve.geometry = g;
  }

  /** Tantrikste `n`'ye en yakın teğetin t'si. */
  nearestT(n: Vector3): number | null {
    const c = this.curvePoints;
    if (!c || c.T.length === 0) return null;
    let best = -Infinity;
    let at = 0;
    c.T.forEach((T, i) => {
      const d = T[0]! * n.x + T[1]! * n.y + T[2]! * n.z;
      if (d > best) {
        best = d;
        at = i;
      }
    });
    return c.t[at]!;
  }

  /** Probun normali (küredeki nokta) ve yamanın görüntüsü (üçgen konumları dizisi). */
  setProbe(normal: readonly number[] | null, patch: Float32Array | null) {
    this.marker.visible = Boolean(normal);
    if (normal) {
      const l = Math.hypot(normal[0]!, normal[1]!, normal[2]!) || 1;
      this.marker.position.set(normal[0]! / l, normal[1]! / l, normal[2]! / l);
    }
    this.patch.geometry.dispose();
    const g = new BufferGeometry();
    if (patch) g.setAttribute('position', new BufferAttribute(patch, 3));
    this.patch.geometry = g;
  }

  /** Sahne teması: kürenin ve çizgilerin rengi zemine göre. */
  setTheme(background: number) {
    const dark = new Color(background).getHSL({ h: 0, s: 0, l: 0 }).l < 0.5;
    const line = dark ? 0xb0b0c0 : 0x505060;
    (this.wire.material as LineBasicMaterial).color.setHex(line);
    (this.ball.material as MeshBasicMaterial).color.setHex(line);
  }

  /** Ana kameranın bakış yönünden, `rect`'e çizer (ana çizimin üstüne). */
  render(renderer: WebGLRenderer, viewDir: Vector3, rect: InsetRect, background: number) {
    this.camera.position.copy(viewDir).normalize().multiplyScalar(4.2);
    this.camera.lookAt(0, 0, 0);
    this.camera.aspect = 1;
    this.camera.updateProjectionMatrix();
    const canvas = renderer.domElement;
    const h = canvas.clientHeight;
    const y = h - rect.top - rect.size;
    const autoClear = renderer.autoClear;
    const prevColor = renderer.getClearColor(new Color());
    const prevAlpha = renderer.getClearAlpha();
    renderer.autoClear = false;
    renderer.setScissorTest(true);
    renderer.setScissor(rect.left, y, rect.size, rect.size);
    renderer.setViewport(rect.left, y, rect.size, rect.size);
    renderer.setClearColor(background, 0.92);
    renderer.clear(true, true, false);
    renderer.render(this.scene, this.camera);
    renderer.setScissorTest(false);
    renderer.setViewport(0, 0, canvas.clientWidth, h);
    renderer.setClearColor(prevColor, prevAlpha);
    renderer.autoClear = autoClear;
  }

  /**
   * Küre üzerinde tıklanan noktanın birim normali; küre ıskalanırsa null. `x`, `y` küçük
   * resmin içinde, sol üstten (CSS px).
   */
  pickNormal(x: number, y: number, size: number): Vector3 | null {
    const ndc = new Vector2((x / size) * 2 - 1, -(y / size) * 2 + 1);
    const ray = new Raycaster();
    ray.setFromCamera(ndc, this.camera);
    const hit = ray.intersectObject(this.ball)[0];
    return hit ? hit.point.clone().normalize() : null;
  }

  /** Normali `n`'ye en yakın düğümün yüzeydeki konumu (veri koordinatı). */
  nearestPoint(n: Vector3): [number, number, number] | null {
    const unit = this.image.geometry.getAttribute('position');
    if (!unit || !this.positions) return null;
    let best = -Infinity;
    let at = -1;
    for (let k = 0; k < unit.count; k++) {
      const d = unit.getX(k) * n.x + unit.getY(k) * n.y + unit.getZ(k) * n.z;
      if (d > best) {
        best = d;
        at = k;
      }
    }
    const p = this.positions;
    return at < 0 ? null : [p[3 * at]!, p[3 * at + 1]!, p[3 * at + 2]!];
  }

  dispose() {
    this.scene.traverse((o) => {
      if (o instanceof Mesh || o instanceof LineSegments) {
        o.geometry.dispose();
        (o.material as MeshBasicMaterial).dispose();
      }
    });
  }
}
