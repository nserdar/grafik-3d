import { create } from 'zustand';
import type { DhSettings, DhValues, JointType } from '../core/dh.ts';
import { jacobian, type IkJoint, type V3 } from '../core/jacobian.ts';
import { manipulability } from '../core/manipulability.ts';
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

/** Ucun hareket edebildiği düzlem (veri koordinatı): üzerindeki nokta ve birim normal. */
export interface MotionPlane {
  point: V3;
  normal: V3;
}

/**
 * Uç yalnızca bir yüzeyde hareket edebiliyorsa (J_v'nin genel rankı 2: düzlemsel kol ya da iki
 * eklemli uzaysal kol) o yüzeyin uçtaki teğet düzlemi; normal en küçük tekil değerin yönü
 * (tekil duruşta da sürekli). Düzlemsel kolda bu, kolun düzleminin kendisidir. Rank 3'te (uç
 * her yöne gidebilir) ya da tek eklemde null.
 */
export function motionPlane(
  rows: readonly DhValues[],
  joints: readonly JointType[],
): MotionPlane | null {
  const m = manipulability(rows, joints);
  if (m.rank !== 2) return null;
  return { point: jacobian(rows, joints).tip, normal: m.axes[2] };
}

/** Hedefi hareket düzlemine dik izdüşümle taşır (ekran düzleminde sürüklenen nokta için). */
export function projectToPlane(target: V3, plane: MotionPlane): V3 {
  const { point: p, normal: n } = plane;
  const d = (target[0] - p[0]) * n[0] + (target[1] - p[1]) * n[1] + (target[2] - p[2]) * n[2];
  return [target[0] - d * n[0], target[1] - d * n[1], target[2] - d * n[2]];
}
