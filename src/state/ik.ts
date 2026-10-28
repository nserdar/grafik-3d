import { create } from 'zustand';
import type { DhSettings } from '../core/dh.ts';
import { evaluateConstant } from './analyze.ts';
import { cellSymbol } from './robotJoints.ts';

/**
 * Düzlemsel ters kinematik: robot satırının tablosu düzlemsel 2R/3R ise (standart DH, döner
 * eklemler, θ hücresi bir ad, d = 0, α = 0, a sabit ve pozitif) bağ uzunlukları; değilse null.
 */
export function planarArm(dh: DhSettings): number[] | null {
  const { rows } = dh;
  if (rows.length < 2 || rows.length > 3) return null;
  const a: number[] = [];
  for (const r of rows) {
    if (r.convention !== 'std' || r.joint !== 'R' || !cellSymbol(r.theta)) return null;
    if (evaluateConstant(r.d) !== 0 || evaluateConstant(r.alpha) !== 0) return null;
    const len = evaluateConstant(r.a);
    if (!(len > 0)) return null;
    a.push(len);
  }
  return a;
}

/** Etkin IK hedefi (paylaşılmaz): hangi robot, hedef (x, y) ve 3R'de uç yönelimi φ. */
export const useIk = create<{
  id: string | null;
  target: [number, number, number];
  start: (id: string, target: [number, number, number]) => void;
  stop: () => void;
  setTarget: (target: [number, number, number]) => void;
}>((set) => ({
  id: null,
  target: [1, 1, 0],
  start: (id, target) => set({ id, target }),
  stop: () => set({ id: null }),
  setTarget: (target) => set({ target }),
}));
