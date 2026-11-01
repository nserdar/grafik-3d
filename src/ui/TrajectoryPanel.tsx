import { formatNumber } from '../core/format.ts';
import {
  MAX_BLEND,
  MAX_DURATION,
  MIN_BLEND,
  MIN_DURATION,
  peakScaling,
  PROFILES,
  type Profile,
  type TrajectorySettings,
} from '../core/trajectory.ts';
import { useT } from '../i18n/index.ts';
import { useObjects, type PlotObject } from '../state/objects.ts';
import {
  applyTrajectory,
  initialTrajectory,
  trajectoryFits,
  useTrajectory,
} from '../state/robotTrajectory.ts';
import type { JointView } from '../state/robotJoints.ts';
import { NumberField } from './NumberField.tsx';
import { TrajectoryPlots } from './TrajectoryPlots.tsx';

/**
 * Noktadan noktaya eklem yörüngesi: profil, süre, A ve B duruşları, oynatma/imleç ve q, q̇, q̈
 * grafikleri. İmleç robotu sürer (eklem kaydırıcılarını yazar); uç izi açıksa yol görünür.
 */
export function TrajectoryPanel({
  obj,
  joints,
}: {
  obj: PlotObject;
  joints: readonly JointView[];
}) {
  const t = useT();
  const s = t.robot;
  const update = useObjects((st) => st.update);
  const player = useTrajectory();
  const tr = obj.dh.trajectory;
  const usable = joints.length > 0 && joints.every((j) => j.paramId && j.nameLatex);
  const active = player.id === obj.id;
  const cursor = active ? player.t : 0;

  const write = (next: TrajectorySettings) =>
    update(obj.id, { dh: { ...obj.dh, trajectory: next } });
  const scrub = (v: number) => {
    player.set({ id: obj.id, t: v, playing: false });
    applyTrajectory(obj, v);
  };
  const toggle = (on: boolean) => {
    const dh = { ...obj.dh };
    delete dh.trajectory;
    player.set({ id: null, t: 0, playing: false });
    update(obj.id, { dh: on ? { ...dh, trajectory: initialTrajectory(joints) } : dh });
  };

  const fits = tr ? trajectoryFits(tr, joints) : false;
  const labels = joints.map((j) => `q${j.row + 1}`);
  const peak = tr ? peakScaling(tr.profile, tr.blend) : null;
  const largest = tr ? Math.max(...tr.a.map((q, i) => Math.abs(tr.b[i]! - q))) : 0;
  const outOfLimits =
    tr &&
    joints.some((j, i) => {
      if (!j.limits) return false;
      return [tr.a[i]!, tr.b[i]!].some((q) => q < j.limits![0] || q > j.limits![1]);
    });

  return (
    <div className="ik-panel" title={s.trajectoryHint}>
      <label className="field-check">
        <input
          type="checkbox"
          checked={Boolean(tr)}
          disabled={!usable}
          onChange={(e) => toggle(e.target.checked)}
        />
        {s.trajectory}
      </label>
      {tr && !fits && (
        <div className="geodesic-readout frame-warn">
          {s.trajectoryStale}{' '}
          <button type="button" className="text-button" onClick={() => toggle(true)}>
            {s.trajectoryReset}
          </button>
        </div>
      )}
      {tr && fits && peak && (
        <>
          <div className="rotation-fields">
            <select
              aria-label={s.profile}
              value={tr.profile}
              onChange={(e) => write({ ...tr, profile: e.target.value as Profile })}
            >
              {PROFILES.map((p) => (
                <option key={p} value={p}>
                  {s.profiles[p]}
                </option>
              ))}
            </select>
            <span className="rotation-label">T (s)</span>
            <NumberField
              value={tr.duration}
              decimals={2}
              label={s.duration}
              onCommit={(v) =>
                write({ ...tr, duration: Math.min(MAX_DURATION, Math.max(MIN_DURATION, v)) })
              }
            />
            {tr.profile === 'lspb' && (
              <>
                <span className="rotation-label">t_b/T</span>
                <NumberField
                  value={tr.blend}
                  decimals={2}
                  label={s.blend}
                  onCommit={(v) =>
                    write({ ...tr, blend: Math.min(MAX_BLEND, Math.max(MIN_BLEND, v)) })
                  }
                />
              </>
            )}
          </div>
          <table className="trajectory-poses">
            <tbody>
              {(['a', 'b'] as const).map((end) => (
                <tr key={end}>
                  <th scope="row">{end.toUpperCase()}</th>
                  {tr[end].map((q, i) => (
                    <td key={labels[i]}>
                      <NumberField
                        value={q}
                        label={`${end.toUpperCase()} ${labels[i]}`}
                        onCommit={(v) =>
                          write({
                            ...tr,
                            [end]: tr[end].map((x, k) => (k === i ? v : x)),
                          })
                        }
                      />
                    </td>
                  ))}
                  <td>
                    <button
                      type="button"
                      className="text-button"
                      title={s.captureHint}
                      onClick={() => write({ ...tr, [end]: joints.map((j) => j.value ?? 0) })}
                    >
                      {s.capture}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {outOfLimits && (
            <div className="geodesic-readout frame-warn" role="alert">
              ⚠ {s.trajectoryLimits}
            </div>
          )}
          <div className="dh-step-buttons">
            <button
              type="button"
              className="text-button"
              aria-label={active && player.playing ? t.dh.pause : t.dh.play}
              title={active && player.playing ? t.dh.pause : t.dh.play}
              onClick={() => {
                if (active && player.playing) return player.set({ playing: false });
                const from = cursor >= tr.duration ? 0 : cursor;
                player.set({ id: obj.id, t: from, playing: true });
              }}
            >
              {active && player.playing ? '⏸' : '▶'}
            </button>
            <input
              type="range"
              className="dh-step-range"
              min={0}
              max={tr.duration}
              step={tr.duration / 200}
              value={cursor}
              aria-label={s.trajectoryTime}
              onChange={(e) => scrub(Number(e.target.value))}
            />
          </div>
          <TrajectoryPlots tr={tr} labels={labels} t={cursor} onScrub={scrub} />
          <p className="geodesic-readout">
            {s.trajectoryPeaks(
              formatNumber((peak.ds * largest) / tr.duration, 3),
              formatNumber((peak.dds * largest) / tr.duration ** 2, 3),
            )}
          </p>
        </>
      )}
    </div>
  );
}
