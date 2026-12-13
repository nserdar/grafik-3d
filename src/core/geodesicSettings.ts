/**
 * Satırın jeodezik ayarları. Açık yüzeyde (z = f) prob açıksa başlangıç noktası ve yönü
 * probdan gelir (prob sürüklenerek nişan alınır); değilse buradaki değerler. Boş metin:
 * başlangıç aralığın (ya da kutunun) ortası, uzunluk kutu boyunun 1,5 katı.
 */
export interface GeodesicSettings {
  enabled: boolean;
  /** Başlangıç parametreleri (açık yüzeyde x, y), ifade olarak. */
  u: string;
  v: string;
  /** Teğet düzlemde r_u'dan açı (derece); açık yüzeyde xy düzleminde. */
  angle: number;
  /** Yay uzunluğu, ifade olarak. */
  length: string;
  /** Başlangıç çevresinde jeodezik çemberler (yelpaze ve üç yarıçap). */
  circles: boolean;
  /** Atış (yön + uzunluk) ya da iki nokta arası (sınır değer problemi). */
  mode: 'shoot' | 'connect';
  /** İki nokta kipinde hedef (u₁, v₁), ifade olarak. */
  u2: string;
  v2: string;
}

export const DEFAULT_GEODESIC: GeodesicSettings = {
  enabled: false,
  u: '',
  v: '',
  angle: 30,
  length: '',
  circles: false,
  mode: 'shoot',
  u2: '',
  v2: '',
};
