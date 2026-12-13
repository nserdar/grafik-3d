import { CURVE_NETS, type CurveNet } from '../core/shading.ts';
import { useT } from '../i18n/index.ts';
import { CURVE_NET_COLORS } from '../state/CurveNetSync.ts';

/** Eğri ağı seçimi (eğrilik çizgileri / asimptotik eğriler) ve renk anahtarı. */
export function CurveNetControl({
  value,
  onChange,
}: {
  value: CurveNet;
  onChange: (value: CurveNet) => void;
}) {
  const t = useT();
  const n = t.shading.net;
  const key = (color: string, label: string) => (
    <span className="net-key" key={label}>
      <i style={{ background: color }} aria-hidden />
      {label}
    </span>
  );
  return (
    <div className="field-row shading-row net-row">
      <select
        aria-label={n.label}
        title={n.hint}
        value={value}
        onChange={(e) => onChange(e.target.value as CurveNet)}
      >
        {CURVE_NETS.map((c) => (
          <option key={c} value={c}>
            {n[c]}
          </option>
        ))}
      </select>
      {(value === 'principal' || value === 'both') && [
        key(CURVE_NET_COLORS.k1, 'κ₁'),
        key(CURVE_NET_COLORS.k2, 'κ₂'),
      ]}
      {(value === 'asymptotic' || value === 'both') && key(CURVE_NET_COLORS.a1, n.asymptoticKey)}
    </div>
  );
}
