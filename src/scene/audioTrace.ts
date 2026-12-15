import { cancelFrame, requestFrame } from './frames.ts';
import {
  BufferGeometry,
  Float32BufferAttribute,
  Group,
  Line,
  LineBasicMaterial,
  Mesh,
  MeshBasicMaterial,
  type Object3D,
  SphereGeometry,
} from 'three';
import {
  panOf,
  pitchOf,
  profileSummary,
  sliceProfile,
  zeroCrossings,
  type SliceAxis,
  type SliceProfile,
} from '../geometry/sonify.ts';
import type { SceneView } from './SceneView.ts';

export interface TraceOptions {
  axis: SliceAxis;
  c: number;
  /** Saniye. */
  duration: number;
}

export interface TraceHandle {
  stop: () => void;
  summary: ReturnType<typeof profileSummary> & { crossings: number; sweepAxis: 'x' | 'y' };
}

/** Sesin yüksekliği (tanımlı kısımda) ve geçişlerin yumuşaklığı. */
const VOLUME = 0.22;
const FADE = 0.015;
const TICK_VOLUME = 0.5;

let context: AudioContext | null = null;

/** Tek ses bağlamı; tarayıcılar ilk kullanıcı hareketinde açılmasını ister. */
async function audio(): Promise<AudioContext> {
  context ??= new AudioContext();
  if (context.state === 'suspended') {
    // İzin yoksa resume beklemede kalabilir: zaman ilerlemez, iz hiç bitmez
    await Promise.race([context.resume(), new Promise((r) => setTimeout(r, 1000))]);
  }
  if (context.state !== 'running') throw new Error('audio-suspended');
  return context;
}

/** Satırın ekrandaki yüzey ağı (veri koordinatında); grupta ilk (ana) ağ. */
function surfaceMesh(root: Object3D | undefined) {
  const mesh = root instanceof Mesh ? root : root?.children.find((c) => c instanceof Mesh);
  if (!(mesh instanceof Mesh)) return null;
  const pos = mesh.geometry.getAttribute('position');
  const index = mesh.geometry.getIndex();
  if (!pos || !index) return null;
  return {
    positions: pos.array as Float32Array,
    indices: Uint32Array.from(index.array as ArrayLike<number>),
  };
}

/**
 * Satırın `axis` = c dilimini sese çevirip çalar; sahnede dilim çizgisi ve üzerinde kayan
 * bir işaret gösterilir. Yüzey yoksa (henüz çizilmedi) null.
 */
