import { formatNumber } from '../core/format.ts';
import type { ParticleInfo } from '../geometry/mesh.ts';
import { useT } from '../i18n/index.ts';

/** Bilimsel gösterim: çok küçük hatalar okunur kalsın. */
const sci = (v: number) => (Number.isFinite(v) ? (v === 0 ? '0' : v.toExponential(1)) : '—');

/**
 * Parçacık yörüngesinin enerji özeti (m = 1): K₀, K₁, elektrik alanın işi W ve enerji
 * dengesi hatası |ΔK − W| / K_maks — Boris ile aynı adımla RK4 yan yana.
 */
export function ParticlePanel({ info }: { info: ParticleInfo }) {
  const t = useT();
  return (
    <div className="integral-panel particle-panel">
      <div className="integral-row">
        K₀ = {formatNumber(info.ke0, 4)} · K₁ = {formatNumber(info.ke1, 4)} · W ={' '}
        {formatNumber(info.work, 4)}
      </div>
      <div className="integral-row" title={t.particle.driftHint}>
        {t.particle.drift}: <strong>Boris {sci(info.drift)}</strong> · RK4 {sci(info.rk4)}
      </div>
      {info.stopped && <div className="integral-note">{t.particle.stopped}</div>}
    </div>
  );
}
