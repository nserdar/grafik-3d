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
  /**
   * Atış (yön + uzunluk), iki nokta arası (sınır değer problemi) ya da paralel taşıma
   * ((u₀, v₀) merkezli ρ yarıçaplı (u, v) çemberi boyunca, açı başlangıç vektörü).
   */
  mode: GeodesicMode;
  /** İki nokta kipinde hedef (u₁, v₁), ifade olarak. */
  u2: string;
  v2: string;
  /** Paralel taşıma kipinde (u, v) çemberinin yarıçapı, ifade olarak. */
  radius: string;
}

export const GEODESIC_MODES = ['shoot', 'connect', 'transport'] as const;
export type GeodesicMode = (typeof GEODESIC_MODES)[number];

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
  radius: '',
};
