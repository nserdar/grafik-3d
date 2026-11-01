import type { DhValues, JointType } from '../core/dh.ts';
import { formatNumber } from '../core/format.ts';
import { manipulability } from '../core/manipulability.ts';
import { useT } from '../i18n/index.ts';

const n3 = (v: number) => (v !== 0 && Math.abs(v) < 1e-3 ? v.toExponential(1) : formatNumber(v, 3));

/**
 * Manipülabilite okuması: çizilen elipsoidin formülü (JJᵀ ve (JJᵀ)⁻¹ karışmasın diye açıkça),
 * Yoshikawa indeksi w, koşul sayısı κ, tekil değerler ve tekillik durumu.
 */
export function ManipulabilityPanel({
  kind,
  rows,
  joints,
}: {
  kind: 'velocity' | 'force';
  rows: readonly DhValues[];
  joints: readonly JointType[];
}) {
  const s = useT().robot;
  const m = manipulability(rows, joints);
  return (
    <div className="integral-panel">
      <div className="integral-row" title={s.ellipsoidHint}>
        <strong>{kind === 'velocity' ? s.velocityFormula : s.forceFormula}</strong>
      </div>
      <div className="integral-row">
        {s.manipulability(n3(m.w), m.rank)} · κ ={' '}
        {Number.isFinite(m.condition) ? n3(m.condition) : '∞'} · σ ={' '}
        {m.sigma.slice(0, m.rank).map(n3).join(', ')}
      </div>
      {m.state !== 'regular' && (
        <div className="integral-row frame-warn" role="status">
          ⚠ {m.state === 'singular' ? s.singular : s.nearSingular}
        </div>
      )}
    </div>
  );
}
