import { useState } from 'react';
import { formatNumber } from '../core/format.ts';
import type { TrajectorySettings } from '../core/trajectory.ts';
import { useT } from '../i18n/index.ts';
import { jointColor } from './jointColors.ts';
import { LinePlot } from './LinePlot.tsx';

const SAMPLES = 160;
type Key = 'q' | 'dq' | 'ddq';
const PANELS: readonly Key[] = ['q', 'dq', 'ddq'];

const n3 = (v: number) => formatNumber(Math.abs(v) < 5e-4 ? 0 : v, 3);

/**
 * q, q̇, q̈ küçük çoklu grafikleri: her büyüklük kendi ekseninde, aynı zaman ekseni ve senkron
 * imleç. Eklem başına sabit renk; kimlik yalnızca renge bağlı değil (lejant ve değer tablosu).
 * İşaretçi grafik üzerindeyken tablo o anı gösterir, sürüklemek imleci (ve robotu) taşır.
 */
export function TrajectoryPlots({
  tr,
  labels,
  t,
  onScrub,
  sample,
}: {
  tr: TrajectorySettings;
  /** t → q, q̇, q̈ (eklem uzayı ya da Kartezyen yol) */
  sample: (t: number) => { q: number[]; dq: number[]; ddq: number[] };
  /** Sütun adları (q1, q2…) ve tablo satırı sırası */
  labels: readonly string[];
  t: number;
  onScrub: (t: number) => void;
}) {
  const s = useT().robot;
  const [hover, setHover] = useState<number | null>(null);
  const T = tr.duration;
  const times = Array.from({ length: SAMPLES + 1 }, (_, i) => (i / SAMPLES) * T);
  const samples = times.map(sample);
  const shown = hover ?? t;
  const current = sample(shown);
  const titles: Record<Key, string> = { q: 'q', dq: 'q̇', ddq: 'q̈' };

  return (
    <div className="trajectory-plots">
      <div className="trajectory-legend" aria-hidden="true">
        {labels.map((l, i) => (
          <span key={l}>
            <i style={{ background: jointColor(i) }} />
            {l}
          </span>
        ))}
      </div>
      {PANELS.map((key) => (
        <LinePlot
          key={key}
          title={titles[key]}
          times={times}
          series={labels.map((l, j) => ({
            key: l,
            color: jointColor(j),
            values: samples.map((p) => p[key][j]!),
          }))}
          cursor={t}
          hover={hover}
          label={(lo, hi) => s.plotLabel(titles[key], lo, hi)}
          onHover={setHover}
          onScrub={onScrub}
        />
      ))}
      <div className="trajectory-axis">
        <span>0</span>
        <span>t = {formatNumber(shown, 2)} s</span>
        <span>{formatNumber(T, 2)} s</span>
      </div>
      <table className="frame-matrix trajectory-table" aria-label={s.trajectoryTable}>
        <thead>
          <tr>
            <td />
            {labels.map((l, i) => (
              <th key={l} scope="col">
                <i style={{ background: jointColor(i) }} aria-hidden="true" />
                {l}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {PANELS.map((key) => (
            <tr key={key}>
              <th scope="row">{titles[key]}</th>
              {labels.map((l, j) => (
                <td key={l}>{n3(current[key][j]!)}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
