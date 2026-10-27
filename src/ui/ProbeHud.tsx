import { convertLatexToMarkup } from 'mathlive';
import { formatNumber } from '../core/format.ts';
import { tangentPlaneLatex, vectorText, type Probe } from '../core/probe.ts';
import { useT } from '../i18n/index.ts';
import { PROBE_COLORS } from '../scene/probeMeshes.ts';
import { resolveObjects } from '../state/analyze.ts';
import { useObjects } from '../state/objects.ts';
import { probeOf } from '../state/probe.ts';
import { useSettings } from '../state/settings.ts';

/** Probların değerleri: nokta, gradyan, yönlü türev, normal ve teğet düzlem. */
export function ProbeHud() {
  const t = useT();
  const objects = useObjects((s) => s.objects);
  const bounds = useSettings((s) => s.bounds);
  const resolution = resolveObjects(objects);
  const probes = objects
    .map((obj, index) => ({ obj, index, probe: probeOf(obj, resolution, bounds) }))
    .filter((p): p is { obj: (typeof objects)[number]; index: number; probe: Probe } => !!p.probe);
  if (probes.length === 0) return null;

  return (
    <div className="probe-hud" aria-live="polite">
      {probes.map(({ obj, index, probe }) => (
        <section key={obj.id} aria-label={t.probe.title(index + 1)}>
          <h2>{t.probe.title(index + 1)}</h2>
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
        </section>
      ))}
      <p className="probe-hint">{t.probe.hint}</p>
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
