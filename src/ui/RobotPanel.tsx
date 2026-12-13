import { useState } from 'react';
import { linkTransform, PAYLOAD_LIMIT, WORKSPACE_COUNTS, type DhRow } from '../core/dh.ts';
import { formatNumber } from '../core/format.ts';
import { presetSliders, ROBOT_PRESETS, type RobotPreset } from '../core/robots.ts';
import { useLang, useT } from '../i18n/index.ts';
import type { ObjectsResolution } from '../state/analyze.ts';
import { robotValues } from '../state/dhStep.ts';
import { createExercise, useExercise } from '../state/exercise.ts';
import { useObjects, type PlotObject } from '../state/objects.ts';
import { ikJoints, useRobotDrag } from '../state/robotDrag.ts';
import { useRobotTrace } from '../state/robotTrace.ts';
import { missingJointSliders, robotJoints } from '../state/robotJoints.ts';
import { ExercisePanel } from './ExercisePanel.tsx';
import { IkPanel } from './IkPanel.tsx';
import { JacobianTable } from './JacobianTable.tsx';
import { GravityPanel } from './GravityPanel.tsx';
import { ManipulabilityPanel } from './ManipulabilityPanel.tsx';
import { PoeBuilder } from './PoeBuilder.tsx';
import { FramePanel } from './FramePanel.tsx';
import { Slider } from './Slider.tsx';
import { TrajectoryPanel } from './TrajectoryPanel.tsx';
import { WorkspacePanel } from './WorkspacePanel.tsx';

/**
 * İleri kinematik paneli: eklem kaydırıcıları (parametre satırlarını yazar; limit = kaydırıcı
 * aralığı, aşılırsa uyarı), canlı dönüşüm (T₀ₙ, T₀ᵢ ya da bağ dönüşümü A_i = T(i−1, i)) ve uç
 * efektör izi.
 */
