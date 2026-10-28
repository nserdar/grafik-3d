import {
  DirectionalLight,
  Group,
  HemisphereLight,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  PerspectiveCamera,
  RingGeometry,
  type Scene,
  Scene as ThreeScene,
  WebGLRenderer,
} from 'three';

/** Bu cihazda WebXR artırılmış gerçeklik oturumu açılabilir mi (Android Chrome + ARCore)? */
export async function webXrArSupported(): Promise<boolean> {
  try {
    return (await navigator.xr?.isSessionSupported('immersive-ar')) ?? false;
  } catch {
    return false;
  }
}

/** iOS / iPadOS Safari: `<a rel="ar">` ile Quick Look açılabilir mi? */
export function quickLookSupported(): boolean {
  return document.createElement('a').relList?.supports?.('ar') ?? false;
}

export interface ArTexts {
  hint: string;
  placed: string;
  exit: string;
}

/**
 * Basit WebXR AR görüntüleyici: kamera görüntüsünde algılanan yüzeyde bir halka gösterilir,
 * dokununca model oraya konur (yeniden dokunmak taşır). Model y yukarı, metre biriminde ve
 * tabanı y = 0'da olmalı (export/ar.ts). Kullanıcı hareketiyle (düğme tıklaması) çağrılmalı.
 */
export async function startArSession(model: Scene, texts: ArTexts, onEnd: () => void) {
  const xr = navigator.xr;
  if (!xr) throw new Error('webxr-missing');

  // Oturum sırasında sayfanın üstünde kalan katman: ipucu ve çıkış
  const overlay = document.createElement('div');
  overlay.className = 'ar-overlay';
  const hint = document.createElement('p');
  hint.textContent = texts.hint;
  const exit = document.createElement('button');
  exit.type = 'button';
  exit.textContent = texts.exit;
  overlay.append(hint, exit);
  document.body.append(overlay);

  let session: XRSession;
  try {
    session = await xr.requestSession('immersive-ar', {
      requiredFeatures: ['hit-test'],
      optionalFeatures: ['dom-overlay'],
      domOverlay: { root: overlay },
    });
  } catch (e) {
    overlay.remove();
    throw e;
  }

  const renderer = new WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(devicePixelRatio);
  renderer.xr.enabled = true;
  renderer.xr.setReferenceSpaceType('local');
  await renderer.xr.setSession(session);

  const scene = new ThreeScene();
  scene.add(new HemisphereLight(0xffffff, 0x606070, 2));
  const sun = new DirectionalLight(0xffffff, 1.5);
  sun.position.set(0.5, 1, 0.3);
  scene.add(sun);
  const camera = new PerspectiveCamera();

  const content = new Group();
  content.add(...[...model.children]);
  content.visible = false;
  scene.add(content);

  const reticle = new Mesh(
    new RingGeometry(0.06, 0.08, 32).rotateX(-Math.PI / 2),
    new MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9 }),
  );
  reticle.matrixAutoUpdate = false;
  reticle.visible = false;
  scene.add(reticle);

  const viewer = await session.requestReferenceSpace('viewer');
  const hitSource = await session.requestHitTestSource?.({ space: viewer });
  const pose = new Matrix4();

  const controller = renderer.xr.getController(0);
  controller.addEventListener('select', () => {
    if (!reticle.visible) return;
    pose.copy(reticle.matrix);
    content.position.setFromMatrixPosition(pose);
    content.visible = true;
    hint.textContent = texts.placed;
  });
  scene.add(controller);

  renderer.setAnimationLoop((_t, frame) => {
    const ref = renderer.xr.getReferenceSpace();
    if (frame && hitSource && ref) {
      const hit = frame.getHitTestResults(hitSource)[0];
      const p = hit?.getPose(ref);
      reticle.visible = Boolean(p);
      if (p) reticle.matrix.fromArray(p.transform.matrix);
    }
    renderer.render(scene, camera);
  });

  exit.addEventListener('click', () => void session.end());
  session.addEventListener('end', () => {
    renderer.setAnimationLoop(null);
    hitSource?.cancel();
    scene.traverse((o) => {
      if (o instanceof Mesh) {
        o.geometry.dispose();
        (o.material as MeshBasicMaterial).dispose();
      }
    });
    renderer.dispose();
    overlay.remove();
    onEnd();
  });
}
