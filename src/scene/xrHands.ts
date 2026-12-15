import {
  BufferGeometry,
  Float32BufferAttribute,
  type Group,
  Line,
  LineBasicMaterial,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  Quaternion,
  SphereGeometry,
  type WebGLRenderer,
} from 'three';
import { grabStep, rigMatrix, yawOf, type Hand } from './xrGrab.ts';

const IDLE = 0x9aa4b2;
const HELD = 0xffc83d;

/** xr-standard eşlemesinde yüz düğmeleri: A/X ve B/Y. */
const PRIMARY = 4;
const SECONDARY = 5;

export interface HandOptions {
  /** A ya da X: oynat/durdur. */
  onPrimary?: () => void;
}

/**
 * VR kumandaları: her elde küçük bir küre ve kısa bir ışın (metre biriminde, taşıyıcının
 * içinde). Tetik ya da yan tuş basılıyken el sahneyi tutar (bkz. xrGrab): tek elle taşı ve
 * döndür, iki elle ölçekle. Her karede `update` taşıyıcıyı R = R₀ · T⁻¹ yapar.
 * A/X `onPrimary`'yi çağırır; B/Y sahneyi ilk yerine ve boyuna döndürür.
 */
export function attachHands(renderer: WebGLRenderer, rig: Group, options: HandOptions = {}) {
  const R0 = rig.matrix.clone();
  let T = new Matrix4();
  let prev: Hand[] = [];
  let prevKey = '';

  const hands = [0, 1].map((i) => {
    const target = renderer.xr.getController(i);
    const material = new MeshBasicMaterial({ color: IDLE });
    const ball = new Mesh(new SphereGeometry(0.012, 16, 12), material);
    const ray = new Line(
      new BufferGeometry().setAttribute(
        'position',
        new Float32BufferAttribute([0, 0, 0, 0, 0, -0.15], 3),
      ),
      new LineBasicMaterial({ color: IDLE, transparent: true, opacity: 0.7 }),
    );
    target.add(ball, ray);
    rig.add(target);
    const hand = {
      target,
      ball,
      ray,
      material,
      pressed: new Set<string>(),
      listeners: [] as [string, (e: { data?: XRInputSource }) => void][],
      /** Bağlı kumandanın düğmeleri (yalnızca yüz düğmeleri için okunur). */
      gamepad: null as Gamepad | null,
      /** Önceki karede basılı yüz düğmeleri: basış anını yakalamak için. */
      down: [false, false],
    };
    const paint = () => {
      const color = hand.pressed.size > 0 ? HELD : IDLE;
      material.color.setHex(color);
      (ray.material as LineBasicMaterial).color.setHex(color);
    };
    const on = (type: string, fn: (e: { data?: XRInputSource }) => void) => {
      // three kumanda nesnelerini oturumlar arasında yeniden kullanır: dinleyiciler kaldırılır
      target.addEventListener(type as 'selectstart', fn);
      hand.listeners.push([type, fn]);
    };
    for (const kind of ['select', 'squeeze']) {
      on(`${kind}start`, () => {
        hand.pressed.add(kind);
        paint();
      });
      on(`${kind}end`, () => {
        hand.pressed.delete(kind);
        paint();
      });
    }
    on('connected', (e) => {
      hand.gamepad = e.data?.gamepad ?? null;
    });
    // Kumanda bağlantısı koparsa basılı kalmasın
    on('disconnected', () => {
      hand.pressed.clear();
      hand.gamepad = null;
      paint();
    });
    return hand;
  });

  const q = new Quaternion();
  return {
    /** Her karede: basılı ellerin pozundan sahne dönüşümünü güncelle. */
    update() {
      for (const h of hands) {
        const buttons = h.gamepad?.buttons;
        const now = [PRIMARY, SECONDARY].map((i) => buttons?.[i]?.pressed === true);
        if (now[0] && !h.down[0]) options.onPrimary?.();
        if (now[1] && !h.down[1]) {
          T = new Matrix4();
          R0.decompose(rig.position, rig.quaternion, rig.scale);
          prevKey = '';
        }
        h.down = now;
      }
      const held = hands.filter((h) => h.pressed.size > 0 && h.target.visible);
      const key = held.map((h) => hands.indexOf(h)).join(',');
      const cur: Hand[] = held.map((h) => ({
        position: h.target.position.clone(),
        yaw: yawOf(q.copy(h.target.quaternion)),
      }));
      // Basılı el kümesi değiştiyse bu karede atlama olmasın: yalnızca başlangıç al
      if (key === prevKey && cur.length > 0) {
        T = grabStep(T, prev, cur);
        rigMatrix(R0, T).decompose(rig.position, rig.quaternion, rig.scale);
      }
      prev = cur;
      prevKey = key;
    },
    dispose() {
      for (const h of hands) {
        h.ball.geometry.dispose();
        h.material.dispose();
        h.ray.geometry.dispose();
        (h.ray.material as LineBasicMaterial).dispose();
        for (const [type, fn] of h.listeners)
          h.target.removeEventListener(type as 'selectstart', fn as () => void);
        h.target.remove(h.ball, h.ray);
        h.target.removeFromParent();
      }
    },
  };
}
