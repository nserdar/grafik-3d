/**
 * PoE → DH: uzay vida eksenleri S₁…Sₙ (ev duruşunda) ve ev çerçevesi M verilince eşdeğer
 * standart DH tablosu. Her satır bir çerçeveden, z ekseni bir sonraki eklem ekseni olan çerçeveye
 * gider: x yeni ortak dikme, θ x'ten x'e açı, d z boyunca dikmenin ayağı, a dikme uzunluğu,
 * α z'den yeni eksene açı. Eklem 1 ekseni taban z'si değilse başa sabit satır, sonda uç z'si M'nin
 * z eksenine getirilir ve tek sabit satır (Rz θ, Tz d) x'i ve orijini M'ye oturtur.
 * Prizmatik eklemin doğrusu yalnızca yön taşır; mevcut çerçeve orijininden geçen doğru seçilir.
 * Ev duruşu q = 0: döner satırda θ = qᵢ + θ₀, prizmatikte d = qᵢ + d₀.
 * Hatve ≠ 0 (helisel) vida desteklenmez.
 */
import { linkTransform, type DhRow } from './dh.ts';
import { multiply, type Mat4 } from './frames.ts';
import type { Twist } from './screw.ts';

type V3 = [number, number, number];

export interface PoeRow {
  theta: number;
  d: number;
  a: number;
  alpha: number;
  joint: 'R' | 'P' | 'F';
}

export type PoeError = 'pitch' | 'zero' | 'notRigid';

const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: V3, b: V3): V3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const scale = (a: V3, s: number): V3 => [a[0] * s, a[1] * s, a[2] * s];
const norm = (a: V3) => Math.hypot(...a);
const EPS = 1e-9;
/** M'nin katılık toleransı (elle/yuvarlanmış girişe izin verir). */
const RIGID = 1e-4;

const col = (T: Mat4, j: number): V3 => [T[j]!, T[4 + j]!, T[8 + j]!];

/** T çerçevesinden z ekseni (p, u) doğrusu olan çerçeveye tek standart DH satırı. */
function rowToLine(T: Mat4, p: V3, u: V3): Omit<PoeRow, 'joint'> {
  const o = col(T, 3);
  const x = col(T, 0);
  const z = col(T, 2);
  const n = cross(z, u);
  let xn: V3;
  let d = 0;
  let a: number;
  if (norm(n) < EPS) {
    // Paralel: dikme z'ye dik bileşen (çakışıksa x korunur), d = 0
    const r = sub(p, o);
    const perp = sub(r, scale(z, dot(r, z)));
    const l = norm(perp);
    xn = l < EPS ? x : scale(perp, 1 / l);
    a = l < EPS ? 0 : l;
  } else {
    const w0 = sub(o, p);
    const b = dot(z, u);
    const dz = dot(z, w0);
    const e = dot(u, w0);
    const den = 1 - b * b;
    const t = (b * e - dz) / den;
    const s = (e - b * dz) / den;
    const fa: V3 = [o[0] + t * z[0], o[1] + t * z[1], o[2] + t * z[2]];
    const fb: V3 = [p[0] + s * u[0], p[1] + s * u[1], p[2] + s * u[2]];
    xn = scale(n, 1 / norm(n));
    a = dot(sub(fb, fa), xn);
    if (a < 0) {
      xn = scale(xn, -1);
      a = -a;
    }
    d = t;
  }
  const theta = Math.atan2(dot(cross(x, xn), z), dot(x, xn));
  const alpha = Math.atan2(dot(cross(z, u), xn), dot(z, u));
  return { theta, d, a, alpha };
}

const advance = (T: Mat4, r: Omit<PoeRow, 'joint'>) =>
  multiply(T, linkTransform({ ...r, convention: 'std' }));

