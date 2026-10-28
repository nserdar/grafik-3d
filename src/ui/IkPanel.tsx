import { ik2r, ik3r, type IkSolution } from '../core/ik.ts';
import type { Mat4 } from '../core/frames.ts';
import { formatNumber } from '../core/format.ts';
import { useT } from '../i18n/index.ts';
import { planarArm, useIk } from '../state/ik.ts';
import { useObjects, type PlotObject } from '../state/objects.ts';
import type { JointView } from '../state/robotJoints.ts';
import { NumberField } from './NumberField.tsx';

const DEG = 180 / Math.PI;

/**
 * Düzlemsel 2R/3R kolda analitik ters kinematik: hedef (x, y) ve 3R'de φ; iki çözüm (dirsek
 * yukarı/aşağı) açılarıyla listelenir ve sahnede hayalet olarak çizilir (state/IkSync.ts).
 * "Uygula" çözümü eklem kaydırıcılarına yazar.
 */
export function IkPanel({
  obj,
  joints,
  tip,
}: {
  obj: PlotObject;
  joints: readonly JointView[];
  tip: Mat4 | undefined;
}) {
  const t = useT();
  const s = t.ik;
  const update = useObjects((st) => st.update);
  const ik = useIk();
  const a = planarArm(obj.dh);
  if (!a) return null;
  const active = ik.id === obj.id;
  const [x, y, phi] = ik.target;
  const result = active
    ? a.length === 2
      ? ik2r(a[0]!, a[1]!, x, y)
      : ik3r([a[0]!, a[1]!, a[2]!], x, y, phi)
    : null;
  const writable = joints.length === a.length && joints.every((j) => j.paramId && j.nameLatex);
  const apply = (sol: IkSolution) =>
    joints.forEach((j, i) =>
      update(j.paramId!, { latex: `${j.nameLatex}=${formatNumber(sol.q[i]!, 4)}` }),
    );

  return (
    <div className="ik-panel" title={s.hint}>
      <label className="field-check">
        <input
          type="checkbox"
          checked={active}
          onChange={(e) => {
            if (!e.target.checked) return ik.stop();
            // Başlangıç hedefi: şimdiki uç
            const angle = tip ? Math.atan2(tip[4]!, tip[0]!) : 0;
            ik.start(obj.id, [tip?.[3] ?? a[0]!, tip?.[7] ?? 0, angle]);
          }}
        />
        {s.title}
      </label>
      {active && result && (
        <>
          <div className="rotation-fields">
            <span className="rotation-label">{s.target}</span>
            <NumberField value={x} label="x" onCommit={(v) => ik.setTarget([v, y, phi])} />
            <NumberField value={y} label="y" onCommit={(v) => ik.setTarget([x, v, phi])} />
            {a.length === 3 && (
              <>
                <span className="rotation-label">φ°</span>
                <NumberField
                  value={phi * DEG}
                  decimals={1}
                  label={s.phi}
                  onCommit={(v) => ik.setTarget([x, y, v / DEG])}
                />
              </>
            )}
          </div>
          {result.unreachable ? (
            <p className="geodesic-readout frame-warn" role="status">
              {result.unreachable === 'far' ? s.far : s.near}
            </p>
          ) : (
            result.solutions.map((sol) => (
              <div key={sol.elbow} className={`ik-solution ik-${sol.elbow}`}>
                <span className="ik-swatch" aria-hidden />
                <span>{sol.elbow === 'up' ? s.up : s.down}</span>
                <span className="robot-joint-value">
                  {sol.q.map((q, i) => `q${i + 1} = ${formatNumber(q * DEG, 1)}°`).join(' · ')}
                </span>
                <button
                  type="button"
                  className="text-button"
                  disabled={!writable}
                  title={writable ? undefined : s.noSlider}
                  onClick={() => apply(sol)}
                >
                  {s.apply}
                </button>
              </div>
            ))
          )}
        </>
      )}
    </div>
  );
}
