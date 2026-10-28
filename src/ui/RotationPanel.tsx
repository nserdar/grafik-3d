import { formatNumber } from '../core/format.ts';
import { formLatex, type FrameForm } from '../core/frameLatex.ts';
import type { Mat4 } from '../core/frames.ts';
import { axisAngle, eulerZYX, eulerZYZ, quaternion } from '../core/rotations.ts';
import { useT } from '../i18n/index.ts';
import { NumberField } from './NumberField.tsx';

const DEG = 180 / Math.PI;

/**
 * Dönme gösterimleri: ZYX ve ZYZ Euler (derece), eksen-açı ve kuaterniyon. `onWrite` varsa iki
 * yönlü: bir alan değişince satır o gösterimin kanonik biçimiyle yeniden yazılır (konum korunur).
 * Gimbal kilidinde uyarı: iki dış açı aynı eksene düşmüş, yalnızca toplamı/farkı belirli.
 */
export function RotationPanel({ m, onWrite }: { m: Mat4; onWrite?: (latex: string) => void }) {
  const t = useT();
  const s = t.rotation;
  const p: [number, number, number] = [m[3]!, m[7]!, m[11]!];
  const zyx = eulerZYX(m);
  const zyz = eulerZYZ(m);
  const aa = axisAngle(m);
  const q = quaternion(m);
  const write = (form: FrameForm, values: number[]) => onWrite?.(formLatex(form, values, p));
  const field = (form: FrameForm, values: number[], i: number, label: string, degrees: boolean) => (
    <NumberField
      key={label}
      label={label}
      value={degrees ? values[i]! * DEG : values[i]!}
      decimals={degrees ? 2 : 4}
      onCommit={
        onWrite &&
        ((v) =>
          write(
            form,
            values.map((x, k) => (k === i ? (degrees ? v / DEG : v) : x)),
          ))
      }
    />
  );
  const lock = (e: { locked: boolean; near: boolean }, text: string) =>
    e.near && (
      <span className="rotation-lock" role="status" title={s.lockHint}>
        ⚠ {e.locked ? text : s.nearLock}
      </span>
    );

  return (
    <details className="rotation-panel">
      <summary>{s.title}</summary>
      <div className="rotation-grid">
        <span className="rotation-label" title={s.zyxHint}>
          ZYX (ψ, θ, φ)°
        </span>
        <div className="rotation-fields">
          {['ψ', 'θ', 'φ'].map((name, i) => field('zyx', zyx.angles, i, `ZYX ${name}`, true))}
          {lock(zyx, s.lockZYX)}
        </div>
        <span className="rotation-label" title={s.zyzHint}>
          ZYZ (φ, θ, ψ)°
        </span>
        <div className="rotation-fields">
          {['φ', 'θ', 'ψ'].map((name, i) => field('zyz', zyz.angles, i, `ZYZ ${name}`, true))}
          {lock(zyz, s.lockZYZ)}
        </div>
        <span className="rotation-label" title={s.axisHint}>
          {s.axis}
        </span>
        <div className="rotation-fields">
          {['kx', 'ky', 'kz'].map((name, i) =>
            field('axis', [...aa.axis, aa.angle], i, `${s.axis} ${name}`, false),
          )}
          {field('axis', [...aa.axis, aa.angle], 3, `${s.axis} θ`, true)}
          <span className="rotation-unit">θ°</span>
        </div>
        <span className="rotation-label" title={s.quatHint}>
          {s.quat}
        </span>
        <div className="rotation-fields">
          {['w', 'x', 'y', 'z'].map((name, i) =>
            field('quat', [...q], i, `${s.quat} ${name}`, false),
          )}
          <span className="rotation-unit">|q| = {formatNumber(Math.hypot(...q), 3)}</span>
        </div>
      </div>
    </details>
  );
}
