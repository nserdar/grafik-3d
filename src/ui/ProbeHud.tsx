import { convertLatexToMarkup } from 'mathlive';
import { useState } from 'react';
import { normalCurvature, type SurfaceShape } from '../core/curvature.ts';
import { formatNumber } from '../core/format.ts';
import { tangentPlaneLatex, vectorText, type Probe } from '../core/probe.ts';
import { useT, type Messages } from '../i18n/index.ts';
import { PROBE_COLORS } from '../scene/probeMeshes.ts';
import { resolveObjects } from '../state/analyze.ts';
import { useObjects } from '../state/objects.ts';
import { curlOf, type CurlView } from '../state/curl.ts';
import { CURL_COLORS } from '../state/CurlSync.ts';
import { fluxOf, type FluxView } from '../state/flux.ts';
import { FLUX_COLORS } from '../state/FluxSync.ts';
import { probeOf, type AnyProbe, type CurveView } from '../state/probe.ts';
import { useSettings } from '../state/settings.ts';
import { useGauss } from '../state/GaussSync.ts';
import { LinePlot } from './LinePlot.tsx';

/** Probların değerleri: nokta, gradyan, yönlü türev, normal ve teğet düzlem. */
export function ProbeHud() {
  const t = useT();
  const objects = useObjects((s) => s.objects);
  const bounds = useSettings((s) => s.bounds);
  const resolution = resolveObjects(objects);
  const probes = objects
    .map((obj, index) => ({ obj, index, probe: probeOf(obj, resolution, bounds) }))
    .filter(
      (p): p is { obj: (typeof objects)[number]; index: number; probe: AnyProbe } => !!p.probe,
    );
  const fluxes = objects
    .map((obj, index) => ({ obj, index, flux: fluxOf(obj, resolution, bounds) }))
    .filter((p): p is { obj: (typeof objects)[number]; index: number; flux: FluxView } => !!p.flux);
  const curls = objects
    .map((obj, index) => ({ obj, index, curl: curlOf(obj, resolution, bounds) }))
    .filter((p): p is { obj: (typeof objects)[number]; index: number; curl: CurlView } => !!p.curl);
  if (probes.length === 0 && fluxes.length === 0 && curls.length === 0) return null;

  return (
    <div className="probe-hud" aria-live="polite">
      {probes.map(({ obj, index, probe }) => (
        <section key={obj.id} aria-label={t.probe.title(index + 1)}>
          <h2>{t.probe.title(index + 1)}</h2>
          {probe.kind === 'curve' ? (
            <CurveRows id={obj.id} probe={probe} />
          ) : (
            <>
              <SurfaceRows probe={probe} />
              {obj.probe.shape && probe.shape && <ShapeRows shape={probe.shape} />}
              {obj.probe.gauss && <GaussRow id={obj.id} K={probe.shape?.K ?? NaN} />}
            </>
          )}
        </section>
      ))}
      {fluxes.map(({ obj, index, flux }) => (
        <section key={`${obj.id}-flux`} aria-label={t.flux.title(index + 1)}>
          <h2>{t.flux.title(index + 1)}</h2>
          <FluxRows flux={flux} />
        </section>
      ))}
      {curls.map(({ obj, index, curl }) => (
        <section key={`${obj.id}-curl`} aria-label={t.curl.title(index + 1)}>
          <h2>{t.curl.title(index + 1)}</h2>
          <CurlRows curl={curl} />
        </section>
      ))}
      <p className="probe-hint">
        {probes.length ? t.probe.hint : fluxes.length ? t.flux.hint : t.curl.hint}
      </p>
    </div>
  );
}

