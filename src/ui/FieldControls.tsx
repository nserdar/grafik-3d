import { formatNumber } from '../core/format.ts';
import { useT } from '../i18n/index.ts';
import { CURL_ARROW_COLOR } from '../geometry/jobs.ts';
import { FLUX_COLORS } from '../state/FluxSync.ts';
import {
  DEFAULT_PARTICLES,
  HELMHOLTZ_PARTS,
  PARTICLE_COUNTS,
  PARTICLE_SPEEDS,
  type FieldScale,
  type CurlSettings,
  type FieldSettings,
  type FluxSettings,
  type Seeding,
  type SliceAxis,
  type StreamSettings,
} from '../geometry/field.ts';
import { MathField } from './MathField.tsx';
import type { GpuField } from '../state/ParticleSync.ts';

import { VIRIDIS_GRADIENT } from './gradients.ts';

const DENSITIES = [4, 6, 8, 10, 12, 16, 20];
const SCALES: readonly FieldScale[] = ['linear', 'normalize', 'log'];

/** Vektör alanı: ok boyu, yoğunluk, renk, dilim düzlemi ve |F| renk ölçeği. */
export function FieldControls({
  value,
  magnitude,
  mapRange,
  mapStep,
  charges,
  gpu,
  onChange,
}: {
  /** Alan GPU'ya çevrilebiliyor mu (parçacıklar); çevrilemiyorsa neden. */
  gpu?: GpuField;
  value: FieldSettings;
  magnitude: readonly [number, number] | undefined;
  mapRange: readonly [number, number] | undefined;
  mapStep: number | undefined;
  /** Alan nokta yüklerinden kurulmuş: yük tohumlaması ve eşpotansiyeller sunulur. */
  charges: boolean;
  onChange: (patch: Partial<FieldSettings>) => void;
}) {
  const t = useT();
  const densities = DENSITIES.includes(value.density) ? DENSITIES : [...DENSITIES, value.density];
  return (
    <div className="field-controls">
      <div className="field-row">
        <select
          aria-label={t.field.length}
          title={t.field.length}
          value={value.scale}
          onChange={(e) => onChange({ scale: e.target.value as FieldScale })}
        >
          {SCALES.map((s) => (
            <option key={s} value={s}>
              {t.field[s]}
            </option>
          ))}
        </select>
        <select
          aria-label={t.field.density}
          title={t.field.density}
          value={value.density}
          onChange={(e) => onChange({ density: Number(e.target.value) })}
        >
          {densities.map((n) => (
            <option key={n} value={n}>
              {n}
            </option>
          ))}
        </select>
        <select
          aria-label={t.field.slice}
          title={t.field.slice}
          value={value.slice}
          onChange={(e) => onChange({ slice: e.target.value as SliceAxis })}
        >
          <option value="none">{t.field.sliceNone}</option>
          {(['x', 'y', 'z'] as const).map((a) => (
            <option key={a} value={a}>
              {t.field.slicePlane(a)}
            </option>
          ))}
        </select>
        {value.slice !== 'none' && (
          <MathField
            className="range-field"
            value={value.sliceAt}
            label={t.field.sliceAt(value.slice)}
            onChange={(sliceAt) => onChange({ sliceAt })}
          />
        )}
      </div>
      <div className="field-row">
        <label className="field-check">
          <input
            type="checkbox"
            checked={value.colorByMagnitude}
            onChange={(e) => onChange({ colorByMagnitude: e.target.checked })}
          />
          {t.field.colorByMagnitude}
        </label>
        {value.colorByMagnitude && magnitude && (
          <span className="field-legend" aria-label={t.field.magnitude} title={t.field.magnitude}>
            {formatNumber(magnitude[0], 3)}
            <span className="field-gradient" style={{ background: VIRIDIS_GRADIENT }} />
            {formatNumber(magnitude[1], 3)}
          </span>
        )}
      </div>
      <div className="field-row">
        <label className="field-check">
          <input
            type="checkbox"
            checked={value.arrows}
            onChange={(e) => onChange({ arrows: e.target.checked })}
          />
          {t.field.arrows}
        </label>
        <label className="field-check">
          <input
            type="checkbox"
            checked={value.stream.enabled}
            onChange={(e) => onChange({ stream: { ...value.stream, enabled: e.target.checked } })}
          />
          {t.field.streamlines}
        </label>
        <label className="field-check">
          <input
            type="checkbox"
            checked={value.flux.enabled}
            onChange={(e) => onChange({ flux: { ...value.flux, enabled: e.target.checked } })}
          />
          {t.flux.toggle}
        </label>
        <label className="field-check">
          <input
            type="checkbox"
            checked={value.curl.enabled}
            onChange={(e) => onChange({ curl: { ...value.curl, enabled: e.target.checked } })}
          />
          {t.curl.toggle}
        </label>
        <label className="field-check">
          <input
            type="checkbox"
            checked={value.curlArrows}
            onChange={(e) => onChange({ curlArrows: e.target.checked })}
          />
          <span className="probe-chip" style={{ background: CURL_ARROW_COLOR }} aria-hidden />
          {t.field.curlArrows}
        </label>
      </div>
      <div className="field-row" title={t.field.particles.hint}>
        <label className="field-check">
          <input
            type="checkbox"
            checked={value.particles !== undefined}
            disabled={gpu !== undefined && !gpu.ok && value.particles === undefined}
            onChange={(e) =>
              onChange({ particles: e.target.checked ? DEFAULT_PARTICLES : undefined })
            }
          />
          {t.field.particles.label}
        </label>
        {value.particles && (
          <>
            <select
              aria-label={t.field.particles.count}
              title={t.field.particles.count}
              value={value.particles.count}
              onChange={(e) =>
                onChange({ particles: { ...value.particles!, count: Number(e.target.value) } })
              }
            >
              {PARTICLE_COUNTS.map((n) => (
                <option key={n} value={n}>
                  {t.field.particles.countLabel(n)}
                </option>
              ))}
            </select>
            <select
              aria-label={t.field.particles.speed}
              title={t.field.particles.speed}
              value={value.particles.speed}
              onChange={(e) =>
                onChange({ particles: { ...value.particles!, speed: Number(e.target.value) } })
              }
            >
              {PARTICLE_SPEEDS.map((s) => (
                <option key={s} value={s}>
                  {`${s}×`}
                </option>
              ))}
            </select>
          </>
        )}
        {gpu && !gpu.ok && (
          <span className="geodesic-readout">{t.field.particles[gpu.reason]}</span>
        )}
      </div>
      <div className="field-row">
        <select
          aria-label={t.field.helmholtz.none}
          title={t.field.helmholtz.hint}
          value={value.helmholtz}
          onChange={(e) => onChange({ helmholtz: e.target.value as FieldSettings['helmholtz'] })}
        >
          {HELMHOLTZ_PARTS.map((q) => (
            <option key={q} value={q}>
              {t.field.helmholtz[q]}
            </option>
          ))}
        </select>
      </div>
      <div className="field-row">
        <select
          aria-label={t.field.map}
          title={t.field.map}
          value={value.map.quantity}
          onChange={(e) =>
            onChange({
              map: { ...value.map, quantity: e.target.value as FieldSettings['map']['quantity'] },
            })
          }
        >
          {(['none', 'div', 'curl', 'magnitude', 'lic'] as const).map((q) => (
            <option key={q} value={q}>
              {t.field.maps[q]}
            </option>
          ))}
        </select>
        {value.map.quantity !== 'none' && (
          <>
            <select
              aria-label={t.field.mapPlane}
              title={t.field.mapPlane}
              value={value.map.axis}
              onChange={(e) =>
                onChange({ map: { ...value.map, axis: e.target.value as 'x' | 'y' | 'z' } })
              }
            >
              {(['x', 'y', 'z'] as const).map((a) => (
                <option key={a} value={a}>
                  {t.field.slicePlane(a)}
                </option>
              ))}
            </select>
            <MathField
              className="range-field"
              value={value.map.at}
              label={t.field.mapPlane}
              onChange={(at) => onChange({ map: { ...value.map, at } })}
            />
            {mapRange && (
              <span className="field-legend" aria-label={t.field.map} title={t.field.map}>
                {formatNumber(mapRange[0], 3)}
                <span
                  className="field-gradient"
                  style={{
                    background:
                      value.map.quantity === 'div'
                        ? `linear-gradient(to right, ${FLUX_COLORS.negative}, ${FLUX_COLORS.neutral}, ${FLUX_COLORS.positive})`
                        : VIRIDIS_GRADIENT,
                  }}
                />
                {formatNumber(mapRange[1], 3)}
                {value.map.quantity === 'lic' && value.map.log ? ' (log)' : ''}
              </span>
            )}
            {value.map.quantity === 'lic' ? (
              <>
                <label className="field-check" title={t.field.licLogHint}>
                  <input
                    type="checkbox"
                    checked={value.map.log === true}
                    onChange={(e) => {
                      const next = { ...value.map };
                      delete next.log;
                      onChange({ map: e.target.checked ? { ...next, log: true } : next });
                    }}
                  />
                  {t.field.licLog}
                </label>
                <span className="geodesic-readout" title={t.field.licHint}>
                  {t.field.licNote}
                </span>
              </>
            ) : (
              <label className="field-check" title={t.field.mapContoursTitle}>
                <input
                  type="checkbox"
                  checked={value.map.contours === true}
                  onChange={(e) => onChange({ map: { ...value.map, contours: e.target.checked } })}
                />
                {t.field.mapContours}
                {value.map.contours && mapStep ? ` (Δ = ${formatNumber(mapStep, 3)})` : ''}
              </label>
            )}
          </>
        )}
      </div>
      {value.stream.enabled && (
        <StreamControls
          value={value.stream}
          charges={charges}
          onChange={(patch) => onChange({ stream: { ...value.stream, ...patch } })}
        />
      )}
      {charges && (
        <div className="field-row">
          <label className="field-check">
            <input
              type="checkbox"
              checked={value.equipotential.enabled}
              onChange={(e) =>
                onChange({ equipotential: { ...value.equipotential, enabled: e.target.checked } })
              }
            />
            {t.field.equipotential}
          </label>
          {value.equipotential.enabled && (
            <select
              aria-label={t.field.equipotentialCount}
              title={t.field.equipotentialCount}
              value={value.equipotential.count}
              onChange={(e) =>
                onChange({
                  equipotential: { ...value.equipotential, count: Number(e.target.value) },
                })
              }
            >
              {[1, 2, 3, 4, 5, 6].map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
          )}
        </div>
      )}
      {value.flux.enabled && (
        <FluxControls
          value={value.flux}
          onChange={(patch) => onChange({ flux: { ...value.flux, ...patch } })}
        />
      )}
      {value.curl.enabled && (
        <CurlControls
          value={value.curl}
          onChange={(patch) => onChange({ curl: { ...value.curl, ...patch } })}
        />
      )}
    </div>
  );
}

/** Diverjans probu: şekil, boyut (küçültünce Φ/V → div F) ve yüzey rengi. */
export function FluxControls({
  value,
  onChange,
}: {
  value: FluxSettings;
  onChange: (patch: Partial<FluxSettings>) => void;
}) {
  const t = useT();
  return (
    <div className="field-row stream-row">
      <select
        aria-label={t.flux.shape}
        title={t.flux.shape}
        value={value.shape}
        onChange={(e) => onChange({ shape: e.target.value as FluxSettings['shape'] })}
      >
        <option value="cube">{t.flux.cube}</option>
        <option value="sphere">{t.flux.sphere}</option>
      </select>
      <input
        type="range"
        className="flux-size"
        min={0.05}
        max={3}
        step={0.05}
        value={value.size}
        aria-label={t.flux.size}
        title={t.flux.size}
        onChange={(e) => onChange({ size: Number(e.target.value) })}
      />
      <span className="flux-size-value">{formatNumber(value.size, 2)}</span>
      <select
        aria-label={t.flux.view}
        title={t.flux.view}
        value={value.view}
        onChange={(e) => onChange({ view: e.target.value as FluxSettings['view'] })}
      >
        {(['total', 'x', 'y', 'z'] as const).map((v) => (
          <option key={v} value={v}>
            {t.flux.views[v]}
          </option>
        ))}
      </select>
    </div>
  );
}

/** Curl probu: eksen, halka yarıçapı, döndürme. */
export function CurlControls({
  value,
  onChange,
}: {
  value: CurlSettings;
  onChange: (patch: Partial<CurlSettings>) => void;
}) {
  const t = useT();
  const axis = Array.isArray(value.axis) ? 'custom' : value.axis;
  return (
    <div className="field-row stream-row">
      <select
        aria-label={t.curl.axis}
        title={t.curl.axis}
        value={axis}
        onChange={(e) => {
          const v = e.target.value;
          if (v !== 'custom') onChange({ axis: v as 'x' | 'y' | 'z' | 'curl' });
        }}
      >
        {(['x', 'y', 'z', 'curl'] as const).map((a) => (
          <option key={a} value={a}>
            {t.curl.axes[a]}
          </option>
        ))}
        {axis === 'custom' && <option value="custom">{t.curl.axes.custom}</option>}
      </select>
      <input
        type="range"
        className="flux-size"
        min={0.05}
        max={3}
        step={0.05}
        value={value.radius}
        aria-label={t.curl.radius}
        title={t.curl.radius}
        onChange={(e) => onChange({ radius: Number(e.target.value) })}
      />
      <span className="flux-size-value">{formatNumber(value.radius, 2)}</span>
      <label className="field-check">
        <input
          type="checkbox"
          checked={value.spin}
          onChange={(e) => onChange({ spin: e.target.checked })}
        />
        {t.curl.spin}
      </label>
    </div>
  );
}

const SEED_COUNTS = [1, 2, 3, 4, 5, 6, 8, 10, 12, 16];

/** Akım çizgisi tohumlama: kip, düzlem, sayı; tıklama kipinde tohum sayısı ve temizle. */
export function StreamControls({
  value,
  charges,
  onChange,
}: {
  value: StreamSettings;
  charges: boolean;
  onChange: (patch: Partial<StreamSettings>) => void;
}) {
  const t = useT();
  const counts = SEED_COUNTS.includes(value.count) ? SEED_COUNTS : [...SEED_COUNTS, value.count];
  return (
    <>
      <div className="field-row stream-row">
        <select
          aria-label={t.field.seeding}
          title={t.field.seeding}
          value={value.seeding}
          onChange={(e) => onChange({ seeding: e.target.value as Seeding })}
        >
          {(charges
            ? (['charges', 'plane', 'rake', 'click'] as const)
            : (['plane', 'rake', 'click'] as const)
          ).map((m) => (
            <option key={m} value={m}>
              {t.field.seedings[m]}
            </option>
          ))}
        </select>
        {value.seeding !== 'charges' && (
          <>
            <select
              aria-label={t.field.seedPlane}
              title={t.field.seedPlane}
              value={value.axis}
              onChange={(e) => onChange({ axis: e.target.value as 'x' | 'y' | 'z' })}
            >
              {(['x', 'y', 'z'] as const).map((a) => (
                <option key={a} value={a}>
                  {t.field.slicePlane(a)}
                </option>
              ))}
            </select>
            <MathField
              className="range-field"
              value={value.at}
              label={t.field.seedPlane}
              onChange={(at) => onChange({ at })}
            />
          </>
        )}
        {value.seeding !== 'click' && (
          <select
            aria-label={t.field.seedCount}
            title={t.field.seedCount}
            value={value.count}
            onChange={(e) => onChange({ count: Number(e.target.value) })}
          >
            {counts.map((n) => (
              <option key={n} value={n}>
                {value.seeding === 'plane' ? `${n}×${n}` : n}
              </option>
            ))}
          </select>
        )}
      </div>
      {value.seeding !== 'plane' && (
        <div className="field-row stream-row">
          {value.seeding === 'charges' && (
            <span className="stream-hint">{t.field.chargesHint}</span>
          )}
          {value.seeding !== 'charges' && (
            <span className="stream-hint">
              {value.seeding === 'rake' ? t.field.rakeHint : t.field.clickHint(value.points.length)}
            </span>
          )}
          {value.seeding === 'click' && value.points.length > 0 && (
            <button type="button" className="text-button" onClick={() => onChange({ points: [] })}>
              {t.field.clearSeeds}
            </button>
          )}
        </div>
      )}
    </>
  );
}
