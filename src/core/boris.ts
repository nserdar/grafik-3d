import type { FieldEval } from './flux.ts';

/**
 * Yüklü parçacık: Lorentz kuvveti altında hareket, m dv/dt = q (E + v × B).
 * Boris itici: E yarım adım, B dönmesi (tam hız büyüklüğünü korur), E yarım adım.
 * Yalnızca manyetik alanda kinetik enerji makine duyarlığında korunur; sapma, genel
 * yöntemlerden (RK4) farklı olarak zamanla birikmez.
 *
 * Birimler: k = q/m; kinetik enerji m = 1 için ½|v|².
 */
export interface Trajectory {
  /** 3 × (n+1) konum */
  points: Float64Array;
  /** Her adımda hız büyüklüğü (n+1) */
  speeds: Float64Array;
  /** Başlangıç ve son kinetik enerji (½|v|², m = 1) */
  ke0: number;
  ke1: number;
  /** Elektrik alanın yaptığı iş: ∫ k E·v dt (m = 1) */
  work: number;
  /**
   * Enerji dengesi hatası: |K₁ − K₀ − W| / K_maks (yol boyunca en büyük kinetik enerji).
   * Saf manyetik alanda ≈ 10⁻¹⁵; elektrik alanda adım boyuyla orantılı küçülür.
   */
  drift: number;
  /** Tanımsız değere varılırsa duran adım sayısı */
  steps: number;
}

export function boris(
  E: FieldEval | null,
  B: FieldEval | null,
  x0: readonly [number, number, number],
  v0: readonly [number, number, number],
  k: number,
  T: number,
  steps: number,
): Trajectory {
  const dt = T / steps;
  const h = (k * dt) / 2;
  const points = new Float64Array(3 * (steps + 1));
  const speeds = new Float64Array(steps + 1);
  const e = new Float64Array(3);
  const b = new Float64Array(3);
  let [x, y, z] = x0;
  // Boris'te hız yarım adımlardadır: v₀'ı t = −dt/2'deki hız sayarız.
  let [vx, vy, vz] = v0;
  points.set([x, y, z], 0);
  speeds[0] = Math.hypot(vx, vy, vz);
  // Enerji dengesi tam adım anlarında, bağımsız (yamuk) iş tahminiyle:
  //   vₙ = (vₙ₋½ + vₙ₊½)/2, Pₙ = k E(xₙ)·vₙ, W = Σ (Pₙ + Pₙ₊₁)/2 · dt,
  //   Kₙ = ½ |vₙ₋½| |vₙ₊½|
  // Fark |Kₙ − K₀ − W| ayrıklaştırma hatasını gösterir (adımın karesiyle küçülür).
  let k0 = NaN;
  let kn = 0;
  let work = 0;
  let prevPower = NaN;
  let peak = 0.5 * speeds[0]! ** 2;
  let n = 0;
  for (; n < steps; n++) {
    e.fill(0);
    b.fill(0);
    if (E) E(x, y, z, e);
    if (B) B(x, y, z, b);
    if (![e[0], e[1], e[2], b[0], b[1], b[2]].every(Number.isFinite)) break;
    const mx = vx + h * e[0]!;
    const my = vy + h * e[1]!;
    const mz = vz + h * e[2]!;
    const tx = h * b[0]!;
    const ty = h * b[1]!;
    const tz = h * b[2]!;
    const t2 = tx * tx + ty * ty + tz * tz;
    const px = mx + (my * tz - mz * ty);
    const py = my + (mz * tx - mx * tz);
    const pz = mz + (mx * ty - my * tx);
    const s = 2 / (1 + t2);
    const qx = mx + s * (py * tz - pz * ty);
    const qy = my + s * (pz * tx - px * tz);
    const qz = mz + s * (px * ty - py * tx);
    const nvx = qx + h * e[0]!;
    const nvy = qy + h * e[1]!;
    const nvz = qz + h * e[2]!;
    // xₙ anındaki hız ve güç
    const cx = (vx + nvx) / 2;
    const cy = (vy + nvy) / 2;
    const cz = (vz + nvz) / 2;
    const power = k * (e[0]! * cx + e[1]! * cy + e[2]! * cz);
    // Kₙ: yarım adım hız büyüklüklerinin geometrik ortalaması — Boris dönmesi büyüklüğü tam
    // koruduğundan saf manyetik alanda tam sabit; elektrik alanda ikinci mertebeden doğru.
    kn = 0.5 * Math.hypot(vx, vy, vz) * Math.hypot(nvx, nvy, nvz);
    if (n === 0) k0 = kn;
    else work += ((prevPower + power) / 2) * dt;
    prevPower = power;
    vx = nvx;
    vy = nvy;
    vz = nvz;
    x += vx * dt;
    y += vy * dt;
    z += vz * dt;
    points.set([x, y, z], 3 * (n + 1));
    speeds[n + 1] = Math.hypot(vx, vy, vz);
    peak = Math.max(peak, kn);
  }
  const ke0 = Number.isNaN(k0) ? 0.5 * speeds[0]! ** 2 : k0;
  return {
    points: points.slice(0, 3 * (n + 1)),
    speeds: speeds.slice(0, n + 1),
    ke0,
    ke1: kn || ke0,
    work,
    drift: Math.abs(kn - ke0 - work) / Math.max(peak, 1e-300),
    steps: n,
  };
}

