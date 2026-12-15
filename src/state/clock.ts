import { cancelFrame, requestFrame } from '../scene/frames.ts';
import { advance, startState, type PlayState } from '../core/animate.ts';
import { formatNumber } from '../core/format.ts';
import { niceStep } from '../core/ticks.ts';
import { entryOf, resolveObjects, sliderOf } from './analyze.ts';
import { useObjects } from './objects.ts';

/**
 * Tek merkezi saat: oynatılan tüm kaydırıcılar aynı karede, aynı süre kadar ilerler ve
 * değişiklikler tek bir store güncellemesiyle yazılır (sahne karede bir kez eşitlenir).
 *
 * `tick(seconds)` saatten bağımsızdır: tarayıcıda requestAnimationFrame sürer, video kaydı
 * gibi işlerde sabit adımlarla elle çağrılabilir.
 */

/** Bir kare en fazla bu kadar ilerletir (sekme arka plandan dönünce sıçramasın). */
const MAX_FRAME_SECONDS = 0.1;

interface Track {
  state: PlayState;
  /** En son yazılan (yuvarlanmış) değer: satır elle değiştirilirse fark buradan anlaşılır. */
  written: number;
}

const tracks = new Map<string, Track>();

/**
 * Elle sürülen saat (video kaydı): requestAnimationFrame döngüsü ilerletmez, kare kare
 * `tick` çağrılır; oynatma sırasında da ağlar tam çözünürlükte üretilir.
 */
let manual = false;

const manualListeners = new Set<() => void>();

export function setManualClock(on: boolean) {
  if (manual === on) return;
  manual = on;
  for (const l of manualListeners) l();
}

/** Kip değişince (ör. oynatılan satırlar tam çözünürlüğe geçsin diye) haber verir. */
export function onManualClockChange(listener: () => void): () => void {
  manualListeners.add(listener);
  return () => manualListeners.delete(listener);
}

export function isManualClock(): boolean {
  return manual;
}

/**
 * Kaydırıcı dışında zamanla ilerleyen oynatıcılar (adım adım DH, eklem yörüngesi). Kendi
 * requestAnimationFrame döngüleri vardır; elle saatte (video kaydı) onlar durur ve kayıt
 * her karede `tickAnimators` ile aynı sabit adımla ilerletir.
 */
type Animator = (seconds: number) => void;
const animators = new Set<Animator>();

export function registerAnimator(animator: Animator): () => void {
  animators.add(animator);
  return () => animators.delete(animator);
}

/** Kayıtlı oynatıcıları `seconds` kadar ilerletir (yalnızca oynayanlar ilerler). */
export function tickAnimators(seconds: number) {
  for (const a of animators) a(seconds);
}

/** Oynatılan kaydırıcıları `seconds` kadar ilerletir. */
export function tick(seconds: number) {
  const store = useObjects.getState();
  const ids = Object.keys(store.playing);
  if (ids.length === 0) return;
  const resolution = resolveObjects(store.objects);
  const latex: Record<string, string> = {};

  for (const id of ids) {
    const obj = store.objects.find((o) => o.id === id);
    const slider = obj && sliderOf(obj, entryOf(obj, resolution), resolution.values);
    if (!obj || !slider) {
      store.setPlaying(id, false);
      continue;
    }
    const range = [slider.min, slider.max] as const;
    const step = niceStep(slider.max - slider.min, 200);
    let track = tracks.get(id);
    // İlk kare ya da değer elle değiştirildi: yazılı değerden devam et.
    if (!track || Math.abs(track.written - slider.value) > step / 2) {
      track = { state: startState(slider.value, range, obj.animation.mode), written: slider.value };
    }
    const next = advance(track.state, range, obj.animation, seconds);
    const decimals = Math.max(0, -Math.floor(Math.log10(step)));
    const text = formatNumber(next.value, decimals);
    tracks.set(id, { state: next, written: Number(text) });
    latex[id] = `${slider.nameLatex}=${text}`;
    if (next.done) store.setPlaying(id, false);
  }
  store.setLatex(latex);
  for (const id of tracks.keys()) {
    if (!useObjects.getState().playing[id]) tracks.delete(id);
  }
}

/** Oynatma varken requestAnimationFrame döngüsünü çalıştırır; durdurmak için dönen fonksiyon. */
export function startClock(): () => void {
  let frame = 0;
  let last = 0;
  const loop = (now: number) => {
    const seconds = last ? Math.min(MAX_FRAME_SECONDS, (now - last) / 1000) : 0;
    last = now;
    if (!manual) tick(seconds);
    frame = Object.keys(useObjects.getState().playing).length > 0 ? requestFrame(loop) : 0;
    if (!frame) last = 0;
  };
  const ensure = () => {
    if (!frame && Object.keys(useObjects.getState().playing).length > 0) {
      frame = requestFrame(loop);
    }
  };
  ensure();
  const unsubscribe = useObjects.subscribe((s, prev) => {
    if (s.playing !== prev.playing) ensure();
  });
  return () => {
    unsubscribe();
    cancelFrame(frame);
    frame = 0;
    tracks.clear();
  };
}
