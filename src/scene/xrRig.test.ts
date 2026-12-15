import { Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { rigToWorld, xrRig, XR_PLACEMENT } from './xrRig.ts';

describe('VR yerleşimi', () => {
  const center = new Vector3(1, -2, 0.5);
  const radius = 5 * Math.sqrt(3);
  const rig = xrRig(center, radius);
  const close = (a: Vector3, b: Vector3) =>
    [a.x - b.x, a.y - b.y, a.z - b.z].forEach((d) => expect(d).toBeCloseTo(0, 9));

  it('kutunun merkezi kullanıcının önünde, masa yüksekliğinde', () => {
    const { height, distance } = XR_PLACEMENT;
    close(rigToWorld(rig, new Vector3(0, height, -distance)), center);
  });

  it('XR yukarısı sahnenin +z, XR ileri yönü (−z) sahnenin +y yönü', () => {
    const o = rigToWorld(rig, new Vector3());
    const up = rigToWorld(rig, new Vector3(0, 1, 0))
      .sub(o)
      .normalize();
    const forward = rigToWorld(rig, new Vector3(0, 0, -1))
      .sub(o)
      .normalize();
    close(up, new Vector3(0, 0, 1));
    close(forward, new Vector3(0, 1, 0));
  });

  it('çevrel küre 0,8 m çaplı görünür: 0,8 m yerel uzunluk = 2r sahne birimi', () => {
    const a = rigToWorld(rig, new Vector3());
    const b = rigToWorld(rig, new Vector3(XR_PLACEMENT.size, 0, 0));
    expect(a.distanceTo(b)).toBeCloseTo(2 * radius, 9);
  });
});
