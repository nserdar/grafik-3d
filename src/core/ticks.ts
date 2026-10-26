/**
 * Aralık uzunluğuna göre "güzel" bir işaret adımı seçer: 1, 2 ya da 5 × 10^k.
 * Ham adım (span / target) en yakın güzel sayıya yuvarlanır; sonuçta kabaca 6–13 işaret olur.
 */
export function niceStep(span: number, target = 8): number {
  if (!(span > 0) || !Number.isFinite(span)) throw new RangeError(`geçersiz aralık: ${span}`);
  const raw = span / target;
  const pow = 10 ** Math.floor(Math.log10(raw));
  const frac = raw / pow;
  const nice = frac < 1.5 ? 1 : frac < 3.5 ? 2 : frac < 7.5 ? 5 : 10;
  return nice * pow;
}

/** [min, max] içindeki, `step`'in tam katı olan işaret değerleri. */
export function ticks(min: number, max: number, step = niceStep(max - min)): number[] {
  const out: number[] = [];
  const first = Math.ceil(min / step - 1e-9);
  const last = Math.floor(max / step + 1e-9);
  for (let i = first; i <= last; i++) {
    // step'in ondalık hanesine yuvarla: 0.30000000000000004 yerine 0.3
    out.push(Number((i * step).toPrecision(12)));
  }
  return out;
}

/** İşaret etiketini kısa yazar: gereksiz sıfır yok, -0 yok. */
export function formatTick(v: number): string {
  if (Object.is(v, -0) || v === 0) return '0';
  return String(Number(v.toPrecision(6)));
}
