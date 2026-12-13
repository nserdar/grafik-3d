import type { SceneView } from '../scene/SceneView.ts';
import { setManualClock, tick, tickAnimators } from '../state/clock.ts';
import { useDhStep } from '../state/dhStep.ts';
import { useTrajectory } from '../state/robotTrajectory.ts';
import { useObjects } from '../state/objects.ts';
import { usePresentation } from '../state/presentation.ts';
import { keyframePose, type CameraPose } from '../scene/views.ts';
import { getMeshClient } from '../worker/client.ts';
import { FrameCapture } from './capture.ts';
import { createGifSink, createMp4Sink, createRecorderSink, type VideoSink } from './encode.ts';
import {
  COUNTDOWN_SECONDS,
  frameCount,
  outputSpec,
  turnAt,
  videoFileName,
  type RecordSettings,
} from './plan.ts';

export type RecordProgress =
  | { phase: 'countdown'; seconds: number }
  | { phase: 'recording'; fraction: number }
  | { phase: 'finishing' };

export interface RecordResult {
  blob: Blob;
  fileName: string;
  /** Hangi kodlayıcıyla yazıldı (yedeğe düşüldüyse arayüz söyler). */
  encoder: VideoSink['kind'];
}

/** Kaydı dışarıdan yönetir: stop() o ana kadarkini dosyaya yazar, cancel() atar. */
export class RecordControl {
  stopped = false;
  cancelled = false;
  stop() {
    this.stopped = true;
  }
  cancel() {
    this.cancelled = true;
  }
}

export class RecordCancelled extends Error {
  constructor() {
    super('cancelled');
  }
}

export class RecordUnsupported extends Error {
  constructor() {
    super('unsupported');
  }
}

/**
 * Sahneyi video olarak kaydeder.
 *
 * render kipi: saat elle sürülür. Her karede oynatılan kaydırıcılar 1/fps ilerletilir, worker'daki
 * ağların bitmesi beklenir, kare çekilir. Oynatma sırasında da ağlar tam çözünürlüktedir.
 * Kayıt bitince kaydırıcılar başladıkları değere döner, oynatma sürer.
 *
 * live kipi: geri sayımdan sonra ekranda olan gerçek zamanlı kaydedilir; kullanıcı sahneyi
 * döndürebilir, kaydırıcıları oynatabilir.
 */
export async function record(
  view: SceneView,
  settings: RecordSettings,
  control: RecordControl,
  onProgress: (p: RecordProgress) => void,
): Promise<RecordResult> {
  const { width, height, fps } = outputSpec(settings);
  // Bundan sonra settings.fps biçimin gerçek kare hızıdır (GIF'te 15).
  settings = { ...settings, fps };
  const capture = new FrameCapture(view, width, height, settings.watermark);
  let sink: VideoSink | null = null;
  try {
    if (settings.mode === 'live') await countdown(control, onProgress);
    sink =
      settings.format === 'gif'
        ? createGifSink(capture.canvas, fps)
        : ((await createMp4Sink(capture.canvas, fps)) ?? createRecorderSink(capture.canvas, fps));
    if (!sink) throw new RecordUnsupported();
    if (settings.mode === 'render')
      await renderFrames(view, settings, capture, sink, control, onProgress);
    else await liveFrames(view, settings, capture, sink, control, onProgress);
    if (control.cancelled) throw new RecordCancelled();
    onProgress({ phase: 'finishing' });
    const blob = await sink.finish();
    return { blob, fileName: videoFileName(new Date(), sink.extension), encoder: sink.kind };
  } catch (e) {
    await sink?.cancel().catch(() => {});
    throw e;
  } finally {
    capture.dispose();
  }
}

async function countdown(control: RecordControl, onProgress: (p: RecordProgress) => void) {
  for (let s = COUNTDOWN_SECONDS; s > 0; s--) {
    onProgress({ phase: 'countdown', seconds: s });
    await new Promise((r) => setTimeout(r, 1000));
    if (control.cancelled || control.stopped) throw new RecordCancelled();
  }
}

