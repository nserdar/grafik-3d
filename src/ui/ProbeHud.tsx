import { convertLatexToMarkup } from 'mathlive';
import { formatNumber } from '../core/format.ts';
import { tangentPlaneLatex, vectorText, type Probe } from '../core/probe.ts';
import { useT } from '../i18n/index.ts';
import { PROBE_COLORS } from '../scene/probeMeshes.ts';
import { resolveObjects } from '../state/analyze.ts';
import { useObjects } from '../state/objects.ts';
import { curlOf, type CurlView } from '../state/curl.ts';
import { CURL_COLORS } from '../state/CurlSync.ts';
import { fluxOf, type FluxView } from '../state/flux.ts';
import { FLUX_COLORS } from '../state/FluxSync.ts';
import { probeOf, type AnyProbe, type CurveView } from '../state/probe.ts';
import { useSettings } from '../state/settings.ts';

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
          {probe.kind === 'curve' ? <CurveRows probe={probe} /> : <SurfaceRows probe={probe} />}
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
        ) : (
          <Row color={PROBE_COLORS.gradient} label="∇F" value={vectorText(probe.gradient)} />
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
function CurveRows({ probe }: { probe: CurveView }) {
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
    </>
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
