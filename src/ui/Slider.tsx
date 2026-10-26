import { formatNumber } from '../core/format.ts';
import { niceStep } from '../core/ticks.ts';

interface Props {
  value: number;
  min: number;
  max: number;
  label: string;
  onChange: (value: number, text: string) => void;
  /** Sürükleme başladı/bitti: bu arada sahne kaba çözünürlükte çizilir. */
  onDragChange: (dragging: boolean) => void;
}

/** Aralığın ~200 adıma bölündüğü kaydırıcı; değer adımın ondalık hanesine yuvarlanır. */
export function Slider({ value, min, max, label, onChange, onDragChange }: Props) {
  const step = niceStep(max - min, 200);
  const decimals = Math.max(0, -Math.floor(Math.log10(step)));

  return (
    <input
      type="range"
      className="slider"
      min={min}
      max={max}
      step={step}
      value={value}
      aria-label={label}
      onChange={(e) => {
        const v = Number(e.target.value);
        onChange(v, formatNumber(v, decimals));
      }}
      onPointerDown={() => onDragChange(true)}
      onPointerUp={() => onDragChange(false)}
      onPointerCancel={() => onDragChange(false)}
      onBlur={() => onDragChange(false)}
    />
  );
}
