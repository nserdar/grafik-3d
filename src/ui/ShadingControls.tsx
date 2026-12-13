import type { CurvatureStats } from '../geometry/curvatureMap.ts';
import { formatNumber } from '../core/format.ts';
import { useT } from '../i18n/index.ts';
import { CURVATURE_MODES, isCurvatureMode, type ShadingSettings } from '../core/shading.ts';

import type { DistanceInfo } from '../geometry/heatGeodesic.ts';
import { DIVERGING_GRADIENT, VIRIDIS_GRADIENT } from './gradients.ts';
import { NumberField } from './NumberField.tsx';

/** Yükseklik rengi, kontur ve ızgara çizgileri (eğride yalnızca renk). */
export function ShadingControls({
  value,
  lines,
  curvatureModes,
  curvature,
  stats,
  distance,
  flowFields,
  flowRange,
  onChange,
}: {
  /** Yüzey LIC için seçilebilir alan satırlarının adları (yalnızca parametrik/açık yüzeyde). */
  flowFields?: readonly string[];
  /** Yüzey LIC renginin aralığı (worker'dan). */
  flowRange?: readonly [number, number] | undefined;
  /** Jeodezik uzaklık boyaması (worker'dan). */
  distance?: DistanceInfo | undefined;
  value: ShadingSettings;
  /** Yüzey (eğri değil): kontur/ızgara. */
  lines: boolean;
  /** Eğrilik kipleri seçilebilir (İleri düzey ya da kip zaten açık). */
  curvatureModes: boolean;
  /** Eğriliğe göre boyamada ölçeğin aralığı (worker'dan). */
  curvature: readonly [number, number] | undefined;
  /** Sayısal öz-denetim (∫∫K dA, max |H|, χ). */
  stats: CurvatureStats | undefined;
  onChange: (patch: Partial<ShadingSettings>) => void;
}) {
  const t = useT();
  return (
    <>
      <div className="field-row shading-row">
        <select
          aria-label={t.shading.color}
          title={t.shading.color}
          value={value.colorMode}
          onChange={(e) => {
            const colorMode = e.target.value as ShadingSettings['colorMode'];
            const keep = value.flowField && flowFields?.includes(value.flowField);
            onChange(
              colorMode === 'flow' && !keep && flowFields?.[0]
                ? { colorMode, flowField: flowFields[0] }
                : { colorMode },
            );
          }}
        >
          <option value="solid">{t.shading.solid}</option>
          <option value="height">{t.shading.height}</option>
          {(value.colorMode === 'flow' || (flowFields && flowFields.length > 0)) && (
            <option value="flow">{t.shading.flow.label}</option>
          )}
          {curvatureModes && (
            <optgroup label={t.shading.curvatureGroup}>
              {CURVATURE_MODES.map((m) => (
                <option key={m} value={m}>
                  {t.shading.curvature[m]}
                </option>
              ))}
              {lines && <option value="distance">{t.shading.distance.label}</option>}
            </optgroup>
          )}
        </select>
        {value.colorMode === 'height' && (
          <span className="field-gradient" style={{ background: VIRIDIS_GRADIENT }} aria-hidden />
        )}
        {isCurvatureMode(value.colorMode) && curvature && (
          <span
            className="field-legend"
            aria-label={t.shading.curvature[value.colorMode]}
            title={t.shading.curvatureHint}
          >
            {formatNumber(curvature[0], 3)}
            <span className="field-gradient" style={{ background: DIVERGING_GRADIENT }} />
            {formatNumber(curvature[1], 3)}
          </span>
        )}
        {lines && (
          <>
            <label className="field-check">
              <input
                type="checkbox"
                checked={value.contours}
                onChange={(e) => onChange({ contours: e.target.checked })}
              />
              {t.shading.contours}
            </label>
            <label className="field-check">
              <input
                type="checkbox"
                checked={value.grid}
                onChange={(e) => onChange({ grid: e.target.checked })}
              />
              {t.shading.grid}
            </label>
            <label className="field-check">
              {t.shading.opacity}
              <input
                type="range"
                className="flux-size"
                min={0.1}
                max={1}
                step={0.05}
                value={value.opacity}
                aria-label={t.shading.opacity}
                onChange={(e) => onChange({ opacity: Number(e.target.value) })}
              />
            </label>
          </>
        )}
      </div>
      {isCurvatureMode(value.colorMode) && stats && <CurvatureCheck stats={stats} />}
      {value.colorMode === 'flow' && (
        <div className="field-row shading-row" title={t.shading.flow.hint}>
          <select
            aria-label={t.shading.flow.field}
            title={t.shading.flow.field}
            value={value.flowField ?? ''}
            onChange={(e) => onChange({ flowField: e.target.value })}
          >
            {!flowFields?.includes(value.flowField ?? '') && (
              <option value={value.flowField ?? ''}>{t.shading.flow.none}</option>
            )}
            {flowFields?.map((name) => (
              <option key={name} value={name}>
                {name}
              </option>
            ))}
          </select>
          <label className="field-check" title={t.field.licLogHint}>
            <input
              type="checkbox"
              checked={value.flowLog === true}
              onChange={(e) => onChange({ flowLog: e.target.checked ? true : undefined })}
            />
            {t.field.licLog}
          </label>
          {flowRange && (
            <span className="field-legend" aria-label={t.shading.flow.legend}>
              {formatNumber(flowRange[0], 3)}
              <span className="field-gradient" style={{ background: VIRIDIS_GRADIENT }} />
              {formatNumber(flowRange[1], 3)}
              {value.flowLog ? ' (log)' : ''}
            </span>
          )}
        </div>
      )}
      {value.colorMode === 'distance' && (
        <div className="field-row shading-row" title={t.shading.distance.hint}>
          <span className="rotation-label">{t.shading.distance.from}</span>
          {[0, 1, 2].map((i) => (
            <NumberField
              key={i}
              value={(value.distanceFrom ?? [0, 0, 0])[i]!}
              label={`${t.shading.distance.from} ${'xyz'[i]}`}
              onCommit={(v) => {
                const next = [...(value.distanceFrom ?? [0, 0, 0])] as [number, number, number];
                next[i] = v;
                onChange({ distanceFrom: next });
              }}
            />
          ))}
          {distance && (
            <>
              <span className="field-legend">
                0
                <span className="field-gradient" style={{ background: VIRIDIS_GRADIENT }} />
                {formatNumber(distance.max, 3)}
              </span>
              <span className="geodesic-readout">
                {t.shading.distance.readout(
                  distance.source.map((c) => formatNumber(c, 3)).join(', '),
                  formatNumber(distance.step, 3),
                )}
              </span>
            </>
          )}
        </div>
      )}
    </>
  );
}

