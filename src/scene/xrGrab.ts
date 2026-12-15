import { Matrix4, Quaternion, Vector3 } from 'three';

/**
 * VR'de kumandayla tutma. Tüm hesap XR'nin yerel (izleme) uzayında, metre ve y yukarı:
 *
 * - Tek el (tetik ya da yan tuş basılı): sahne ele yapışmış gibi taşınır ve elin yatay
 *   dönüşüyle (sapma, y ekseni etrafında) döner. Sahne hiç devrilmez: z yukarı kalır.
 * - İki el: iki elin orta noktası taşır, eller arası doğrunun yatay açısı döndürür,
 *   eller arası uzaklığın oranı ölçekler.
 *
 * Sonuç `T`: sahnenin yerel uzaydaki ek dönüşümü (yerel nokta → yeni yerel nokta).
 * Taşıyıcı (kameranın ebeveyni) R = R₀ · T⁻¹ olur; bkz. `rigMatrix`.
 */
export interface Hand {
  position: Vector3;
  /** Elin ileri yönünün (−z) yatay açısı, y ekseni etrafında. */
  yaw: number;
}

/** Toplam ölçek sınırları (başlangıç boyuna göre). */
export const MIN_SCALE = 0.1;
export const MAX_SCALE = 20;

const Y = new Vector3(0, 1, 0);

/** Kumanda yönünden yatay açı: ileri (−z) vektörünün y etrafındaki açısı. */
export function yawOf(q: Quaternion): number {
  const f = new Vector3(0, 0, -1).applyQuaternion(q);
  return Math.atan2(-f.x, -f.z);
}

/** p merkezli, y etrafında `angle` dönme ve `scale` ölçek: Translate(to)·RotY·Scale·Translate(−from). */
function about(from: Vector3, to: Vector3, angle: number, scale: number): Matrix4 {
  return new Matrix4()
    .makeTranslation(to.x, to.y, to.z)
    .multiply(new Matrix4().makeRotationAxis(Y, angle))
    .multiply(new Matrix4().makeScale(scale, scale, scale))
    .multiply(new Matrix4().makeTranslation(-from.x, -from.y, -from.z));
}

/** T'nin toplam ölçeği (tekdüze). */
export function scaleOf(T: Matrix4): number {
  return new Vector3().setFromMatrixColumn(T, 0).length();
}

/**
 * Bir karelik güncelleme: `prev` ve `cur` aynı ellerin (aynı sırada) önceki ve şimdiki
 * pozları. Basılı el sayısı değişince çağıran önce `prev`'i sıfırlamalı (atlama olmasın).
 */
export function grabStep(T: Matrix4, prev: readonly Hand[], cur: readonly Hand[]): Matrix4 {
  if (prev.length !== cur.length || cur.length === 0) return T.clone();
  let delta: Matrix4;
  if (cur.length === 1) {
    const [a] = prev as [Hand];
    const [b] = cur as [Hand];
    delta = about(a.position, b.position, b.yaw - a.yaw, 1);
  } else {
    const [a0, a1] = prev as [Hand, Hand];
    const [b0, b1] = cur as [Hand, Hand];
    const mid = (p: Vector3, q: Vector3) => p.clone().add(q).multiplyScalar(0.5);
    const span = (p: Vector3, q: Vector3) => q.clone().sub(p);
    const va = span(a0.position, a1.position);
    const vb = span(b0.position, b1.position);
    const angle = (v: Vector3) => Math.atan2(-v.z, v.x);
    const da = va.length();
    const db = vb.length();
    let k = da > 1e-4 ? db / da : 1;
    // Toplam ölçek sınırda kalsın
    const total = scaleOf(T);
    k = Math.min(MAX_SCALE / total, Math.max(MIN_SCALE / total, k));
    delta = about(
      mid(a0.position, a1.position),
      mid(b0.position, b1.position),
      angle(vb) - angle(va),
      k,
    );
  }
  return delta.multiply(T);
}

/** Taşıyıcı matrisi: R = R₀ · T⁻¹ (dünya = R · yerel). */
export function rigMatrix(R0: Matrix4, T: Matrix4): Matrix4 {
  return R0.clone().multiply(T.clone().invert());
}