export async function playTrace(
  view: SceneView,
  id: string,
  opts: TraceOptions,
  onEnd: () => void,
): Promise<TraceHandle | null> {
  const mesh = surfaceMesh(view.getObject(id));
  if (!mesh) return null;
  const bounds = view.getBounds();
  const sweepAxis = opts.axis === 'y' ? 'x' : 'y';
  const range = bounds[sweepAxis];
  const zRange = bounds.z;
  const profile = sliceProfile(mesh, opts.axis, opts.c, range);

  const ctx = await audio();
  const t0 = ctx.currentTime + 0.08;
  const n = profile.z.length;
  const dt = opts.duration / (n - 1);

  const osc = new OscillatorNode(ctx, { type: 'triangle' });
  const gain = new GainNode(ctx, { gain: 0 });
  const panner = new StereoPannerNode(ctx);
  osc.connect(gain).connect(panner).connect(ctx.destination);
  // İlk tanımlı değerden başla: perde boşluktan sonra kaymasın
  const first = profile.z.find(Number.isFinite) ?? 0;
  osc.frequency.setValueAtTime(pitchOf(first, zRange), t0);
  panner.pan.setValueAtTime(panOf(profile.sweep[0]!, range), t0);
  let on = false;
  for (let k = 0; k < n; k++) {
    const t = t0 + k * dt;
    const z = profile.z[k]!;
    panner.pan.linearRampToValueAtTime(panOf(profile.sweep[k]!, range), t);
    const defined = Number.isFinite(z);
    if (defined) osc.frequency.linearRampToValueAtTime(pitchOf(z, zRange), t);
    if (defined !== on) {
      // Kısa yumuşatma: tıkırtısız aç/kapa
      gain.gain.setValueAtTime(on ? VOLUME : 0, t);
      gain.gain.linearRampToValueAtTime(defined ? VOLUME : 0, t + FADE);
      on = defined;
    }
  }
  const end = t0 + opts.duration;
  gain.gain.setValueAtTime(on ? VOLUME : 0, end);
  gain.gain.linearRampToValueAtTime(0, end + FADE);

  // z = 0 geçişleri: kısa gürültü tıkı, o anki konumda
  const crossings = zeroCrossings(profile.z);
  const tick = tickBuffer(ctx);
  const ticks = crossings.map((k) => {
    const src = new AudioBufferSourceNode(ctx, { buffer: tick });
    const tickPan = new StereoPannerNode(ctx, { pan: panOf(profile.sweep[k]!, range) });
    const tickGain = new GainNode(ctx, { gain: TICK_VOLUME });
    src.connect(tickGain).connect(tickPan).connect(ctx.destination);
    src.start(t0 + k * dt);
    return src;
  });
  osc.start(t0);
  osc.stop(end + 2 * FADE);

  // Sahnede: dilim çizgisi ve kayan işaret
  const overlay = traceOverlay(view, profile, opts);
  view.addOverlay(overlay.group);
  let frame = 0;
  let stopped = false;
  const stop = () => {
    if (stopped) return;
    stopped = true;
    cancelFrame(frame);
    try {
      gain.gain.cancelScheduledValues(ctx.currentTime);
      gain.gain.setValueAtTime(0, ctx.currentTime);
      osc.stop();
      ticks.forEach((s) => s.stop());
    } catch {
      // zaten durmuş
    }
    view.removeOverlay(overlay.group);
    onEnd();
  };
  const animate = () => {
    const k = (ctx.currentTime - t0) / dt;
    if (k >= n - 1 + FADE / dt) {
      stop();
      return;
    }
    overlay.moveTo(Math.max(0, k));
    view.requestRender();
    frame = requestFrame(animate);
  };
  frame = requestFrame(animate);

  return {
    stop,
    summary: { ...profileSummary(profile), crossings: crossings.length, sweepAxis },
  };
}

/** 8 ms sönümlenen gürültü: z = 0 geçişi. */
function tickBuffer(ctx: AudioContext): AudioBuffer {
  const len = Math.round(ctx.sampleRate * 0.008);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  return buf;
}

/** Dilim çizgisi (tanımlı parçalar) ve kayan küre; dünya koordinatında. */
function traceOverlay(view: SceneView, profile: SliceProfile, opts: TraceOptions) {
  const k3 = view.getScale();
  const point = (s: number, z: number): [number, number, number] =>
    opts.axis === 'y'
      ? [s * k3[0], opts.c * k3[1], z * k3[2]]
      : [opts.c * k3[0], s * k3[1], z * k3[2]];
  const group = new Group();
  const material = new LineBasicMaterial({ color: 0xff8c1a, depthTest: false, transparent: true });
  let run: number[] = [];
  const flush = () => {
    if (run.length >= 6) {
      const g = new BufferGeometry();
      g.setAttribute('position', new Float32BufferAttribute(run, 3));
      const line = new Line(g, material);
      line.renderOrder = 20;
      group.add(line);
    }
    run = [];
  };
  profile.z.forEach((z, k) => {
    if (Number.isFinite(z)) run.push(...point(profile.sweep[k]!, z));
    else flush();
  });
  flush();

  const span = Math.max(
    ...(['x', 'y', 'z'] as const).map((a) => {
      const b = view.worldBounds()[a];
      return b[1] - b[0];
    }),
  );
  const marker = new Mesh(
    new SphereGeometry(span * 0.015, 16, 12),
    new MeshBasicMaterial({ color: 0xff8c1a, depthTest: false, transparent: true }),
  );
  marker.renderOrder = 21;
  group.add(marker);

  const moveTo = (k: number) => {
    const i = Math.min(profile.z.length - 2, Math.floor(k));
    const f = k - i;
    const za = profile.z[i]!;
    const zb = profile.z[i + 1]!;
    const s = profile.sweep[i]! + f * (profile.sweep[i + 1]! - profile.sweep[i]!);
    const z = Number.isFinite(za) && Number.isFinite(zb) ? za + f * (zb - za) : f < 0.5 ? za : zb;
    marker.visible = Number.isFinite(z);
    if (marker.visible) marker.position.set(...point(s, z));
  };
  moveTo(0);
  return { group, moveTo };
}
