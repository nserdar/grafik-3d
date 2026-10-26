/** [min, max] aralığını eşit aralıklı `n` noktaya böler (uçlar dahil). */
export function linspace(min: number, max: number, n: number): Float64Array {
  if (!Number.isInteger(n) || n < 2) throw new RangeError(`n en az 2 olmalı: ${n}`);
  const out = new Float64Array(n);
  const step = (max - min) / (n - 1);
  for (let i = 0; i < n; i++) out[i] = min + i * step;
  out[n - 1] = max; // kayan nokta birikimini önle
  return out;
}
