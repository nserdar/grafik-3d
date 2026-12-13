import type { DhValues, JointType } from '../core/dh.ts';
import { formatNumber } from '../core/format.ts';
import { gravityLoad } from '../core/gravity.ts';
import { useT } from '../i18n/index.ts';
import { jointColor } from './jointColors.ts';

/**
 * Yerçekimi torku: her eklemin kolu bu duruşta tutmak için uygulaması gereken tork (döner N·m,
 * prizmatik N), işaretli çubuk; toplam kütle ve potansiyel enerji.
 */
export function GravityPanel({
  rows,
  joints,
  payload,
}: {
  rows: readonly DhValues[];
  joints: readonly JointType[];
  payload: number;
}) {
  const s = useT().robot.gravity;
  const load = gravityLoad(rows, joints, payload);
  const max = Math.max(...load.torques.map((t) => Math.abs(t.tau)), 1e-12);
  const total = load.masses.reduce((a, m) => a + m.mass, 0);
  return (
    <div className="integral-panel" title={s.hint}>
      <div className="integral-row">
        <strong>{s.formula}</strong>
      </div>
      {load.torques.map((t, i) => (
        <div key={t.row} className="gravity-row">
          <span style={{ color: jointColor(i) }}>τ{t.row + 1}</span>
          <span className="gravity-bar" aria-hidden>
            <span
              style={{
                background: jointColor(i),
                width: `${(50 * Math.abs(t.tau)) / max}%`,
                [t.tau < 0 ? 'right' : 'left']: '50%',
              }}
            />
          </span>
          <span className="gravity-value">
            {formatNumber(Math.abs(t.tau) < 5e-4 ? 0 : t.tau, 3)} {t.joint === 'R' ? 'N·m' : 'N'}
          </span>
        </div>
      ))}
      <div className="integral-row">
        {s.summary(formatNumber(total, 3), formatNumber(load.energy, 3))}
      </div>
    </div>
  );
}
