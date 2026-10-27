/**
 * Kaydırıcı oynatma: bir değerin [min, max] aralığında zamanla ilerlemesi. Saf fonksiyonlar;
 * saat (state/clock.ts) bunları her karede çağırır.
 */

/** Döngü: sona gelince başa sar. Bir kez: sonda dur. İleri-geri: uçlarda yön değiştir. */
export type PlayMode = 'loop' | 'once' | 'bounce';

export interface AnimationSettings {
  mode: PlayMode;
  /** Hız çarpanı; ×1'de aralık SWEEP_SECONDS saniyede taranır. */
  speed: number;
}

export const DEFAULT_ANIMATION: AnimationSettings = { mode: 'loop', speed: 1 };
export const PLAY_MODES: readonly PlayMode[] = ['loop', 'once', 'bounce'];
export const SPEEDS: readonly number[] = [0.25, 0.5, 1, 2, 4];
/** ×1 hızda aralığın bir uçtan öbür uca taranma süresi. */
export const SWEEP_SECONDS = 6;

export interface PlayState {
  value: number;
  /** +1 artıyor, −1 azalıyor (ileri-geri kipinde). */
  direction: 1 | -1;
}

/**
 * `seconds` kadar ilerletir. `done`: bir kez kipinde sona varıldı, oynatma durmalı.
 * Aralık dışındaki değer önce aralığa çekilir.
 */
export function advance(
  state: PlayState,
  range: readonly [number, number],
  settings: AnimationSettings,
  seconds: number,
): PlayState & { done: boolean } {
  const [min, max] = range;
  const span = max - min;
  if (!(span > 0)) return { ...state, done: true };
  const delta = (span * settings.speed * seconds) / SWEEP_SECONDS;
  let value = Math.min(max, Math.max(min, state.value));
  const direction = state.direction;

  switch (settings.mode) {
    case 'loop': {
      // Sondan başa sarar; tam sondaysa da başa geçer (sonsuza dek sonda kalmasın).
      const t = (value - min + delta) % span;
      value = min + (t < 0 ? t + span : t);
      return { value, direction: 1, done: false };
    }
    case 'once': {
      value += delta;
      if (value >= max) return { value: max, direction: 1, done: true };
      return { value, direction: 1, done: false };
    }
    case 'bounce': {
      // Faz: [0, 2·aralık) üzerinde tek yönlü hareket; ilk yarı ileri, ikinci yarı geri.
      // Büyük adımlarda (sekme gecikmesi) birden çok yansıma da doğru çıkar.
      const period = 2 * span;
      const x = value - min;
      const phase = ((((direction === 1 ? x : period - x) + delta) % period) + period) % period;
      return phase <= span
        ? { value: min + phase, direction: 1, done: false }
        : { value: min + period - phase, direction: -1, done: false };
    }
  }
}

/** Bir kez kipinde sondan başlatılırsa baştan başlar. */
export function startState(
  value: number,
  range: readonly [number, number],
  mode: PlayMode,
): PlayState {
  const [min, max] = range;
  const v = Math.min(max, Math.max(min, value));
  return { value: mode === 'once' && v >= max ? min : v, direction: 1 };
}
