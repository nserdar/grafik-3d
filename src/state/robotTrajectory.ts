import { cancelFrame, requestFrame } from '../scene/frames.ts';
import { create } from 'zustand';
import { formatNumber } from '../core/format.ts';
import { cartesianPath, type CartesianPath } from '../core/cartesianPath.ts';
import { samplePath, sampleTrajectory, type TrajectorySettings } from '../core/trajectory.ts';
import { resolveObjects } from './analyze.ts';
import { robotValues } from './dhStep.ts';
import { ikJoints } from './robotDrag.ts';
import { isManualClock, registerAnimator } from './clock.ts';
import { useObjects, type PlotObject } from './objects.ts';
import { robotJoints, type JointView } from './robotJoints.ts';

/** Oynatma durumu (paylaşılmaz): hangi robot, imleç t ve oynuyor mu. */
export const useTrajectory = create<{
  id: string | null;
  t: number;
  playing: boolean;
  set: (patch: { id?: string | null; t?: number; playing?: boolean }) => void;
}>((set) => ({
  id: null,
  t: 0,
  playing: false,
  set: (patch) => set(patch),
}));

const DECIMALS = 4;

/** Yeni yörünge: A şimdiki duruş, B üst limite doğru yarı yol (limit yoksa +1). */
export function initialTrajectory(joints: readonly JointView[]): TrajectorySettings {
  const a = joints.map((j) => j.value ?? 0);
  const b = joints.map((j, i) => (j.limits ? a[i]! + (j.limits[1] - a[i]!) / 2 : a[i]! + 1));
  return { profile: 'quintic', duration: 2, blend: 1 / 3, a, b };
}

/** Yörünge bu eklemlerle uyumlu mu (eklem sayısı aynı, hepsi kaydırıcılı)? */
export function trajectoryFits(tr: TrajectorySettings, joints: readonly JointView[]): boolean {
  return tr.a.length === joints.length && joints.every((j) => j.paramId && j.nameLatex);
}

/** t anının duruşunu eklem kaydırıcılarına yazar. */
export function applyTrajectory(obj: PlotObject, t: number) {
  const tr = obj.dh.trajectory;
  if (!tr) return;
  const { objects, setLatex } = useObjects.getState();
  const joints = robotJoints(obj, objects, resolveObjects(objects));
  if (!trajectoryFits(tr, joints)) return;
  const { q } = trajectorySampler(obj, tr)(t);
  const latex: Record<string, string> = {};
  joints.forEach((j, i) => {
    latex[j.paramId!] = `${j.nameLatex}=${formatNumber(q[i]!, DECIMALS)}`;
  });
  setLatex(latex);
}

/** Oynatıcı: gerçek zamanla imleci ilerletir ve duruşu yazar; dönen işlev durdurur. */
export function startTrajectoryPlayer(): () => void {
  let frame = 0;
  let last = 0;
  const tick = (now: number) => {
    // Elle saatte (video kaydı) kayıt ilerletir; döngü yalnızca bekler
    if (!isManualClock()) advanceTrajectory((now - last) / 1000);
    last = now;
    frame = useTrajectory.getState().playing ? requestFrame(tick) : 0;
  };
  const unregister = registerAnimator(advanceTrajectory);
  const stop = useTrajectory.subscribe((s, prev) => {
    if (s.playing && !prev.playing && !frame) {
      last = performance.now();
      frame = requestFrame(tick);
    }
  });
  return () => {
    cancelFrame(frame);
    stop();
    unregister();
  };
}

/** Oynuyorsa imleci `seconds` ilerletir ve duruşu yazar; sonda durur. */
export function advanceTrajectory(seconds: number) {
  const s = useTrajectory.getState();
  if (!s.playing) return;
  const obj = useObjects.getState().objects.find((o) => o.id === s.id);
  const tr = obj?.dh.trajectory;
  if (!obj || !tr) {
    useTrajectory.getState().set({ playing: false });
    return;
  }
  const t = Math.min(tr.duration, s.t + seconds);
  applyTrajectory(obj, t);
  useTrajectory.getState().set(t >= tr.duration ? { t, playing: false } : { t });
}

const pathCache = new Map<string, CartesianPath>();

/**
 * Kartezyen yörüngenin eklem yolu (önbellekli): anahtar, eklem hücreleri sıfırlanmış sayısal tablo
 * + A, B; böylece oynatma sırasında eklem kaydırıcıları değişince yeniden hesaplanmaz.
 */
export function cartesianFor(obj: PlotObject, tr: TrajectorySettings): CartesianPath | null {
  const { objects } = useObjects.getState();
  const resolution = resolveObjects(objects);
  const rows = robotValues(obj.id, resolution);
  const ik = ikJoints(robotJoints(obj, objects, resolution));
  if (!rows || !ik || ik.length !== tr.a.length || tr.b.length !== tr.a.length) return null;
  const template = rows.map((r, i) => {
    const j = ik.find((x) => x.row === i);
    return j ? { ...r, [j.joint === 'R' ? 'theta' : 'd']: 0 } : r;
  });
  const types = obj.dh.rows.map((r) => r.joint);
  const key = JSON.stringify([template, types, ik.map((j) => [j.row, j.limits]), tr.a, tr.b]);
  let path = pathCache.get(key);
  if (!path) {
    path = cartesianPath(template, types, ik, tr.a, tr.b);
    if (pathCache.size > 16) pathCache.clear();
    pathCache.set(key, path);
  }
  return path;
}

/** t → (q, q̇, q̈): eklem uzayında doğrudan, Kartezyende IK yol tablosundan. */
export function trajectorySampler(
  obj: PlotObject,
  tr: TrajectorySettings,
): (t: number) => { q: number[]; dq: number[]; ddq: number[] } {
  const path = tr.space === 'cartesian' ? cartesianFor(obj, tr) : null;
  return path ? (t) => samplePath(tr, t, path.path) : (t) => sampleTrajectory(tr, t);
}
