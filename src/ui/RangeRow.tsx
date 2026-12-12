import { MathField } from './MathField.tsx';

/** "a ≤ t ≤ b" biçiminde iki küçük matematik alanı (eğride t, yüzeyde u ve v). */
export function RangeRow({
  name,
  label,
  value,
  onChange,
}: {
  name: string;
  label: string;
  value: [string, string];
  onChange: (value: [string, string]) => void;
}) {
  return (
    <div className="t-range">
      <MathField
        className="range-field"
        value={value[0]}
        label={`${label} (min)`}
        onChange={(v) => onChange([v, value[1]])}
      />
      <span className="t-sep">≤ {name} ≤</span>
      <MathField
        className="range-field"
        value={value[1]}
        label={`${label} (max)`}
        onChange={(v) => onChange([value[0], v])}
      />
    </div>
  );
}
