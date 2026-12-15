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

/**
 * VR kumandaları: her elde küçük bir küre ve kısa bir ışın (metre biriminde, taşıyıcının
 * içinde). Tetik ya da yan tuş basılıyken el sahneyi tutar (bkz. xrGrab): tek elle taşı ve
 * döndür, iki elle ölçekle. Her karede `update` taşıyıcıyı R = R₀ · T⁻¹ yapar.
 */
export function attachHands(renderer: WebGLRenderer, rig: Group) {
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
      listeners: [] as [string, () => void][],
    };
    const paint = () => {
      const color = hand.pressed.size > 0 ? HELD : IDLE;
      material.color.setHex(color);
      (ray.material as LineBasicMaterial).color.setHex(color);
    };
    const on = (type: string, fn: () => void) => {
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
    // Kumanda bağlantısı koparsa basılı kalmasın
    on('disconnected', () => {
      hand.pressed.clear();
      paint();
    });
    return hand;
  });

  const q = new Quaternion();
  return {
    /** Her karede: basılı ellerin pozundan sahne dönüşümünü güncelle. */
    update() {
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
          h.target.removeEventListener(type as 'selectstart', fn);
        h.target.remove(h.ball, h.ray);
        h.target.removeFromParent();
      }
    },
  };
}
