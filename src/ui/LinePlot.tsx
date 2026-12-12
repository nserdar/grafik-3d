import type { PointerEvent as ReactPointerEvent } from 'react';
import { formatNumber } from '../core/format.ts';
import { plotRange } from './plotRange.ts';

const W = 320;
const H = 74;
const LEFT = 40;
const RIGHT = 8;
const TOP = 6;
const BOTTOM = 6;

export interface PlotSeries {
  key: string;
  color: string;
  values: readonly number[];
}

const n2 = (v: number) => formatNumber(Math.abs(v) < 5e-4 ? 0 : v, 2);

/**
 * Tek eksenli çizgi grafiği (küçük çoklu grafiklerin bir paneli): ortak zaman ekseni, imleç,
 * işaretçi gezinmesi ve basılı sürükleyerek imleci taşıma. Tanımsız ya da aralık dışı değerlerde
 * çizgi kopar. Çizgiler 2 px, sıfır çizgisi ve metin mürekkep renginde.
 */
export function LinePlot({
  title,
  times,
  series,
  cursor,
  hover = null,
  robust = false,
  label,
  onHover,
  onScrub,
}: {
  title: string;
  times: readonly number[];
  series: readonly PlotSeries[];
  cursor: number;
  hover?: number | null;
  robust?: boolean;
  /** Ekran okuyucu için (aralık eklenir) */
  label: (lo: string, hi: string) => string;
  onHover?: (t: number | null) => void;
  onScrub?: (t: number) => void;
}) {
  const t0 = times[0] ?? 0;
  const t1 = times[times.length - 1] ?? 1;
  const span = t1 - t0 || 1;
  const x = (t: number) => LEFT + ((t - t0) / span) * (W - LEFT - RIGHT);
  const [lo, hi] = plotRange(
    series.flatMap((s) => s.values),
    robust,
  );
  const y = (v: number) => TOP + ((hi - v) / (hi - lo)) * (H - TOP - BOTTOM);
  const fromEvent = (e: ReactPointerEvent<SVGSVGElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const u = ((e.clientX - r.left) / r.width) * W;
    return Math.min(t1, Math.max(t0, t0 + ((u - LEFT) / (W - LEFT - RIGHT)) * span));
  };
  // Kopuk parçalar: tanımsız ya da aralık dışı değerde yeni parça
  const pieces = (values: readonly number[]) => {
    const out: string[] = [];
    let run: string[] = [];
    values.forEach((v, i) => {
      if (Number.isFinite(v) && v >= lo && v <= hi) run.push(`${x(times[i]!)},${y(v)}`);
      else {
        if (run.length > 1) out.push(run.join(' '));
        run = [];
      }
    });
    if (run.length > 1) out.push(run.join(' '));
    return out;
  };

  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      className="trajectory-plot"
      role="img"
      aria-label={label(n2(lo), n2(hi))}
      onPointerMove={(e) => {
        const v = fromEvent(e);
        onHover?.(v);
        if (e.buttons === 1) onScrub?.(v);
      }}
      onPointerLeave={() => onHover?.(null)}
      onPointerDown={(e) => onScrub?.(fromEvent(e))}
    >
      {lo <= 0 && hi >= 0 && (
        <line className="plot-zero" x1={LEFT} x2={W - RIGHT} y1={y(0)} y2={y(0)} />
      )}
      <text className="plot-title" x={LEFT + 4} y={TOP + 9}>
        {title}
      </text>
      <text className="plot-tick" x={LEFT - 4} y={TOP + 8} textAnchor="end">
        {n2(hi)}
      </text>
      <text className="plot-tick" x={LEFT - 4} y={H - BOTTOM} textAnchor="end">
        {n2(lo)}
      </text>
      {series.map((s) =>
        pieces(s.values).map((points, i) => (
          <polyline key={`${s.key}-${i}`} className="plot-line" stroke={s.color} points={points} />
        )),
      )}
      <line className="plot-cursor" x1={x(cursor)} x2={x(cursor)} y1={TOP} y2={H - BOTTOM} />
      {hover !== null && (
        <line className="plot-hover" x1={x(hover)} x2={x(hover)} y1={TOP} y2={H - BOTTOM} />
      )}
    </svg>
  );
}
