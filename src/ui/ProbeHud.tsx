import { convertLatexToMarkup } from 'mathlive';
import { formatNumber } from '../core/format.ts';
import { tangentPlaneLatex, vectorText, type Probe } from '../core/probe.ts';
import { useT } from '../i18n/index.ts';
import { PROBE_COLORS } from '../scene/probeMeshes.ts';
import { resolveObjects } from '../state/analyze.ts';
import { useObjects } from '../state/objects.ts';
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
  if (probes.length === 0) return null;

  return (
    <div className="probe-hud" aria-live="polite">
      {probes.map(({ obj, index, probe }) => (
        <section key={obj.id} aria-label={t.probe.title(index + 1)}>
          <h2>{t.probe.title(index + 1)}</h2>
          {probe.kind === 'curve' ? <CurveRows probe={probe} /> : <SurfaceRows probe={probe} />}
        </section>
      ))}
      <p className="probe-hint">{t.probe.hint}</p>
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
