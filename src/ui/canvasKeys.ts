import type { ViewPreset } from '../scene/views.ts';

/**
 * Tuval odaktayken tuşların karşılığı (klavyeyle gezinme). Shift ince adım verir.
 *   ← →  döndür (z ekseni etrafında)      ↑ ↓  eğ (dikey açı)
 *   + −  yakınlaş / uzaklaş               W A S D  kaydır
 *   0 / Home ana görünüm, 1–4 üst / ön / yan / izometrik, ? özet ve tuşlar
 *   J L, I K  probu taşı (eğride t, parametrik yüzeyde u, v)   [ ]  probun yönünü çevir
 */
export type CanvasAction =
  | { type: 'orbit'; azimuth: number; elevation: number }
  | { type: 'zoom'; factor: number }
  | { type: 'pan'; dx: number; dy: number }
  | { type: 'view'; preset: ViewPreset }
  | { type: 'probe'; dx: number; dy: number; turn: number }
  | { type: 'describe' };

const DEG = Math.PI / 180;
const PRESETS: Record<string, ViewPreset> = { '1': 'top', '2': 'front', '3': 'side', '4': 'iso' };

export function canvasAction(e: {
  key: string;
  shiftKey: boolean;
  altKey: boolean;
  ctrlKey: boolean;
  metaKey: boolean;
}): CanvasAction | null {
  // Tarayıcı ve sistem kısayolları (Ctrl/Cmd + …) olduğu gibi kalsın
  if (e.ctrlKey || e.metaKey || e.altKey) return null;
  const fine = e.shiftKey;
  const turn = (fine ? 5 : 15) * DEG;
  const tilt = (fine ? 3 : 10) * DEG;
  const pan = fine ? 0.03 : 0.1;
  const zoom = fine ? 0.95 : 0.8;
  const step = fine ? 0.2 : 1;
  switch (e.key) {
    case 'ArrowLeft':
      return { type: 'orbit', azimuth: -turn, elevation: 0 };
    case 'ArrowRight':
      return { type: 'orbit', azimuth: turn, elevation: 0 };
    case 'ArrowUp':
      return { type: 'orbit', azimuth: 0, elevation: tilt };
    case 'ArrowDown':
      return { type: 'orbit', azimuth: 0, elevation: -tilt };
    case '+':
    case '=':
      return { type: 'zoom', factor: zoom };
    case '-':
    case '_':
      return { type: 'zoom', factor: 1 / zoom };
  }
  switch (e.key.toLowerCase()) {
    case 'w':
      return { type: 'pan', dx: 0, dy: pan };
    case 's':
      return { type: 'pan', dx: 0, dy: -pan };
    case 'a':
      return { type: 'pan', dx: -pan, dy: 0 };
    case 'd':
      return { type: 'pan', dx: pan, dy: 0 };
    case '0':
    case 'home':
      return { type: 'view', preset: 'home' };
    case '?':
      return { type: 'describe' };
    case 'j':
      return { type: 'probe', dx: -step, dy: 0, turn: 0 };
    case 'l':
      return { type: 'probe', dx: step, dy: 0, turn: 0 };
    case 'i':
      return { type: 'probe', dx: 0, dy: step, turn: 0 };
    case 'k':
      return { type: 'probe', dx: 0, dy: -step, turn: 0 };
    case '[':
    case '{':
      return { type: 'probe', dx: 0, dy: 0, turn: turn };
    case ']':
    case '}':
      return { type: 'probe', dx: 0, dy: 0, turn: -turn };
  }
  const preset = PRESETS[e.key];
  return preset ? { type: 'view', preset } : null;
}