/**
 * Otonom sistemin yörüngesi: x′ = F(x), RK4 sabit adım (faz uzayı: Lorenz, Van der Pol).
 * Tanımsız değere varınca durur.
 */
export function flowPath(
  F: FieldEval,
  x0: readonly [number, number, number],
  T: number,
  steps: number,
): Float64Array {
  const dt = T / steps;
  const out = new Float64Array(3 * (steps + 1));
  const d = new Float64Array(3);
  const f = (p: number[]) => {
    d.fill(NaN);
    F(p[0]!, p[1]!, p[2]!, d);
    return [d[0]!, d[1]!, d[2]!];
  };
  let p = [...x0];
  out.set(p, 0);
  let n = 0;
  for (; n < steps; n++) {
    const a = f(p);
    const b = f(p.map((v, i) => v + (dt / 2) * a[i]!));
    const c = f(p.map((v, i) => v + (dt / 2) * b[i]!));
    const e = f(p.map((v, i) => v + dt * c[i]!));
    const q = p.map((v, i) => v + (dt / 6) * (a[i]! + 2 * b[i]! + 2 * c[i]! + e[i]!));
    if (!q.every(Number.isFinite)) break;
    p = q;
    out.set(p, 3 * (n + 1));
  }
  return out.slice(0, 3 * (n + 1));
}

/**
 * Karşılaştırma: aynı adımla klasik RK4. Saf manyetik alanda bile kinetik enerji zamanla
 * kayar; Boris'te kaymaz. Dönen değer Boris'teki ile aynı tanımlı enerji dengesi hatası.
 */
export function rk4Drift(
  E: FieldEval | null,
  B: FieldEval | null,
  x0: readonly [number, number, number],
  v0: readonly [number, number, number],
  k: number,
  T: number,
  steps: number,
): number {
  const dt = T / steps;
  const e = new Float64Array(3);
  const b = new Float64Array(3);
  // Durum: [x, y, z, vx, vy, vz]
  const deriv = (st: number[]) => {
    e.fill(0);
    b.fill(0);
    if (E) E(st[0]!, st[1]!, st[2]!, e);
    if (B) B(st[0]!, st[1]!, st[2]!, b);
    const [vx, vy, vz] = [st[3]!, st[4]!, st[5]!];
    return [
      vx,
      vy,
      vz,
      k * (e[0]! + vy * b[2]! - vz * b[1]!),
      k * (e[1]! + vz * b[0]! - vx * b[2]!),
      k * (e[2]! + vx * b[1]! - vy * b[0]!),
    ];
  };
  let st = [...x0, ...v0];
  const power = (s: number[]) => {
    deriv(s);
    return k * (e[0]! * s[3]! + e[1]! * s[4]! + e[2]! * s[5]!);
  };
  const ke = (s: number[]) => 0.5 * (s[3]! ** 2 + s[4]! ** 2 + s[5]! ** 2);
  const k0 = ke(st);
  let peak = k0;
  let work = 0;
  let p0 = power(st);
  for (let n = 0; n < steps; n++) {
    const a = deriv(st);
    const b2 = deriv(st.map((v, i) => v + (dt / 2) * a[i]!));
    const c = deriv(st.map((v, i) => v + (dt / 2) * b2[i]!));
    const d = deriv(st.map((v, i) => v + dt * c[i]!));
    st = st.map((v, i) => v + (dt / 6) * (a[i]! + 2 * b2[i]! + 2 * c[i]! + d[i]!));
    if (!st.every(Number.isFinite)) return NaN;
    const p1 = power(st);
    work += ((p0 + p1) / 2) * dt;
    p0 = p1;
    peak = Math.max(peak, ke(st));
  }
  return Math.abs(ke(st) - k0 - work) / Math.max(peak, 1e-300);
}
