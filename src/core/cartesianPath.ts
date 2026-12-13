/**
 * Kartezyen yörünge: uç noktası A'dan B'ye doğru çizgide gider. Yol s ∈ [0, 1] eşit aralıklı
 * örneklenir, her örnekte hedef p(s) = p_A + s (p_B − p_A) için DLS ters kinematiği bir önceki
 * çözümden başlatılır (süreklilik). Zaman profili s(t)'ye uygulanır (bkz. samplePath).
 * Yalnızca konum: uç çerçevesinin yönelimi serbest. Tekilliğe yakın eklem hızları sıçrar; çizgi
 * ulaşılamazsa en büyük sapma ve B'deki eklem duruşunun B tablosundan farkı raporlanır.
 */
import { chain, type DhValues, type JointType } from './dh.ts';
import { dlsSolve, type IkJoint } from './jacobian.ts';

export type V3 = [number, number, number];

export interface CartesianPath {
  /** path[k] = q(k/N) (eklem sırasıyla). */
  path: number[][];
  /** Uç noktalar. */
  from: V3;
  to: V3;
  /** Çizgiden en büyük sapma (IK kalan hatası). */
  deviation: number;
  /** Bitişteki duruşun B tablosundan en büyük eklem farkı (dirsek dönmesi vb.). */
  endMismatch: number;
}

const tipOf = (rows: readonly DhValues[]): V3 => {
  const m = chain(rows).at(-1)!;
  return [m[3]!, m[7]!, m[11]!];
};

export function cartesianPath(
  rows: readonly DhValues[],
  jointTypes: readonly JointType[],
  joints: readonly IkJoint[],
  a: readonly number[],
  b: readonly number[],
  samples = 100,
): CartesianPath {
  const place = (q: readonly number[]) => {
    const out = rows.map((r) => ({ ...r }));
    joints.forEach((j, i) => {
      if (j.joint === 'R') out[j.row]!.theta = q[i]!;
      else out[j.row]!.d = q[i]!;
    });
    return out;
  };
  const from = tipOf(place(a));
  const to = tipOf(place(b));
  const scale = Math.max(1e-9, ...rows.map((r) => Math.abs(r.a) + Math.abs(r.d)));
  const path: number[][] = [[...a]];
  let q = [...a];
  let deviation = 0;
  for (let k = 1; k <= samples; k++) {
    const s = k / samples;
    const target: V3 = [
      from[0] + s * (to[0] - from[0]),
      from[1] + s * (to[1] - from[1]),
      from[2] + s * (to[2] - from[2]),
    ];
    const res = dlsSolve(
      place(q),
      jointTypes,
      joints.map((j, i) => ({ ...j, value: q[i]! })),
      target,
      scale,
    );
    q = res.q;
    deviation = Math.max(deviation, res.error);
    path.push([...q]);
  }
  const endMismatch = Math.max(...q.map((v, i) => Math.abs(v - b[i]!)));
  return { path, from, to, deviation, endMismatch };
}
