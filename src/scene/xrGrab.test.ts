import { Matrix4, Quaternion, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { grabStep, MAX_SCALE, rigMatrix, scaleOf, yawOf, type Hand } from './xrGrab.ts';
import { xrRig } from './xrRig.ts';

const hand = (x: number, y: number, z: number, yaw = 0): Hand => ({
  position: new Vector3(x, y, z),
  yaw,
});
const close = (a: Vector3, b: Vector3) =>
  [a.x - b.x, a.y - b.y, a.z - b.z].forEach((d) => expect(d).toBeCloseTo(0, 9));

describe('VR tutma', () => {
  const I = new Matrix4();
  const p = new Vector3(0.2, 1.1, -0.9); // sahnede bir nokta (yerel)

  it('tek el: nokta elle birlikte taşınır', () => {
    const T = grabStep(I, [hand(0, 1, -0.5)], [hand(0.1, 1.2, -0.4)]);
    close(p.clone().applyMatrix4(T), p.clone().add(new Vector3(0.1, 0.2, 0.1)));
  });

  it('tek el: elin yatay dönüşü sahneyi el etrafında döndürür, sahne devrilmez', () => {
    const h = hand(0, 1.1, -0.5);
    const T = grabStep(I, [h], [{ ...h, yaw: Math.PI / 2 }]);
    // el → nokta vektörü (0.2, 0, −0.4) y etrafında +90°: (−0.4, 0, −0.2)
    close(p.clone().applyMatrix4(T), new Vector3(-0.4, 1.1, -0.7));
    close(new Vector3(0, 1, 0).transformDirection(T), new Vector3(0, 1, 0));
  });

  it('iki el: aralık iki katına çıkınca sahne iki kat büyür, orta nokta sabit', () => {
    const prev = [hand(-0.1, 1, -0.5), hand(0.1, 1, -0.5)];
    const cur = [hand(-0.2, 1, -0.5), hand(0.2, 1, -0.5)];
    const T = grabStep(I, prev, cur);
    expect(scaleOf(T)).toBeCloseTo(2, 12);
    close(new Vector3(0, 1, -0.5).applyMatrix4(T), new Vector3(0, 1, -0.5));
  });

  it('iki el: eller arası doğru dönünce sahne de döner; ölçek sınırlı', () => {
    const T = grabStep(I, [hand(-0.1, 1, 0), hand(0.1, 1, 0)], [hand(0, 1, 0.1), hand(0, 1, -0.1)]);
    close(new Vector3(1, 0, 0).transformDirection(T), new Vector3(0, 0, -1));
    const big = grabStep(I, [hand(0, 1, 0), hand(0.001, 1, 0)], [hand(0, 1, 0), hand(1, 1, 0)]);
    expect(scaleOf(big)).toBeCloseTo(MAX_SCALE, 9);
  });

  it('el sayısı değiştiyse adım atlanır', () => {
    expect(grabStep(I, [], [hand(1, 1, 1)]).equals(I)).toBe(true);
  });

  it('yawOf: y etrafında α dönmüş kumandanın açısı α', () => {
    const q = new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), 0.7);
    expect(yawOf(q)).toBeCloseTo(0.7, 12);
  });

  it('taşıyıcı: dünya noktası yerelde T ile dönüşmüş yerde görünür', () => {
    const rig = xrRig(new Vector3(1, 2, 0), 4);
    const R0 = new Matrix4().compose(
      rig.position,
      rig.quaternion,
      new Vector3(rig.scale, rig.scale, rig.scale),
    );
    const T = grabStep(I, [hand(0, 1, -0.5)], [hand(0.3, 1, -0.5, 0.4)]);
    const R = rigMatrix(R0, T);
    const w = new Vector3(2, 3, 1);
    const before = w.clone().applyMatrix4(R0.clone().invert());
    const after = w.clone().applyMatrix4(R.clone().invert());
    close(after, before.applyMatrix4(T));
  });
});