function SurfaceRows({ probe }: { probe: Probe }) {
  const t = useT();
  return (
    <>
      <dl>
        <Row color={PROBE_COLORS.point} label="P" value={vectorText(probe.point)} />
        {probe.kind === 'explicit' ? (
          <>
            <Row
              color={PROBE_COLORS.gradient}
              label="∇f"
              value={`${vectorText(probe.gradient)}  ‖∇f‖ = ${formatNumber(Math.hypot(...probe.gradient), 3)}`}
            />
            <Row
              color={PROBE_COLORS.slope}
              label="Dᵤf"
              value={`${formatNumber(probe.slope, 3)}  (θ = ${formatNumber(
                (Math.atan2(probe.direction[1], probe.direction[0]) * 180) / Math.PI,
                1,
              )}°)`}
            />
          </>
        ) : probe.kind === 'implicit' ? (
          <Row color={PROBE_COLORS.gradient} label="∇F" value={vectorText(probe.gradient)} />
        ) : (
          <>
            <Row color={PROBE_COLORS.point} label="(u, v)" value={vectorText(probe.uv)} />
            <Row color={PROBE_COLORS.ru} label="rᵤ" value={vectorText(probe.ru)} />
            <Row color={PROBE_COLORS.rv} label="rᵥ" value={vectorText(probe.rv)} />
          </>
        )}
        <Row color={PROBE_COLORS.normal} label="n" value={vectorText(probe.normal)} />
      </dl>
      <div
        className="probe-plane"
        title={t.probe.plane}
        style={{ borderColor: PROBE_COLORS.plane }}
        dangerouslySetInnerHTML={{ __html: convertLatexToMarkup(tangentPlaneLatex(probe)) }}
      />
    </>
  );
}

/** Bağlı Gauss haritası: yamanın görüntü alanı / alanı ve noktadaki K (Gauss'un teoremi). */
function GaussRow({ id, K }: { id: string; K: number }) {
  const t = useT();
  const gauss = useGauss();
  if (gauss.id !== id) return null;
  return (
    <>
      <h3 className="probe-subtitle">{t.gauss.title}</h3>
      <dl>
        <Row
          color={PROBE_COLORS.point}
          label={t.gauss.label}
          value={t.gauss.ratio(n3(gauss.ratio), n3(K))}
        />
      </dl>
      <p className="probe-note">{t.gauss.hint}</p>
    </>
  );
}

/** Göreli eşik: |K| bundan küçükse parabolik, κ'lar küçükse düzlemsel nokta. */
const FLAT = 1e-9;

/** Noktanın türü (Gauss eğriliğinin işaretine göre). */
function pointType(s: SurfaceShape): keyof Messages['probe']['pointType'] {
  const scale = Math.max(Math.abs(s.k1), Math.abs(s.k2));
  if (scale < FLAT) return 'planar';
  if (Math.abs(s.K) < FLAT * scale * scale) return 'parabolic';
  return s.K > 0 ? 'elliptic' : 'hyperbolic';
}

/** Eğrilik ayrıntısı: temel formlar, K, H, asal eğrilikler ve yönler, nokta türü, Euler kadranı. */
function ShapeRows({ shape }: { shape: SurfaceShape }) {
  const t = useT();
  const type = pointType(shape);
  return (
    <>
      <h3 className="probe-subtitle">{t.probe.curvature}</h3>
      <dl>
        <Row
          color={PROBE_COLORS.plane}
          label={t.probe.firstForm}
          value={`E = ${n3(shape.E)}  F = ${n3(shape.F)}  G = ${n3(shape.G)}`}
        />
        <Row
          color={PROBE_COLORS.plane}
          label={t.probe.secondForm}
          value={`L = ${n3(shape.L)}  M = ${n3(shape.M)}  N = ${n3(shape.N)}`}
        />
        <Row color={PROBE_COLORS.normal} label="K" value={n3(shape.K)} />
        <Row color={PROBE_COLORS.normal} label="H" value={n3(shape.H)} />
        <Row
          color={PROBE_COLORS.k1}
          label="κ₁"
          value={shape.umbilic ? n3(shape.k1) : `${n3(shape.k1)}  ${vec(shape.dir1)}`}
        />
        <Row
          color={PROBE_COLORS.k2}
          label="κ₂"
          value={shape.umbilic ? n3(shape.k2) : `${n3(shape.k2)}  ${vec(shape.dir2)}`}
        />
      </dl>
      <p className="probe-note">
        {shape.umbilic && type !== 'planar' ? t.probe.umbilic : t.probe.pointType[type]}
      </p>
      <EulerDial k1={shape.k1} k2={shape.k2} />
    </>
  );
}

const DIAL = 64;
const STEP = Math.PI / 36;