/**
 * Gauss–Bonnet ve minimal yüzey öz-denetimi: kapalı yüzeyde ∫∫K dA = 2πχ (χ ağın
 * kaynaklanmış topolojisinden, K dual türevlerden — iki bağımsız hesap), açıkta yalnızca ∫∫K dA.
 */
function CurvatureCheck({ stats }: { stats: CurvatureStats }) {
  const t = useT();
  const { totalK, maxH, chi } = stats;
  const target = chi === null ? null : 2 * Math.PI * chi;
  const ok = target !== null && Math.abs(totalK - target) <= GAUSS_BONNET_TOLERANCE * 4 * Math.PI;
  return (
    <p className="geodesic-readout curvature-check" title={t.shading.checkHint}>
      ∫∫K dA = {formatSmall(totalK)} = {formatNumber(totalK / Math.PI, 3)}π
      {target !== null && (
        <>
          {' · '}χ = {chi} → 2πχ = {formatSmall(target)} {ok ? '✓' : '✗'}
        </>
      )}
      {' · '}max|H| = {formatSmall(maxH)}
      {maxH < MINIMAL_H && ` (${t.shading.minimal})`}
      {stats.boundary && <BoundaryLine check={stats.boundary} />}
    </p>
  );
}

/** Açık yüzey: ∫∫K dA + ∮k_g ds + Σθ = 2π (parametre dikdörtgeninde). */
function BoundaryLine({ check }: { check: NonNullable<CurvatureStats['boundary']> }) {
  const t = useT();
  const { interior, geodesic, corners } = check;
  const sum = interior + geodesic + corners;
  const ok = Math.abs(sum - 2 * Math.PI) <= BOUNDARY_TOLERANCE * 2 * Math.PI;
  return (
    <span className="boundary-check" title={t.shading.boundaryHint}>
      <br />
      ∫∫K dA + ∮k<sub>g</sub> ds + Σθ = {formatSmall(interior)} + {formatSmall(geodesic)} +{' '}
      {formatSmall(corners)} = {formatNumber(sum / Math.PI, 4)}π {ok ? '✓' : '✗'}
    </span>
  );
}

/** Sınırlı Gauss–Bonnet kabulü: 2π'nin 1e-4'ü (Gauss–Legendre, kesin türevler). */
const BOUNDARY_TOLERANCE = 1e-4;

/** Gauss–Bonnet kabulü: 4π'nin %1'i (ağ çözünürlüğü kaynaklı yamuk kuralı hatası). */
const GAUSS_BONNET_TOLERANCE = 0.01;
/** Bunun altında max |H| sayısal sıfır sayılır (dual türevler kesin; kalan yuvarlama). */
const MINIMAL_H = 1e-8;

function formatSmall(v: number) {
  return v !== 0 && Math.abs(v) < 1e-3 ? v.toExponential(1) : formatNumber(v, 3);
}
