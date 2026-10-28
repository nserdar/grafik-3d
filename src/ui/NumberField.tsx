import { useState } from 'react';
import { formatNumber } from '../core/format.ts';

/**
 * Sayı alanı: odaktayken yazılan metin korunur (eksi işareti, yarım sayı); geçerli her değer
 * hemen bildirilir. Odak dışında dışarıdan gelen değeri gösterir.
 */
export function NumberField({
  value,
  label,
  decimals = 3,
  disabled,
  onCommit,
}: {
  value: number;
  label: string;
  decimals?: number;
  disabled?: boolean;
  onCommit?: (v: number) => void;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  const shown = formatNumber(Math.abs(value) < 0.5 * 10 ** -decimals ? 0 : value, decimals);
  return (
    <input
      className="number-field"
      inputMode="decimal"
      aria-label={label}
      title={label}
      value={draft ?? shown}
      disabled={disabled || !onCommit}
      onFocus={() => setDraft(shown)}
      onBlur={() => setDraft(null)}
      onChange={(e) => {
        setDraft(e.target.value);
        const v = Number(e.target.value.replace(',', '.'));
        if (e.target.value.trim() !== '' && Number.isFinite(v)) onCommit?.(v);
      }}
      onKeyDown={(e) => {
        if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
      }}
    />
  );
}