export function poeToDh(
  screws: readonly Twist[],
  M: Mat4,
): { rows: PoeRow[] } | { error: PoeError; joint?: number } {
  const lines: { p: V3; u: V3; joint: 'R' | 'P' }[] = [];
  for (const [i, S] of screws.entries()) {
    const w: V3 = [S[0], S[1], S[2]];
    const v: V3 = [S[3], S[4], S[5]];
    const nw = norm(w);
    if (nw > EPS) {
      const u = scale(w, 1 / nw);
      const vv = scale(v, 1 / nw);
      if (Math.abs(dot(u, vv)) > 1e-6) return { error: 'pitch', joint: i };
      lines.push({ p: cross(u, vv), u, joint: 'R' });
    } else {
      const nv = norm(v);
      if (nv < EPS) return { error: 'zero', joint: i };
      lines.push({ p: [NaN, NaN, NaN], u: scale(v, 1 / nv), joint: 'P' });
    }
  }
  // M katı mı?
  const R = [0, 1, 2].map((j) => col(M, j));
  if (
    R.some((c) => Math.abs(norm(c) - 1) > RIGID) ||
    Math.abs(dot(R[0]!, R[1]!)) > RIGID ||
    Math.abs(dot(cross(R[0]!, R[1]!), R[2]!) - 1) > RIGID
  )
    return { error: 'notRigid' };

  const rows: PoeRow[] = [];
  let T: Mat4 = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
  const target = (k: number): { p: V3; u: V3 } => {
    if (k === lines.length) return { p: col(M, 3), u: col(M, 2) };
    const l = lines[k]!;
    return { p: l.joint === 'P' ? col(T, 3) : l.p, u: l.u };
  };
  // Taban: z eklem 1 ekseni değilse sabit satır
  const first = target(0);
  const o0 = col(T, 3);
  const onLine =
    norm(cross(first.u, [0, 0, 1])) < EPS &&
    dot(first.u, [0, 0, 1]) > 0 &&
    norm(cross(sub(o0, first.p), first.u)) < EPS;
  if (!onLine) {
    const r = rowToLine(T, first.p, first.u);
    rows.push({ ...r, joint: 'F' });
    T = advance(T, r);
  }
  for (let k = 0; k < lines.length; k++) {
    const next = target(k + 1);
    const r = rowToLine(T, next.p, next.u);
    rows.push({ ...r, joint: lines[k]!.joint });
    T = advance(T, r);
  }
  // Uç: x ve orijini M'ye oturt (z zaten M'nin z'si)
  const x = col(T, 0);
  const z = col(T, 2);
  const mx = col(M, 0);
  const tool = {
    theta: Math.atan2(dot(cross(x, mx), z), dot(x, mx)),
    d: dot(sub(col(M, 3), col(T, 3)), z),
    a: 0,
    alpha: 0,
  };
  if (Math.abs(tool.theta) > EPS || Math.abs(tool.d) > EPS) rows.push({ ...tool, joint: 'F' });
  return { rows };
}

const cell = (v: number) => {
  const r = Math.round(v * 1e6) / 1e6;
  return String(Object.is(r, -0) ? 0 : r);
};

/**
 * DH tablosu satırları: eklem hücreleri yalın q_i (eklem araçları tek ad ister). PoE'nin ev
 * duruşu (θ = 0) DH'de q_i = ofset_i'dir: `home` kaydırıcıların başlangıç değeri.
 */
export function poeRowsToDh(rows: readonly PoeRow[]): { rows: DhRow[]; home: number[] } {
  let i = 0;
  const home: number[] = [];
  const out = rows.map((r): DhRow => {
    const variable = (base: number) => {
      home.push(Number(cell(base)));
      return `q_${++i}`;
    };
    return {
      theta: r.joint === 'R' ? variable(r.theta) : cell(r.theta),
      d: r.joint === 'P' ? variable(r.d) : cell(r.d),
      a: cell(r.a),
      alpha: cell(r.alpha),
      joint: r.joint,
      convention: 'std',
    };
  });
  return { rows: out, home };
}