/**
 * Euler normal kesit kadranı: θ yönündeki normal kesit eğriliği κ(θ) kutupsal grafik olarak
 * (yarıçap |κ|, renk işaret); seçilen yön ve değeri. θ = 0 κ₁ yönü, θ = 90° κ₂ yönü.
 */
function EulerDial({ k1, k2 }: { k1: number; k2: number }) {
  const t = useT();
  const [theta, setTheta] = useState(Math.PI / 6);
  const max = Math.max(Math.abs(k1), Math.abs(k2)) || 1;
  const r = DIAL * 0.82;
  // Kutupsal eğri: işarete göre ayrı parçalar
  const paths: { sign: number; d: string }[] = [];
  let last = 0;
  for (let i = 0; i <= 180; i++) {
    const a = (2 * Math.PI * i) / 180;
    const k = normalCurvature({ k1, k2 }, a);
    const sign = Math.sign(k) || 1;
    const x = (r * Math.abs(k) * Math.cos(a)) / max;
    const y = (-r * Math.abs(k) * Math.sin(a)) / max;
    if (sign !== last || paths.length === 0) {
      paths.push({ sign, d: `M${x.toFixed(2)} ${y.toFixed(2)}` });
      last = sign;
    } else paths[paths.length - 1]!.d += `L${x.toFixed(2)} ${y.toFixed(2)}`;
  }
  const k = normalCurvature({ k1, k2 }, theta);
  const tip = [(r * Math.cos(theta)).toFixed(2), (-r * Math.sin(theta)).toFixed(2)];
  const deg = formatNumber(((theta * 180) / Math.PI + 360) % 360, 0);
  const pick = (e: React.PointerEvent<SVGSVGElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - (box.left + box.width / 2);
    const y = e.clientY - (box.top + box.height / 2);
    setTheta(Math.atan2(-y, x));
  };
  return (
    <div className="euler">
      <svg
        className="euler-dial"
        viewBox={`${-DIAL} ${-DIAL} ${2 * DIAL} ${2 * DIAL}`}
        role="slider"
        tabIndex={0}
        aria-label={t.probe.euler}
        aria-valuemin={0}
        aria-valuemax={360}
        aria-valuenow={Number(deg)}
        aria-valuetext={t.probe.eulerValue(deg, n3(k))}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          pick(e);
        }}
        onPointerMove={(e) => e.buttons && pick(e)}
        onKeyDown={(e) => {
          const d =
            e.key === 'ArrowLeft' || e.key === 'ArrowDown'
              ? -1
              : e.key === 'ArrowRight' || e.key === 'ArrowUp'
                ? 1
                : 0;
          if (!d) return;
          e.preventDefault();
          setTheta((a) => a + d * STEP);
        }}
      >
        <circle r={r} className="euler-ring" />
        <line x1={-r} y1={0} x2={r} y2={0} stroke={PROBE_COLORS.k1} strokeWidth={1.5} />
        <line x1={0} y1={-r} x2={0} y2={r} stroke={PROBE_COLORS.k2} strokeWidth={1.5} />
        {paths.map((p, i) => (
          <path
            key={i}
            d={p.d}
            fill="none"
            stroke={p.sign > 0 ? PROBE_COLORS.dupinPositive : PROBE_COLORS.dupinNegative}
            strokeWidth={2}
          />
        ))}
        <line x1={0} y1={0} x2={tip[0]} y2={tip[1]} className="euler-hand" />
        <circle cx={tip[0]} cy={tip[1]} r={3.5} className="euler-knob" />
      </svg>
      <div className="euler-text">
        <div>{t.probe.euler}</div>
        <strong>{t.probe.eulerValue(deg, n3(k))}</strong>
        <div className="probe-note">{t.probe.eulerHint}</div>
      </div>
    </div>
  );
}

