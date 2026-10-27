import type { Point3 } from './curve.ts';
import type { MeshData } from './mesh.ts';

/**
 * Üçgen ağı üzerinde düğüm değerlerinin sıfır kümesi (marching triangles): her üçgen,
 * işaret değiştiren iki kenarı arasında bir parça verir; parçalar ortak noktalar üzerinden
 * kırık çizgilere bağlanır.
 *
 * Kesit (z = c): değer z − c. İki yüzeyin kesişimi: birinci yüzeyin ağında ikinci yüzeyin
 * örtük fonksiyonu G(x, y, z). Değeri tanımsız (NaN) düğüme değen kenarlar atlanır.
 */
export function zeroSet(mesh: MeshData, values: Float64Array): Point3[][] {
  const pos = mesh.positions;
  const idx = mesh.indices;

  // Nokta kimliği konumdan (nicemlenmiş): düğümleri paylaşılmayan ağlarda da (marching
  // cubes) komşu üçgenlerin aynı kenardaki kesişimleri aynı noktaya düşer.
  let extent = 0;
  for (let i = 0; i < pos.length; i++) extent = Math.max(extent, Math.abs(pos[i]!));
  const quantum = 1e-6 * (extent || 1);
  const ids = new Map<string, number>();
  const points: Point3[] = [];
  const idOf = (p: Point3) => {
    const key = `${Math.round(p[0] / quantum)},${Math.round(p[1] / quantum)},${Math.round(p[2] / quantum)}`;
    let id = ids.get(key);
    if (id === undefined) {
      id = points.length;
      points.push(p);
      ids.set(key, id);
    }
    return id;
  };

  const crossing = (a: number, b: number): number | null => {
    const va = values[a]!;
    const vb = values[b]!;
    if (!Number.isFinite(va) || !Number.isFinite(vb)) return null;
    // Tam sıfır düğüm tek tarafa alınır (aynı noktanın iki kez sayılmasını önler)
    const sa = va === 0 ? 1e-300 : va;
    const sb = vb === 0 ? 1e-300 : vb;
    if (sa > 0 === sb > 0) return null;
    // Kenar yönden bağımsız hesaplanır: iki üçgen aynı noktayı versin
    const [lo, hi, vlo, vhi] = a < b ? [a, b, sa, sb] : [b, a, sb, sa];
    const t = vlo / (vlo - vhi);
    return idOf([
      pos[3 * lo]! + t * (pos[3 * hi]! - pos[3 * lo]!),
      pos[3 * lo + 1]! + t * (pos[3 * hi + 1]! - pos[3 * lo + 1]!),
      pos[3 * lo + 2]! + t * (pos[3 * hi + 2]! - pos[3 * lo + 2]!),
    ]);
  };

  // Parçalar: nokta kimliği çiftleri; nokta → parçalar bitişikliği
  const segments: [number, number][] = [];
  const byPoint = new Map<number, number[]>();
  for (let t = 0; t < idx.length; t += 3) {
    const [a, b, c] = [idx[t]!, idx[t + 1]!, idx[t + 2]!];
    const ends = [crossing(a, b), crossing(b, c), crossing(c, a)].filter(
      (k): k is number => k !== null,
    );
    if (ends.length !== 2 || ends[0] === ends[1]) continue;
    const s = segments.length;
    segments.push([ends[0]!, ends[1]!]);
    for (const k of ends) byPoint.set(k, [...(byPoint.get(k) ?? []), s]);
  }

  // Zincirleme: `point`'ten başlayıp `seg` parçasıyla yürü; uğranan noktaları döndür.
  const used = new Uint8Array(segments.length);
  const walk = (seg: number | undefined, point: number): number[] => {
    const visited: number[] = [];
    while (seg !== undefined) {
      used[seg] = 1;
      const [p, q] = segments[seg]!;
      point = p === point ? q : p;
      visited.push(point);
      seg = byPoint.get(point)?.find((x) => !used[x]);
    }
    return visited;
  };
  const lines: Point3[][] = [];
  for (let s = 0; s < segments.length; s++) {
    if (used[s]) continue;
    const start = segments[s]![0];
    // İleri: start'tan öbür uca; kapalı halkada start'a geri döner.
    const forward = walk(s, start);
    // Geri: start'ın diğer parçası (açık eğride)
    const backward = walk(
      byPoint.get(start)?.find((x) => !used[x]),
      start,
    );
    lines.push([...backward.reverse(), start, ...forward].map((k) => points[k]!));
  }
  return lines.filter((l) => l.length >= 2);
}
