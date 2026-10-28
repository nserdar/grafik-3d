import { frameCheck, rotationAngle, type Mat4 } from '../core/frames.ts';
import { formatNumber } from '../core/format.ts';
import { useT } from '../i18n/index.ts';

/** Katı dönüşüm sayılma eşiği (RᵀR = I, det R = 1, alt satır 0 0 0 1). */
const RIGID_TOLERANCE = 1e-6;

const cell = (v: number) => formatNumber(Math.abs(v) < 5e-4 ? 0 : v, 3);

/**
 * Çerçeve satırının 4 × 4 matrisi ve katılık denetimi. R dik değilse (ör. matris elemanları
 * doğrusal karıştırıldığında) sapma ve det R gösterilir: eksenler kısalır, çerçeve bozulur.
 */
export function FramePanel({ m, label }: { m: Mat4; label?: string }) {
  const t = useT();
  const { orthoError, det, rowError } = frameCheck(m);
  const rigid =
    orthoError < RIGID_TOLERANCE &&
    Math.abs(det - 1) < RIGID_TOLERANCE &&
    rowError < RIGID_TOLERANCE;
  const angle = (rotationAngle(m) * 180) / Math.PI;
  return (
    <div className="integral-panel frame-panel">
      {label && <div className="integral-note">{label}</div>}
      <table className="frame-matrix" aria-label={t.frame.matrix}>
        <tbody>
          {[0, 1, 2, 3].map((i) => (
            <tr key={i}>
              {[0, 1, 2, 3].map((j) => (
                <td
                  key={j}
                  className={
                    j === 3 && i < 3 ? 'frame-p' : i < 3 && j < 3 ? `frame-r${j}` : undefined
                  }
                >
                  {cell(m[4 * i + j]!)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      <div className={rigid ? 'integral-row' : 'integral-row frame-warn'} title={t.frame.checkHint}>
        {rigid
          ? t.frame.rigid(formatNumber(angle, 1))
          : t.frame.notRigid(orthoError.toExponential(1), formatNumber(det, 3))}
      </div>
    </div>
  );
}
