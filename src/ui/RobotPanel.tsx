import { useState } from 'react';
import { linkTransform } from '../core/dh.ts';
import { formatNumber } from '../core/format.ts';
import { useT } from '../i18n/index.ts';
import type { ObjectsResolution } from '../state/analyze.ts';
import { robotValues } from '../state/dhStep.ts';
import { useObjects, type PlotObject } from '../state/objects.ts';
import { useRobotTrace } from '../state/robotTrace.ts';
import { missingJointSliders, robotJoints } from '../state/robotJoints.ts';
import { FramePanel } from './FramePanel.tsx';
import { Slider } from './Slider.tsx';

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

  const joints = robotJoints(obj, objects, resolution);
  const missing = missingJointSliders(obj, resolution);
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

  return (
    <div className="robot-panel">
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
        {missing.length > 0 && (
          <button
            type="button"
            className="text-button"
            title={s.addSlidersHint}
            onClick={() => {
              for (const m of missing) {
                const id = add(obj.id, m.latex, false);
                update(id, { slider: m.slider });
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
      {matrix && <FramePanel m={matrix} />}
    </div>
  );
}
