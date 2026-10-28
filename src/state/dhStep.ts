import { create } from 'zustand';
import { compile } from '../core/compile.ts';
import type { DhValues } from '../core/dh.ts';
import type { ObjectsResolution } from './analyze.ts';

/**
 * Adım adım DH animasyonunun durumu (paylaşılmaz): hangi robot satırı, ilerleme t ∈ [0, 4n],
 * oynatma ve iki yönlü vurgu — tabloda üstüne gelinen satır (sahnede o satırın çerçevesi T₀ᵢ)
 * ve sahnede üstüne gelinen çerçeve (tabloda onu üreten satır).
 */
export interface DhStepState {
  id: string | null;
  t: number;
  playing: boolean;
  /** Saniyede adım */
  speed: number;
  tableRow: number | null;
  sceneFrame: number | null;
  start: (id: string) => void;
  stop: () => void;
  setT: (t: number) => void;
  setPlaying: (playing: boolean) => void;
  setTableRow: (row: number | null) => void;
  setSceneFrame: (frame: number | null) => void;
}

export const useDhStep = create<DhStepState>((set) => ({
  id: null,
  t: 0,
  playing: false,
  speed: 1,
  tableRow: null,
  sceneFrame: null,
  start: (id) => set({ id, t: 0, playing: false, tableRow: null, sceneFrame: null }),
  stop: () => set({ id: null, playing: false, tableRow: null, sceneFrame: null }),
  setT: (t) => set({ t }),
  setPlaying: (playing) => set({ playing }),
  setTableRow: (tableRow) => set((s) => (s.tableRow === tableRow ? s : { tableRow })),
  setSceneFrame: (sceneFrame) => set((s) => (s.sceneFrame === sceneFrame ? s : { sceneFrame })),
}));

/** Vurgulanan çerçeve (T₀ᵢ, i ≥ 1): sahnedeki öncelikli, yoksa tablodaki satırın çerçevesi. */
export function highlightedFrame(s: Pick<DhStepState, 'tableRow' | 'sceneFrame'>): number | null {
  if (s.sceneFrame !== null) return s.sceneFrame;
  return s.tableRow === null ? null : s.tableRow + 1;
}

/** Robot satırının sayısal tablosu (çözülemiyorsa null). */
export function robotValues(id: string, resolution: ObjectsResolution): DhValues[] | null {
  const e = resolution.entries[id];
  if (e?.kind !== 'robot' || resolution.issues[id]) return null;
  const v = (n: Parameters<typeof compile>[0]) => compile(n, [])(resolution.values);
  const rows = e.links.map((l) => ({
    theta: v(l.theta),
    d: v(l.d),
    a: v(l.a),
    alpha: v(l.alpha),
    convention: l.convention,
  }));
  return rows.every((r) => [r.theta, r.d, r.a, r.alpha].every(Number.isFinite)) ? rows : null;
}
