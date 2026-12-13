import { formatNumber } from '../core/format.ts';
import { wrapAngle } from '../core/parallelTransport.ts';
import type { GeodesicSettings } from '../core/geodesicSettings.ts';
import { useT } from '../i18n/index.ts';
import { useGeodesics } from '../state/GeodesicSync.ts';

/**
 * Yüzey satırında jeodezik atışı: başlangıç (u₀, v₀) ya da açık yüzeyde (x₀, y₀), açı ve
 * uzunluk; jeodezik çemberler. Okuma: yay uzunluğu, hız sapması (doğruluk), Clairaut L_z
 * başta ve sonda (dönel yüzeyde sabit kalmalı).
 */
export function GeodesicControls({
  id,
  value,
  explicit,
  fromProbe,
  onChange,
}: {
  id: string;
  value: GeodesicSettings;
  explicit: boolean;
  /** Açık yüzeyde prob açık: başlangıç ve yön probdan. */
  fromProbe: boolean;
  onChange: (patch: Partial<GeodesicSettings>) => void;
}) {
  const t = useT();
  const readout = useGeodesics((s) => s[id]);
  const [a, b] = explicit ? ['x₀', 'y₀'] : ['u₀', 'v₀'];
  const [c, d] = explicit ? ['x₁', 'y₁'] : ['u₁', 'v₁'];
  const n = (v: number, d = 3) => (Number.isFinite(v) ? formatNumber(v, d) : '—');
  return (
    <div className="field-row geodesic-row">
      <label className="field-check" title={t.geodesic.title}>
        <input
          type="checkbox"
          checked={value.enabled}
          onChange={(e) => onChange({ enabled: e.target.checked })}
        />
        {t.geodesic.toggle}
      </label>
      {value.enabled && (
        <>
          <select
            aria-label={t.geodesic.mode}
            title={
              value.mode === 'connect'
                ? t.geodesic.connectHint
                : value.mode === 'transport'
                  ? t.geodesic.transportHint
                  : t.geodesic.title
            }
            value={value.mode}
            onChange={(e) => onChange({ mode: e.target.value as GeodesicSettings['mode'] })}
          >
            <option value="shoot">{t.geodesic.modes.shoot}</option>
            <option value="connect">{t.geodesic.modes.connect}</option>
            <option value="transport">{t.geodesic.modes.transport}</option>
          </select>
          {fromProbe ? (
            <span className="record-hint">{t.geodesic.fromProbe}</span>
          ) : (
            <>
              <Field
                label={a}
                value={value.u}
                placeholder={t.geodesic.auto}
                onChange={(u) => onChange({ u })}
              />
              <Field
                label={b}
                value={value.v}
                placeholder={t.geodesic.auto}
                onChange={(v) => onChange({ v })}
              />
              {value.mode !== 'connect' && (
                <label className="geodesic-field">
                  <span>θ°</span>
                  <input
                    className="bounds-input"
                    type="number"
                    step={5}
                    value={value.angle}
                    aria-label={t.geodesic.angle}
                    onChange={(e) => {
                      const v = Number(e.target.value);
                      if (e.target.value !== '' && Number.isFinite(v)) onChange({ angle: v });
                    }}
                  />
                </label>
              )}
            </>
          )}
          {value.mode === 'connect' ? (
            <>
              <span aria-hidden>→</span>
              <Field
                label={c}
                value={value.u2}
                placeholder={t.geodesic.auto}
                onChange={(u2) => onChange({ u2 })}
              />
              <Field
                label={d}
                value={value.v2}
                placeholder={t.geodesic.auto}
                onChange={(v2) => onChange({ v2 })}
              />
            </>
          ) : value.mode === 'transport' ? (
            <Field
              label="ρ"
              value={value.radius}
              placeholder={t.geodesic.auto}
              title={t.geodesic.radius}
              onChange={(radius) => onChange({ radius })}
            />
          ) : (
            <>
              <Field
                label="s"
                value={value.length}
                placeholder={t.geodesic.auto}
                title={t.geodesic.length}
                onChange={(length) => onChange({ length })}
              />
              <label className="field-check" title={t.geodesic.circlesTitle}>
                <input
                  type="checkbox"
                  checked={value.circles}
                  onChange={(e) => onChange({ circles: e.target.checked })}
                />
                {t.geodesic.circles}
              </label>
            </>
          )}
          {readout?.connect && (
            <p className="geodesic-readout" role="status">
              {readout.connect.failed
                ? t.geodesic.connectFailed
                : t.geodesic.connectReadout(
                    n(readout.arc, 4),
                    n(readout.connect.chord, 4),
                    readout.connect.iterations,
                  )}
            </p>
          )}
          {readout?.transport && (
            <p className="geodesic-readout" role="status">
              {readout.transport.failed
                ? t.geodesic.transportFailed
                : t.geodesic.transportReadout(
                    n((readout.transport.holonomy * 180) / Math.PI, 2),
                    curvatureDegrees(readout.transport.curvature, n),
                    readout.transport.drift.toExponential(1),
                  )}
            </p>
          )}
          {readout && !readout.connect && !readout.transport && (
            <p className="geodesic-readout" role="status">
              {t.geodesic.readout(
                n(readout.arc),
                readout.drift.toExponential(1),
                n(readout.clairaut[0]),
                n(readout.clairaut[1]),
              )}
              {readout.stop !== 'length' && ` · ${t.geodesic.stops[readout.stop]}`}
            </p>
          )}
        </>
      )}
    </div>
  );
}

function Field({
  label,
  value,
  placeholder,
  title,
  onChange,
}: {
  label: string;
  value: string;
  placeholder: string;
  title?: string;
  onChange: (v: string) => void;
}) {
  return (
    <label className="geodesic-field" title={title}>
      <span>{label}</span>
      <input
        className="bounds-input"
        value={value}
        placeholder={placeholder}
        spellCheck={false}
        inputMode="decimal"
        aria-label={title ?? label}
        onChange={(e) => onChange(e.target.value)}
      />
    </label>
  );
}

/** ∬K dA derece olarak; 360°'yi aşıyorsa (−180°, 180°] aralığına indirgenmişi de: "589.6° ≡ −130.4°". */
function curvatureDegrees(k: number, n: (v: number, d?: number) => string): string {
  const deg = (k * 180) / Math.PI;
  const wrapped = (wrapAngle(k) * 180) / Math.PI;
  return Math.abs(deg - wrapped) > 1e-6 ? `${n(deg, 2)}° ≡ ${n(wrapped, 2)}` : n(deg, 2);
}
