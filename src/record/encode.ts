import type { GifRequest, GifResponse } from './gif.worker.ts';

/**
 * Kareleri video dosyasına yazan uç. `add(t)` tuvalin o anki halini t saniyesindeki kare
 * olarak ekler; dönen söz kodlayıcı yeni kare almaya hazır olunca çözülür (geri basınç).
 */
export interface VideoSink {
  readonly kind: 'webcodecs' | 'mediarecorder' | 'gif';
  readonly mimeType: string;
  readonly extension: string;
  /** Kareler gerçek zamanlı mı eklenmeli (MediaRecorder zaman damgası olarak saati kullanır)? */
  readonly realtime: boolean;
  add(timestamp: number): Promise<void>;
  finish(): Promise<Blob>;
  cancel(): Promise<void>;
}

/**
 * WebCodecs + Mediabunny ile MP4. Kodek sırası uyumluluğa göre: H.264 (iPhone ve her yerde
 * oynar), sonra VP9 ve AV1. Tarayıcı bu boyutta hiçbirini kodlayamıyorsa null.
 */
export async function createMp4Sink(
  canvas: HTMLCanvasElement,
  fps: number,
): Promise<VideoSink | null> {
  if (typeof VideoEncoder === 'undefined') return null;
  // Kodlayıcı kütüphanesi yalnızca kayıt başlarken yüklenir (açılış paketine girmez).
  const {
    BufferTarget,
    CanvasSource,
    getFirstEncodableVideoCodec,
    Mp4OutputFormat,
    Output,
    QUALITY_HIGH,
  } = await import('mediabunny');
  const { width, height } = canvas;
  const codec = await getFirstEncodableVideoCodec(['avc', 'vp9', 'av1'], {
    width,
    height,
    bitrate: QUALITY_HIGH,
  });
  if (!codec) return null;
  const output = new Output({
    // Meta veri dosya başında: paylaşılan dosya indirilirken oynamaya başlar.
    format: new Mp4OutputFormat({ fastStart: 'in-memory' }),
    target: new BufferTarget(),
  });
  const source = new CanvasSource(canvas, {
    codec,
    bitrate: QUALITY_HIGH,
    // Saniyede bir anahtar kare: oynatıcıda ileri-geri sarma akıcı olsun.
    keyFrameInterval: 1,
  });
  output.addVideoTrack(source, { frameRate: fps });
  await output.start();
  return {
    kind: 'webcodecs',
    mimeType: 'video/mp4',
    extension: 'mp4',
    realtime: false,
    add: (t) => source.add(t, 1 / fps),
    async finish() {
      source.close();
      await output.finalize();
      return new Blob([output.target.buffer!], { type: 'video/mp4' });
    },
    cancel: () => output.cancel(),
  };
}

/** MediaRecorder'ın desteklediği ilk biçim: Safari ve yeni Chrome'da MP4, değilse WebM. */
function recorderMimeType(): string | null {
  const candidates = [
    'video/mp4;codecs=avc1',
    'video/mp4',
    'video/webm;codecs=vp9',
    'video/webm;codecs=vp8',
    'video/webm',
  ];
  return candidates.find((m) => MediaRecorder.isTypeSupported(m)) ?? null;
}

/**
 * Yedek: MediaRecorder. Zaman damgası olarak duvar saati kullanılır; bu yüzden kareler gerçek
 * zamanlı eklenir (`add`, karenin zamanı gelene kadar bekler). Tuval `captureStream(0)` ile
 * yalnızca `requestFrame` çağrılınca kare verir.
 */
export function createRecorderSink(canvas: HTMLCanvasElement, fps: number): VideoSink | null {
  if (typeof MediaRecorder === 'undefined' || !canvas.captureStream) return null;
  const mimeType = recorderMimeType();
  if (!mimeType) return null;
  const stream = canvas.captureStream(0);
  const track = stream.getVideoTracks()[0] as CanvasCaptureMediaStreamTrack | undefined;
  if (!track) return null;
  const recorder = new MediaRecorder(stream, {
    mimeType,
    videoBitsPerSecond: Math.round(canvas.width * canvas.height * fps * 0.15),
  });
  const chunks: Blob[] = [];
  recorder.ondataavailable = (e) => {
    if (e.data.size > 0) chunks.push(e.data);
  };
  const stopped = new Promise<void>((resolve) => (recorder.onstop = () => resolve()));
  recorder.start();
  const start = performance.now();
  const stop = async () => {
    if (recorder.state !== 'inactive') recorder.stop();
    await stopped;
    track.stop();
  };
  const type = mimeType.split(';')[0]!;
  return {
    kind: 'mediarecorder',
    mimeType: type,
    extension: type === 'video/mp4' ? 'mp4' : 'webm',
    realtime: true,
    async add(t) {
      const wait = start + t * 1000 - performance.now();
      if (wait > 0) await new Promise((r) => setTimeout(r, wait));
      track.requestFrame();
    },
    async finish() {
      // Son karenin süresi kadar bekle ki kayda girsin.
      await new Promise((r) => setTimeout(r, 1000 / fps));
      await stop();
      return new Blob(chunks, { type });
    },
    cancel: stop,
  };
}

/** Kodlanmayı bekleyen en fazla kare: worker geride kalınca `add` bekler (bellek sınırı). */
const GIF_IN_FLIGHT = 4;

/**
 * GIF: kareler worker'da (gif.worker.ts) paletlenip yazılır. Kare süreleri zaman
 * damgalarından gelir; gerçek zamanlı ekleme gerekmez.
 */
export function createGifSink(canvas: HTMLCanvasElement, fps: number): VideoSink {
  const worker = new Worker(new URL('./gif.worker.ts', import.meta.url), { type: 'module' });
  const ctx = canvas.getContext('2d')!;
  const { width, height } = canvas;
  let inFlight = 0;
  let waiting: (() => void) | null = null;
  let done: ((bytes: Uint8Array) => void) | null = null;
  let failed: ((e: unknown) => void) | null = null;
  worker.onmessage = (e: MessageEvent<GifResponse>) => {
    if (e.data.type === 'ack') {
      inFlight--;
      waiting?.();
      waiting = null;
    } else {
      done?.(e.data.bytes);
    }
  };
  worker.onerror = (e) => failed?.(new Error(e.message));
  const post = (m: GifRequest, transfer: Transferable[] = []) => worker.postMessage(m, transfer);
  post({ type: 'start', width, height });
  return {
    kind: 'gif',
    mimeType: 'image/gif',
    extension: 'gif',
    realtime: false,
    async add(t) {
      const rgba = ctx.getImageData(0, 0, width, height).data;
      inFlight++;
      post({ type: 'frame', rgba, t }, [rgba.buffer]);
      if (inFlight >= GIF_IN_FLIGHT) await new Promise<void>((r) => (waiting = r));
    },
    async finish() {
      const bytes = await new Promise<Uint8Array>((resolve, reject) => {
        done = resolve;
        failed = reject;
        post({ type: 'finish', lastDelay: 1 / fps });
      });
      worker.terminate();
      return new Blob([bytes as Uint8Array<ArrayBuffer>], { type: 'image/gif' });
    },
    cancel: async () => worker.terminate(),
  };
}
