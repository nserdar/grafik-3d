import { create } from 'zustand';
import type { DhSettings } from '../core/dh.ts';
import type { IkJoint } from '../core/jacobian.ts';
import type { JointView } from './robotJoints.ts';

/**
 * Uçtan sürükleme (paylaşılmaz): hangi robot, sürükleme anındaki hedef (veri koordinatı) ve
 * son çözümün kalan hatası. `reachable` false ise hedef ulaşılamıyor (sahnede kırmızı çizgi).
 */
export const useRobotDrag = create<{
  id: string | null;
  target: [number, number, number] | null;
  error: number | null;
  reachable: boolean;
  setId: (id: string | null) => void;
  setSolve: (s: {
    target: [number, number, number] | null;
    error: number | null;
    reachable: boolean;
  }) => void;
}>((set) => ({
  id: null,
  target: null,
  error: null,
  reachable: true,
  setId: (id) => set({ id, target: null, error: null, reachable: true }),
  setSolve: (s) => set(s),
}));

/**
 * Sürüklemede çözülecek eklemler: hepsi kaydırıcılı ayrı parametreler olmalı (aynı q iki satırda
 * ise hücre türevi 1 değildir). Uygun değilse null.
 */
export function ikJoints(joints: readonly JointView[]): IkJoint[] | null {
  if (joints.length === 0) return null;
  const names = new Set(joints.map((j) => j.name));
  if (names.size !== joints.length) return null;
  const out: IkJoint[] = [];
  for (const j of joints) {
    if (!j.paramId || j.value === null) return null;
    out.push({ row: j.row, joint: j.joint, value: j.value, limits: j.limits });
  }
  return out;
}

/** Kolun boyu ölçeği: bağ uzunluklarının toplamı (görev adımı ve tolerans için). */
export function armScale(dh: DhSettings, values: { a: number; d: number }[]): number {
  const sum = values.reduce((s, v) => s + Math.abs(v.a) + Math.abs(v.d), 0);
  return dh.rows.length > 0 && sum > 1e-6 ? sum : 1;
}
