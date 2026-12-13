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
  cartesianFor,
  initialTrajectory,
  trajectoryFits,
  trajectorySampler,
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
  const cartesian = tr && fits && tr.space === 'cartesian' ? cartesianFor(obj, tr) : null;
  const sample = tr && fits ? trajectorySampler(obj, tr) : null;
  const peak = tr ? peakScaling(tr.profile, tr.blend) : null;
  const largest = tr ? Math.max(...tr.a.map((q, i) => Math.abs(tr.b[i]! - q))) : 0;
  // Kartezyende eklem hızları yolun geometrisine bağlı: tepe değerler örneklerden
  const peaks = (() => {
    if (!tr || !peak) return null;
    if (!cartesian || !sample)
      return { v: (peak.ds * largest) / tr.duration, a: (peak.dds * largest) / tr.duration ** 2 };
    let v = 0;
    let a = 0;
    for (let i = 0; i <= 200; i++) {
      const p = sample((i / 200) * tr.duration);
      v = Math.max(v, ...p.dq.map(Math.abs));
      a = Math.max(a, ...p.ddq.map(Math.abs));
    }
    return { v, a };
  })();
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
            <select
              aria-label={s.trajectorySpace}
              title={s.trajectorySpaceHint}
              value={tr.space ?? 'joint'}
              onChange={(e) => {
                const next = { ...tr };
                delete next.space;
                write(e.target.value === 'cartesian' ? { ...next, space: 'cartesian' } : next);
              }}
            >
              {(['joint', 'cartesian'] as const).map((k) => (
                <option key={k} value={k}>
                  {s.trajectorySpaces[k]}
                </option>
              ))}
            </select>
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
          {cartesian && (
            <p
              className={`geodesic-readout${cartesian.deviation > 1e-3 || cartesian.endMismatch > 1e-2 ? ' frame-warn' : ''}`}
            >
              {s.cartesianReadout(
                formatNumber(Math.hypot(...cartesian.to.map((c, i) => c - cartesian.from[i]!)), 3),
                formatNumber(cartesian.deviation, 4),
                formatNumber(cartesian.endMismatch, 3),
              )}
              {cartesian.endMismatch > 1e-2 && <> {s.cartesianEndWarn}</>}
            </p>
          )}
          {sample && (
            <TrajectoryPlots tr={tr} labels={labels} t={cursor} onScrub={scrub} sample={sample} />
          )}
          {peaks && (
            <p className="geodesic-readout">
              {s.trajectoryPeaks(formatNumber(peaks.v, 3), formatNumber(peaks.a, 3))}
            </p>
          )}
        </>
      )}
    </div>
  );
}
