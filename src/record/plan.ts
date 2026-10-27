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
/** Kısa kenarın piksel sayısı (MP4). */
export type VideoQuality = 720 | 1080;
export type VideoFormat = 'mp4' | 'gif';
export type RecordCamera = 'still' | 'orbit' | 'steps';
export const RECORD_CAMERAS: readonly RecordCamera[] = ['still', 'orbit', 'steps'];

/** GIF küçük kalsın: uzun kenar 480 piksel, 15 kare/sn. */
export const GIF_LONG_SIDE = 480;
export const GIF_FPS = 15;

export interface RecordSettings {
  mode: RecordMode;
  format: VideoFormat;
  aspect: Aspect;
  /** Yalnızca MP4'te; GIF'in boyutu sabit (GIF_LONG_SIDE). */
  quality: VideoQuality;
  /** Saniye. */
  duration: number;
  /** MP4 kare hızı; GIF'te GIF_FPS. */
  fps: number;
  /**
   * render kipinde kamera: still sabit, orbit z ekseni etrafında tam tur, steps sunum
   * adımlarının kameralarından geçen yol (anahtar kareler).
   */
  camera: RecordCamera;
  watermark: boolean;
}

export const DEFAULT_RECORD: RecordSettings = {
  mode: 'render',
  format: 'mp4',
  aspect: '16:9',
  quality: 1080,
  duration: 6,
  fps: 30,
  camera: 'orbit',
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

/** Biçime göre çıktı boyutu ve kare hızı. */
export function outputSpec(s: RecordSettings): { width: number; height: number; fps: number } {
  if (s.format === 'gif') {
    const [a, b] = s.aspect.split(':').map(Number) as [number, number];
    const even = (n: number) => 2 * Math.round(n / 2);
    const short = even((GIF_LONG_SIDE * Math.min(a, b)) / Math.max(a, b));
    return a >= b
      ? { width: GIF_LONG_SIDE, height: short, fps: GIF_FPS }
      : { width: short, height: GIF_LONG_SIDE, fps: GIF_FPS };
  }
  return { ...frameSize(s.aspect, s.quality), fps: s.fps };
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
  const format = s.format === 'gif' ? 'gif' : 'mp4';
  // Eski kayıtlı ayar: orbit onay kutusu
  const legacy = (s as { orbit?: unknown }).orbit;
  const camera = RECORD_CAMERAS.includes(s.camera)
    ? s.camera
    : legacy === false
      ? 'still'
      : 'orbit';
  const out: RecordSettings & { orbit?: unknown } = { ...s, duration, format, camera };
  delete out.orbit;
  return out;
}

/** grafik-3d-20261028-143005.mp4 */
export function videoFileName(date: Date, extension: string): string {
  const p = (n: number) => String(n).padStart(2, '0');
  const stamp =
    `${date.getFullYear()}${p(date.getMonth() + 1)}${p(date.getDate())}-` +
    `${p(date.getHours())}${p(date.getMinutes())}${p(date.getSeconds())}`;
  return `grafik-3d-${stamp}.${extension}`;
}
