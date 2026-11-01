import { useState, type PointerEvent as ReactPointerEvent } from 'react';
import { formatNumber } from '../core/format.ts';
import { sampleTrajectory, type TrajectorySettings } from '../core/trajectory.ts';
import { useT } from '../i18n/index.ts';
import { jointColor } from './jointColors.ts';

const SAMPLES = 160;
const W = 320;
const H = 74;
const LEFT = 40;
const RIGHT = 8;
const TOP = 6;
const BOTTOM = 6;

type Key = 'q' | 'dq' | 'ddq';
const PANELS: readonly Key[] = ['q', 'dq', 'ddq'];

function niceRange(values: number[]): [number, number] {
  const lo = Math.min(...values, 0);
  const hi = Math.max(...values, 0);
  return hi - lo < 1e-9 ? [-1, 1] : [lo, hi];
}

const n2 = (v: number) => formatNumber(Math.abs(v) < 5e-4 ? 0 : v, 2);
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
}: {
  tr: TrajectorySettings;
  /** Sütun adları (q1, q2…) ve tablo satırı sırası */
  labels: readonly string[];
  t: number;
  onScrub: (t: number) => void;
}) {
  const s = useT().robot;
  const [hover, setHover] = useState<number | null>(null);
  const T = tr.duration;
  const times = Array.from({ length: SAMPLES + 1 }, (_, i) => (i / SAMPLES) * T);
  const samples = times.map((x) => sampleTrajectory(tr, x));
  const x = (v: number) => LEFT + (v / T) * (W - LEFT - RIGHT);
  const fromEvent = (e: ReactPointerEvent<SVGSVGElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const u = ((e.clientX - r.left) / r.width) * W;
    return Math.min(T, Math.max(0, ((u - LEFT) / (W - LEFT - RIGHT)) * T));
  };
  const shown = hover ?? t;
  const current = sampleTrajectory(tr, shown);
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
      {PANELS.map((key) => {
        const series = labels.map((_, j) => samples.map((p) => p[key][j]!));
        const [lo, hi] = niceRange(series.flat());
        const y = (v: number) => TOP + ((hi - v) / (hi - lo)) * (H - TOP - BOTTOM);
        return (
          <svg
            key={key}
            viewBox={`0 0 ${W} ${H}`}
            className="trajectory-plot"
            role="img"
            aria-label={s.plotLabel(titles[key], n3(lo), n3(hi))}
            onPointerMove={(e) => {
              const v = fromEvent(e);
              setHover(v);
              if (e.buttons === 1) onScrub(v);
            }}
            onPointerLeave={() => setHover(null)}
            onPointerDown={(e) => onScrub(fromEvent(e))}
          >
            <line className="plot-zero" x1={LEFT} x2={W - RIGHT} y1={y(0)} y2={y(0)} />
            <text className="plot-title" x={LEFT + 4} y={TOP + 9}>
              {titles[key]}
            </text>
            <text className="plot-tick" x={LEFT - 4} y={TOP + 8} textAnchor="end">
              {n2(hi)}
            </text>
            <text className="plot-tick" x={LEFT - 4} y={H - BOTTOM} textAnchor="end">
              {n2(lo)}
            </text>
            {series.map((values, j) => (
              <polyline
                key={labels[j]}
                className="plot-line"
                stroke={jointColor(j)}
                points={values.map((v, i) => `${x(times[i]!)},${y(v)}`).join(' ')}
              />
            ))}
            <line className="plot-cursor" x1={x(t)} x2={x(t)} y1={TOP} y2={H - BOTTOM} />
            {hover !== null && (
              <line className="plot-hover" x1={x(hover)} x2={x(hover)} y1={TOP} y2={H - BOTTOM} />
            )}
          </svg>
        );
      })}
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