async function renderFrames(
  view: SceneView,
  settings: RecordSettings,
  capture: FrameCapture,
  sink: VideoSink,
  control: RecordControl,
  onProgress: (p: RecordProgress) => void,
) {
  const store = useObjects.getState();
  const playing = Object.keys(store.playing);
  // Tüm satırlar: yörünge eklem kaydırıcılarını da yazar (oynatılmasalar bile)
  const startLatex = Object.fromEntries(store.objects.map((o) => [o.id, o.latex]));
  const dhStep = useDhStep.getState();
  const startStep = { t: dhStep.t, playing: dhStep.playing };
  const trajectory = useTrajectory.getState();
  const startTrajectory = { t: trajectory.t, playing: trajectory.playing };
  const client = getMeshClient();
  const frames = frameCount(settings);
  const aspect = capture.width / capture.height;
  const orbit = settings.camera === 'orbit';
  const distance = view.captureDistance(aspect, orbit);
  const keyframes = settings.camera === 'steps' ? stepPoses(view, aspect) : null;
  setManualClock(true);
  view.setControlsEnabled(false);
  try {
    // Oynatılan satırlar kaba çözünürlükteydi: elle saate geçince tam çözünürlükleri gelsin.
    await client.idle();
    for (let i = 0; i < frames; i++) {
      if (control.cancelled || control.stopped) return;
      if (i > 0) {
        tick(1 / settings.fps);
        tickAnimators(1 / settings.fps);
        // Katmanlar (adım adım çerçeveleri, iz) bir sonraki karede kurulur
        await nextFrame();
        await client.idle();
      }
      capture.capture(
        keyframes
          ? keyframePose(keyframes, frames > 1 ? i / (frames - 1) : 0)
          : view.orbitPose(turnAt(i, frames, orbit), distance),
      );
      await sink.add(i / settings.fps);
      onProgress({ phase: 'recording', fraction: (i + 1) / frames });
    }
  } finally {
    setManualClock(false);
    view.setControlsEnabled(true);
    const s = useObjects.getState();
    // Silinmemiş ve değişmiş satırlar başlangıç değerine döner
    const restore = Object.fromEntries(
      s.objects
        .filter((o) => startLatex[o.id] !== undefined && startLatex[o.id] !== o.latex)
        .map((o) => [o.id, startLatex[o.id]!]),
    );
    if (Object.keys(restore).length) s.setLatex(restore);
    for (const id of playing) s.setPlaying(id, true);
    if (useDhStep.getState().id === dhStep.id) useDhStep.setState(startStep);
    if (useTrajectory.getState().id === trajectory.id)
      useTrajectory.getState().set(startTrajectory);
  }
}

function liveFrames(
  view: SceneView,
  settings: RecordSettings,
  capture: FrameCapture,
  sink: VideoSink,
  control: RecordControl,
  onProgress: (p: RecordProgress) => void,
): Promise<void> {
  const aspect = capture.width / capture.height;
  const start = performance.now();
  return new Promise((resolve, reject) => {
    let busy = false;
    let failed = false;
    // Ekran 120 Hz olabilir: kareler en fazla seçilen kare hızında alınır.
    let last = -Infinity;
    const loop = (now: number) => {
      if (failed) return;
      const t = (now - start) / 1000;
      if (t >= settings.duration || control.stopped || control.cancelled) {
        // Son kare kodlayıcıya ulaşsın
        const wait = () => (busy ? setTimeout(wait, 10) : resolve());
        wait();
        return;
      }
      // Kodlayıcı yetişemezse kare atlanır (zaman damgaları gerçek kalır).
      if (!busy && t - last >= 0.9 / settings.fps) {
        busy = true;
        last = t;
        // Kullanıcı yakınlaştırmış olabilir: uzaklık her karede ekrandan.
        capture.capture(view.orbitPose(0, view.captureDistance(aspect, false)));
        sink.add(t).then(
          () => (busy = false),
          (e: unknown) => {
            failed = true;
            reject(e);
          },
        );
      }
      onProgress({ phase: 'recording', fraction: t / settings.duration });
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  });
}

/**
 * Sunum adımlarının kameraları, video en-boy oranına uyarlanmış: her duruşun uzaklığı
 * ekrandaki sığdırmadan videodakine geçerken aynı oranda ölçeklenir. Kamerasız adımlar atlanır;
 * hiç yoksa ekrandaki duruş.
 */
export function stepPoses(view: SceneView, aspect: number): CameraPose[] {
  const now = view.getCamera();
  const d0 = Math.hypot(...now.position.map((v, i) => v - now.target[i]!));
  const k = d0 > 0 ? view.captureDistance(aspect, false) / d0 : 1;
  const poses = usePresentation
    .getState()
    .steps.flatMap((s) => (s.camera ? [s.camera] : []))
    .map(({ position, target }) => ({
      target,
      position: position.map(
        (v, i) => target[i]! + (v - target[i]!) * k,
      ) as unknown as CameraPose['position'],
    }));
  return poses.length > 0 ? poses : [view.orbitPose(0, view.captureDistance(aspect, false))];
}

const nextFrame = () => new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
