import { Matrix4, Quaternion, Vector3 } from 'three';

/**
 * VR'de sahne yerleşimi. three, XR kamerasının pozunu kameranın ebeveyninin dünya matrisiyle
 * çarpar; kamerayı ölçekli ve döndürülmüş bir "taşıyıcıya" koymak sahneyi küçültüp kullanıcının
 * önüne getirir (sahne nesnelerine, kesme düzlemlerine ve eksenlere dokunulmaz).
 *
 * - XR uzayı y yukarı ve metre; sahne z yukarı: taşıyıcı x ekseni etrafında +90° döner
 *   (XR'nin yukarısı sahnenin +z'si, XR'nin ileri yönü −z sahnenin +y'si olur).
 * - Ölçek: kutunun çevrel küresi `size` metre çaplı görünür (masa boyu 0,8 m).
 * - Kutunun merkezi zeminden `height` yükseklikte, kullanıcının `distance` önünde.
 */
export interface XrPlacement {
  size: number;
  height: number;
  distance: number;
}

export const XR_PLACEMENT: XrPlacement = { size: 0.8, height: 1.1, distance: 0.9 };

export function xrRig(
  center: Vector3,
  radius: number,
  placement: XrPlacement = XR_PLACEMENT,
): { position: Vector3; quaternion: Quaternion; scale: number } {
  const scale = (2 * radius) / placement.size;
  const quaternion = new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), Math.PI / 2);
  // dünya = konum + R · ölçek · yerel; merkez = yerel (0, height, −distance) noktası
  const local = new Vector3(0, placement.height, -placement.distance)
    .multiplyScalar(scale)
    .applyQuaternion(quaternion);
  return { position: center.clone().sub(local), quaternion, scale };
}

/** Yerel (XR) noktayı dünyaya taşır: test ve hata ayıklama için. */
export function rigToWorld(rig: ReturnType<typeof xrRig>, p: Vector3): Vector3 {
  return p
    .clone()
    .applyMatrix4(
      new Matrix4().compose(
        rig.position,
        rig.quaternion,
        new Vector3(rig.scale, rig.scale, rig.scale),
      ),
    );
}

/** Bu cihazda sürükleyici VR oturumu açılabilir mi (Quest, Vision Pro, PC VR)? */
export async function webXrVrSupported(): Promise<boolean> {
  try {
    return (await navigator.xr?.isSessionSupported('immersive-vr')) ?? false;
  } catch {
    return false;
  }
}
