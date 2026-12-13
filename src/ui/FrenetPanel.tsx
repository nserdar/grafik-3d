import { formatNumber } from '../core/format.ts';
import type { FrenetInfo } from '../geometry/mesh.ts';
import { useT } from '../i18n/index.ts';

const sci = (v: number) => (Number.isFinite(v) ? (v === 0 ? '0' : v.toExponential(1)) : '—');

/**
 * frenet(κ, τ) satırının özeti: çizilen yay uzunluğu, kapanma açığı (kapalı eğride 0) ve
 * Frenet çatısının ortonormallik sapması (RK4 doğruluğu).
 */
export function FrenetPanel({ info }: { info: FrenetInfo }) {
  const t = useT();
  const stopped = info.length < info.requested * (1 - 1e-9);
  return (
    <div className="integral-panel" title={t.frenet.hint}>
      <div className="integral-row">
        {t.frenet.readout(formatNumber(info.length, 4), formatNumber(info.gap, 4))}
      </div>
      <div className="integral-row">
        {t.frenet.drift}: {sci(info.drift)}
      </div>
      {stopped && (
        <div className="integral-note">
          {t.frenet.stopped(formatNumber(info.start + info.length, 4))}
        </div>
      )}
    </div>
  );
}