/** Curl F, çark ekseni ve ω; halka sirkülasyonu Γ ve Γ/(πr²) → (curl F)·n. */
function CurlRows({ curl }: { curl: CurlView }) {
  const t = useT();
  return (
    <>
      <dl>
        <Row color={CURL_COLORS.center} label={t.flux.center} value={vec(curl.center)} />
        <Row color={PROBE_COLORS.circle} label="curl F" value={vec(curl.curl)} />
        <Row color={CURL_COLORS.axle} label="n" value={vec(curl.axis)} />
        <Row color={CURL_COLORS.axle} label="(curl F)·n" value={n3(curl.normalCurl)} />
        <Row
          color={CURL_COLORS.paddle}
          label="ω"
          value={`${n3(curl.omega)} rad/s  ${curl.omega > 0 ? '↺' : curl.omega < 0 ? '↻' : ''}`}
        />
        <Row
          color={FLUX_COLORS.positive}
          label="Γ"
          value={`${n3(curl.circulation)}  πr² = ${n3(curl.area)}`}
        />
        <Row color={FLUX_COLORS.positive} label="Γ/πr²" value={n3(curl.circulation / curl.area)} />
      </dl>
      <div className="flux-legend">
        <span>{t.curl.against}</span>
        <span
          className="field-gradient"
          style={{
            background: `linear-gradient(to right, ${FLUX_COLORS.negative}, ${FLUX_COLORS.neutral}, ${FLUX_COLORS.positive})`,
          }}
        />
        <span>{t.curl.along}</span>
      </div>
    </>
  );
}

