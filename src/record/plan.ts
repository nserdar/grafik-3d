/**
 * Video kaydının ayarları ve kare planı (tarayıcıdan bağımsız, test edilebilir kısım).
 *
 * İki kip:
 * - render: kare kare deterministik çizim. Saat elle ilerletilir, her karede worker'daki
 *   ağların bitmesi beklenir; çıktı ekranın hızından bağımsız, takılmasız olur.
 * - live: geri sayımdan sonra ekranda olan (kullanıcının döndürmesi dahil) gerçek zamanlı kaydedilir.
 */
export type RecordMode = 'render' | 'live';
export type Aspect = '16:9' | '1:1' | '9:16';
/** Kısa kenarın piksel sayısı. */
export type VideoQuality = 720 | 1080;

export interface RecordSettings {
  mode: RecordMode;
  aspect: Aspect;
  quality: VideoQuality;
  /** Saniye. */
  duration: number;
  fps: number;
  /** render kipinde kamera z ekseni etrafında tam tur atar. */
  orbit: boolean;
  watermark: boolean;
}

export const DEFAULT_RECORD: RecordSettings = {
  mode: 'render',
  aspect: '16:9',
  quality: 1080,
  duration: 6,
  fps: 30,
  orbit: true,
  watermark: true,
};

export const ASPECTS: readonly Aspect[] = ['16:9', '1:1', '9:16'];
export const DURATION_LIMITS = [1, 60] as const;
/** Canlı kayıttan önceki geri sayım (saniye). */
export const COUNTDOWN_SECONDS = 3;

/** Çıktı boyutu: kısa kenar `quality`, kodlayıcılar için çift sayılar. */
export function frameSize(
  aspect: Aspect,
  quality: VideoQuality,
): { width: number; height: number } {
  const [a, b] = aspect.split(':').map(Number) as [number, number];
  const even = (n: number) => 2 * Math.round(n / 2);
  return a >= b
    ? { width: even((quality * a) / b), height: quality }
    : { width: quality, height: even((quality * b) / a) };
}

export function frameCount(settings: Pick<RecordSettings, 'duration' | 'fps'>): number {
  return Math.max(1, Math.round(settings.duration * settings.fps));
}

/** i'inci karede kameranın dönüş açısı: tur son karede başa dönmeden biter (döngüde dikişsiz). */
export function turnAt(i: number, frames: number, orbit: boolean): number {
  return orbit ? (2 * Math.PI * i) / frames : 0;
}

/**
 * Eksen etiketlerinin hesaplandığı sanal görüntü yüksekliği: kısa kenarı 720 olan bir ekran
 * gibi davranılır, böylece etiketler 720p'de ekrandaki kadar, 1080p'de 1,5 kat piksel olur.
 */
export function labelHeight(width: number, height: number): number {
  return (height * 720) / Math.min(width, height);
}

/** Ayarları geçerli aralığa çeker (eski ya da bozuk kayıtlı ayarlar için). */
export function clampSettings(s: RecordSettings): RecordSettings {
  const [lo, hi] = DURATION_LIMITS;
  const duration = Number.isFinite(s.duration) ? Math.min(hi, Math.max(lo, s.duration)) : 6;
  return { ...s, duration };
}

/** grafik-3d-20261028-143005.mp4 */
export function videoFileName(date: Date, extension: string): string {
  const p = (n: number) => String(n).padStart(2, '0');
  const stamp =
    `${date.getFullYear()}${p(date.getMonth() + 1)}${p(date.getDate())}-` +
    `${p(date.getHours())}${p(date.getMinutes())}${p(date.getSeconds())}`;
  return `grafik-3d-${stamp}.${extension}`;
}
