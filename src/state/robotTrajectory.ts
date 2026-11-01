import { create } from 'zustand';
import { formatNumber } from '../core/format.ts';
import { sampleTrajectory, type TrajectorySettings } from '../core/trajectory.ts';
import { resolveObjects } from './analyze.ts';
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
  const { q } = sampleTrajectory(tr, t);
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
    const s = useTrajectory.getState();
    const obj = useObjects.getState().objects.find((o) => o.id === s.id);
    const tr = obj?.dh.trajectory;
    if (!s.playing || !obj || !tr) {
      frame = 0;
      if (s.playing) useTrajectory.getState().set({ playing: false });
      return;
    }
    const t = Math.min(tr.duration, s.t + (now - last) / 1000);
    last = now;
    applyTrajectory(obj, t);
    const done = t >= tr.duration;
    useTrajectory.getState().set(done ? { t, playing: false } : { t });
    frame = done ? 0 : requestAnimationFrame(tick);
  };
  const stop = useTrajectory.subscribe((s, prev) => {
    if (s.playing && !prev.playing && !frame) {
      last = performance.now();
      frame = requestAnimationFrame(tick);
    }
  });
  return () => {
    cancelAnimationFrame(frame);
    stop();
  };
}