/** Akı, Φ/V ve merkezdeki div F; bileşenler Φᵢ/V ve ∂Fᵢ/∂xᵢ yan yana. */
function FluxRows({ flux }: { flux: FluxView }) {
  const t = useT();
  const perVolume = flux.flux / flux.volume;
  const names = ['∂P/∂x', '∂Q/∂y', '∂R/∂z'];
  return (
    <>
      <dl>
        <Row color={PROBE_COLORS.point} label={t.flux.center} value={vec(flux.center)} />
        <Row
          color={FLUX_COLORS.positive}
          label="Φ"
          value={`${n3(flux.flux)}  V = ${n3(flux.volume)}`}
        />
        <Row color={FLUX_COLORS.positive} label="Φ/V" value={n3(perVolume)} />
        <Row
          color={PROBE_COLORS.circle}
          label="div F"
          value={`${n3(flux.divergence)}  ${t.flux.atCenter}`}
        />
      </dl>
      <table className="flux-table">
        <thead>
          <tr>
            <th />
            <th>Φᵢ/V</th>
            <th>{t.flux.exact}</th>
          </tr>
        </thead>
        <tbody>
          {[0, 1, 2].map((i) => (
            <tr key={i}>
              <th>{['x', 'y', 'z'][i]}</th>
              <td>{n3(flux.components[i]! / flux.volume)}</td>
              <td>
                {names[i]} = {n3(flux.partials[i]!)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="flux-legend">
        <span>{t.flux.inward}</span>
        <span
          className="field-gradient"
          style={{
            background: `linear-gradient(to right, ${FLUX_COLORS.negative}, ${FLUX_COLORS.neutral}, ${FLUX_COLORS.positive})`,
          }}
        />
        <span>{t.flux.outward}</span>
      </div>
    </>
  );
}

const n3 = (v: number) => (Number.isFinite(v) ? formatNumber(v, 3) : '—');
const vec = (v: readonly number[] | null) => (v ? vectorText(v) : '—');

/** Eğri: konum, hız, ivme, Frenet çerçevesi, κ, τ, salınım çemberi, a_T/a_N, yay uzunluğu. */
function CurveRows({ id, probe }: { id: string; probe: CurveView }) {
  const t = useT();
  const warning =
    probe.speed === 0 ? t.probe.cusp : probe.curvature === 0 ? t.probe.straight : null;
  return (
    <>
      <dl>
        <Row color={PROBE_COLORS.point} label="t" value={n3(probe.t)} />
        <Row color={PROBE_COLORS.point} label="r" value={vec(probe.point)} />
        <Row
          color={PROBE_COLORS.T}
          label="v"
          value={`${vec(probe.velocity)}  |v| = ${n3(probe.speed)}`}
        />
        <Row color={PROBE_COLORS.acceleration} label="a" value={vec(probe.acceleration)} />
        <Row
          color={PROBE_COLORS.acceleration}
          label="aT, aN"
          value={`${n3(probe.tangential)}, ${n3(probe.normal)}`}
        />
        <Row color={PROBE_COLORS.T} label="T" value={vec(probe.T)} />
        <Row color={PROBE_COLORS.N} label="N" value={vec(probe.N)} />
        <Row color={PROBE_COLORS.B} label="B" value={vec(probe.B)} />
        <Row
          color={PROBE_COLORS.circle}
          label="κ"
          value={`${n3(probe.curvature)}  R = ${n3(probe.osculating?.radius ?? NaN)}`}
        />
        <Row color={PROBE_COLORS.circle} label="τ" value={n3(probe.torsion)} />
        {probe.extras.darboux !== undefined && (
          <Row
            color={PROBE_COLORS.darboux}
            label="ω"
            value={
              probe.extras.darboux
                ? t.curveExtras.darbouxRow(
                    vec(probe.extras.darboux),
                    n3(Math.hypot(...probe.extras.darboux)),
                  )
                : '—'
            }
          />
        )}
        {probe.extras.sphere !== undefined && (
          <Row
            color={PROBE_COLORS.circle}
            label={t.curveExtras.sphere}
            value={
              probe.extras.sphere
                ? t.curveExtras.sphereRow(
                    vec(probe.extras.sphere.center),
                    n3(probe.extras.sphere.radius),
                  )
                : t.curveExtras.sphereNone
            }
          />
        )}
        <Row color={PROBE_COLORS.point} label="s" value={n3(probe.arcLength)} />
        {probe.bishop && (
          <>
            <Row color={PROBE_COLORS.N} label="M₁" value={vec(probe.bishop.M1)} />
            <Row color={PROBE_COLORS.B} label="M₂" value={vec(probe.bishop.M2)} />
            <Row
              color={PROBE_COLORS.circle}
              label="k₁, k₂"
              value={`${n3(probe.bishop.k1)}, ${n3(probe.bishop.k2)}`}
            />
            <Row
              color={PROBE_COLORS.circle}
              label="θ"
              value={
                Number.isFinite(probe.bishop.theta)
                  ? `${n3((probe.bishop.theta * 180) / Math.PI)}°  ${t.probe.thetaHint}`
                  : '—'
              }
            />
          </>
        )}
      </dl>
      {warning && <p className="probe-warning">{warning}</p>}
      {probe.extras.plot && <CurvaturePlots id={id} t={probe.t} plot={probe.extras.plot} />}
    </>
  );
}

/** κ(t) ve τ(t) küçük çoklu grafikleri: ortak t ekseni, imleç prob, sürüklemek probu taşır. */
function CurvaturePlots({
  id,
  t: at,
  plot,
}: {
  id: string;
  t: number;
  plot: NonNullable<CurveView['extras']['plot']>;
}) {
  const t = useT();
  const [hover, setHover] = useState<number | null>(null);
  const scrub = (v: number) => {
    const obj = useObjects.getState().objects.find((o) => o.id === id);
    if (obj) useObjects.getState().update(id, { probe: { ...obj.probe, t: v } });
  };
  const common = {
    times: plot.t,
    cursor: at,
    hover,
    onHover: setHover,
    onScrub: scrub,
  };
  return (
    <div className="trajectory-plots curvature-plots">
      <LinePlot
        {...common}
        title="κ(t)"
        series={[{ key: 'k', color: PROBE_COLORS.circle, values: plot.kappa }]}
        label={(lo, hi) => t.curveExtras.plotLabel('κ(t)', lo, hi)}
      />
      <LinePlot
        {...common}
        title="τ(t)"
        robust
        series={[{ key: 'tau', color: PROBE_COLORS.B, values: plot.tau }]}
        label={(lo, hi) => t.curveExtras.plotLabel('τ(t)', lo, hi)}
      />
      <div className="trajectory-axis">
        <span>{n3(plot.t[0] ?? 0)}</span>
        <span>t = {n3(hover ?? at)}</span>
        <span>{n3(plot.t[plot.t.length - 1] ?? 0)}</span>
      </div>
    </div>
  );
}

function Row({ color, label, value }: { color: string; label: string; value: string }) {
  return (
    <div className="probe-row">
      <dt>
        <span className="probe-chip" style={{ background: color }} aria-hidden />
        {label}
      </dt>
      <dd>{value}</dd>
    </div>
  );
}