export function RobotPanel({
  obj,
  objects,
  resolution,
}: {
  obj: PlotObject;
  objects: readonly PlotObject[];
  resolution: ObjectsResolution;
}) {
  const t = useT();
  const s = t.robot;
  const update = useObjects((st) => st.update);
  const add = useObjects((st) => st.add);
  const setInteracting = useObjects((st) => st.setInteracting);
  const setPlaying = useObjects((st) => st.setPlaying);
  const clearTrace = useRobotTrace((st) => st.clear);
  const [shown, setShown] = useState('end');
  const lang = useLang((st) => st.lang);
  const revealed = useExercise((st) => Boolean(st.revealed[obj.id]));
  const setDrag = useRobotDrag((st) => st.setId);
  const dragging = useRobotDrag((st) => st.id === obj.id);
  const dragError = useRobotDrag((st) => st.error);
  const dragReachable = useRobotDrag((st) => st.reachable);

  // Hazır robot: tabloyu değiştirir; q_i kaydırıcıları başlangıç duruşu ve limitlerle yazılır
  // (varsa güncellenir, yoksa eklenir).
  const applyPreset = (p: RobotPreset) => applyRobot(p.rows, presetSliders(p));
  const applyRobot = (dhRows: DhRow[], sliders: { latex: string; slider: [string, string] }[]) => {
    update(obj.id, { dh: { ...obj.dh, rows: dhRows } });
    // Yeni satırlar sırayla robotun arkasına (q_3, q_4, … düzeninde)
    let after = obj.id;
    sliders.forEach((sl, i) => {
      const name = `q_${i + 1}`;
      const existing = objects.find((o) => {
        const e = resolution.entries[o.id];
        return e?.kind === 'parameter' && e.name === name;
      });
      if (existing) update(existing.id, { latex: sl.latex, slider: sl.slider });
      else {
        after = add(after, sl.latex, false);
        update(after, { slider: sl.slider });
      }
    });
  };

  const joints = robotJoints(obj, objects, resolution);
  const missing = missingJointSliders(obj, resolution);
  const drag = ikJoints(joints) !== null;
  const chainFrames = resolution.chains[obj.id];
  const rows = robotValues(obj.id, resolution);
  const n = chainFrames ? chainFrames.length - 1 : 0;
  // Gösterilen dönüşüm: uç, T₀ᵢ ya da A_i
  let matrix = chainFrames?.[n];
  if (chainFrames && rows) {
    const [kind, index] = shown.split(':');
    const i = Number(index);
    if (kind === 'T' && chainFrames[i]) matrix = chainFrames[i];
    if (kind === 'A' && rows[i - 1]) matrix = linkTransform(rows[i - 1]!);
  }

  const exercise = obj.dh.exercise;
  // Uç tahmini: gösterilene dek uç matrisi ve yardımcılar cevabı ele verir
  if (exercise?.kind === 'tip' && !revealed) {
    return (
      <div className="robot-panel">
        <ExercisePanel obj={obj} joints={joints} resolution={resolution} />
      </div>
    );
  }

  return (
    <div className="robot-panel">
      {exercise && <ExercisePanel obj={obj} joints={joints} resolution={resolution} />}
      {joints.length > 0 && (
        <div className="robot-joints" role="group" aria-label={s.joints}>
          {joints.map((j) => {
            const label = `${j.joint === 'R' ? 'θ' : 'd'}${j.row + 1}`;
            const unit =
              j.value === null
                ? ''
                : j.joint === 'R'
                  ? `${formatNumber(j.value, 3)} rad · ${formatNumber((j.value * 180) / Math.PI, 1)}°`
                  : formatNumber(j.value, 3);
            return (
              <div key={j.row} className={`robot-joint${j.outOfLimits ? ' robot-out' : ''}`}>
                <span
                  className="robot-joint-name"
                  title={j.joint === 'R' ? s.revolute : s.prismatic}
                >
                  {label}
                  <small>{j.joint === 'R' ? ' ↻' : ' ↕'}</small>
                </span>
                {j.paramId && j.limits && j.value !== null ? (
                  <Slider
                    value={Math.min(j.limits[1], Math.max(j.limits[0], j.value))}
                    min={j.limits[0]}
                    max={j.limits[1]}
                    label={s.jointSlider(label)}
                    onChange={(_, text) => update(j.paramId!, { latex: `${j.nameLatex}=${text}` })}
                    onDragChange={(dragging) => {
                      if (dragging) setPlaying(j.paramId!, false);
                      setInteracting(dragging);
                    }}
                  />
                ) : (
                  <span className="robot-joint-note">
                    {j.name === null
                      ? s.notSymbol
                      : j.value === null
                        ? s.undefined(j.name)
                        : s.derived}
                  </span>
                )}
                <span className="robot-joint-value">
                  {unit}
                  {j.outOfLimits && j.limits && (
                    <span className="robot-limit" role="alert">
                      {' '}
                      ⚠ {s.outOfLimits(formatNumber(j.limits[0], 3), formatNumber(j.limits[1], 3))}
                    </span>
                  )}
                </span>
              </div>
            );
          })}
        </div>
      )}
      <div className="dh-actions">
        <select
          aria-label={s.preset}
          value=""
          onChange={(e) => {
            const p = ROBOT_PRESETS.find((x) => x.id === e.target.value);
            if (p) applyPreset(p);
          }}
        >
          <option value="">{s.preset}…</option>
          {ROBOT_PRESETS.map((p) => (
            <option key={p.id} value={p.id}>
              {p.title[lang]}
            </option>
          ))}
        </select>
        {missing.length > 0 && (
          <button
            type="button"
            className="text-button"
            title={s.addSlidersHint}
            onClick={() => {
              let after = obj.id;
              for (const m of missing) {
                after = add(after, m.latex, false);
                update(after, { slider: m.slider });
              }
            }}
          >
            {s.addSliders(missing.length)}
          </button>
        )}
        <label className="field-check" title={s.traceHint}>
          <input
            type="checkbox"
            checked={obj.dh.trace}
            onChange={(e) => update(obj.id, { dh: { ...obj.dh, trace: e.target.checked } })}
          />
          {s.trace}
        </label>
        {obj.dh.trace && (
          <button type="button" className="text-button" onClick={() => clearTrace(obj.id)}>
            {s.clearTrace}
          </button>
        )}
        {chainFrames && (
          <select aria-label={s.matrix} value={shown} onChange={(e) => setShown(e.target.value)}>
            <option value="end">{s.endFrame(n)}</option>
            {Array.from({ length: n }, (_, k) => k + 1).map((i) => (
              <option key={`A${i}`} value={`A:${i}`}>
                {s.link(i)}
              </option>
            ))}
            {Array.from({ length: n - 1 }, (_, k) => k + 1).map((i) => (
              <option key={`T${i}`} value={`T:${i}`}>
                {s.partial(i)}
              </option>
            ))}
          </select>
        )}
      </div>
      <PoeBuilder
        rows={rows}
        joints={obj.dh.rows.map((r) => r.joint)}
        variables={joints.map((j) => (j.name ? j.value : null))}
        onApply={(dhRows, home, limits) =>
          applyRobot(
            dhRows,
            home.map((h, i) => {
              const v = formatNumber(h, 4);
              const prismatic = dhRows.filter((r) => r.joint !== 'F')[i]!.joint === 'P';
              const span = prismatic ? 1 : Math.PI;
              // URDF limiti PoE θ cinsinden: DH q = θ + ofset
              const [lo, hi] = limits?.[i] ?? [-span, span];
              return {
                latex: `q_${i + 1}=${v}`,
                slider: [formatNumber(h + lo, 4), formatNumber(h + hi, 4)],
              };
            }),
          )
        }
      />
      <div className="dh-actions">
        <label className="field-check" title={s.jacobianHint}>
          {s.jacobian}
          <select
            aria-label={s.jacobian}
            value={obj.dh.jacobian ?? ''}
            onChange={(e) => {
              const v = e.target.value;
              const dh = { ...obj.dh };
              delete dh.jacobian;
              update(obj.id, { dh: v === 'v' || v === 'w' ? { ...dh, jacobian: v } : dh });
            }}
          >
            <option value="">{s.jacobianOff}</option>
            <option value="v">J_v</option>
            <option value="w">J_ω</option>
          </select>
        </label>
        <label className="field-check" title={s.ellipsoidHint}>
          {s.ellipsoid}
          <select
            aria-label={s.ellipsoid}
            value={obj.dh.ellipsoid ?? ''}
            onChange={(e) => {
              const v = e.target.value;
              const dh = { ...obj.dh };
              delete dh.ellipsoid;
              update(obj.id, {
                dh: v === 'velocity' || v === 'force' ? { ...dh, ellipsoid: v } : dh,
              });
            }}
          >
            <option value="">{s.jacobianOff}</option>
            <option value="velocity">{s.velocity}</option>
            <option value="force">{s.force}</option>
          </select>
        </label>
        {!exercise && (
          <select
            aria-label={t.exercise.create}
            title={t.exercise.createHint}
            value=""
            onChange={(e) => {
              const kind = e.target.value;
              if (kind === 'table' || kind === 'tip')
                update(obj.id, { dh: createExercise(obj.dh, kind) });
            }}
          >
            <option value="">{t.exercise.create}…</option>
            <option value="table">{t.exercise.tableTitle}</option>
            <option value="tip">{t.exercise.tipTitle}</option>
          </select>
        )}
        <label className="field-check" title={s.workspaceHint}>
          {s.workspace}
          <select
            aria-label={s.workspace}
            value={obj.dh.workspace ?? 0}
            onChange={(e) => {
              const v = Number(e.target.value);
              const dh = { ...obj.dh };
              delete dh.workspace;
              update(obj.id, { dh: v > 0 ? { ...dh, workspace: v } : dh });
            }}
          >
            <option value={0}>{s.jacobianOff}</option>
            {WORKSPACE_COUNTS.map((c) => (
              <option key={c} value={c}>
                {formatNumber(c / 1000, 0)} {s.workspaceThousand}
              </option>
            ))}
          </select>
        </label>
        <label className="field-check" title={s.gravity.hint}>
          <input
            type="checkbox"
            checked={Boolean(obj.dh.gravity)}
            onChange={(e) => {
              const dh = { ...obj.dh };
              delete dh.gravity;
              update(obj.id, { dh: e.target.checked ? { ...dh, gravity: { payload: 0 } } : dh });
            }}
          />
          {s.gravity.toggle}
        </label>
        {obj.dh.gravity && (
          <label className="geodesic-field" title={s.gravity.payloadHint}>
            <span>{s.gravity.payload}</span>
            <input
              className="bounds-input"
              type="number"
              min={0}
              max={PAYLOAD_LIMIT}
              step={0.5}
              value={obj.dh.gravity.payload}
              onChange={(e) => {
                const v = Number(e.target.value);
                if (e.target.value !== '' && Number.isFinite(v) && v >= 0 && v <= PAYLOAD_LIMIT)
                  update(obj.id, { dh: { ...obj.dh, gravity: { payload: v } } });
              }}
            />
          </label>
        )}
        <label className="field-check" title={drag ? s.dragHint : s.dragDisabled}>
          <input
            type="checkbox"
            disabled={!drag}
            checked={dragging}
            onChange={(e) => setDrag(e.target.checked ? obj.id : null)}
          />
          {s.drag}
        </label>
        {dragging && dragError !== null && (
          <span className={dragReachable ? 'robot-joint-note' : 'robot-limit'} role="status">
            {dragReachable
              ? s.dragOk(dragError.toExponential(1))
              : s.dragMiss(formatNumber(dragError, 3))}
          </span>
        )}
      </div>
      {obj.dh.jacobian && rows && (
        <JacobianTable
          rows={rows}
          joints={obj.dh.rows.map((r) => r.joint)}
          variables={joints.map((j) => (j.name ? j.value : null))}
        />
      )}
      {obj.dh.ellipsoid && rows && (
        <ManipulabilityPanel
          kind={obj.dh.ellipsoid}
          rows={rows}
          joints={obj.dh.rows.map((r) => r.joint)}
        />
      )}
      {obj.dh.gravity && rows && (
        <GravityPanel
          rows={rows}
          joints={obj.dh.rows.map((r) => r.joint)}
          payload={obj.dh.gravity.payload}
        />
      )}
      {obj.dh.workspace && <WorkspacePanel id={obj.id} />}
      {matrix && <FramePanel m={matrix} />}
      <IkPanel obj={obj} joints={joints} tip={chainFrames?.[n]} />
      <TrajectoryPanel obj={obj} joints={joints} />
    </div>
  );
}
