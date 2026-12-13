import { useState } from 'react';
import { chain, maxDifference, type DhValues, type JointType } from '../core/dh.ts';
import { formatNumber } from '../core/format.ts';
import { jacobian } from '../core/jacobian.ts';
import {
  bodyScrews,
  homeRows,
  productOfExponentials,
  spaceScrews,
  screwParameters,
} from '../core/screw.ts';
import { useT } from '../i18n/index.ts';
import { jointColor } from './jointColors.ts';

const GEO_ROWS = ['vx', 'vy', 'vz', 'ωx', 'ωy', 'ωz'];
const TWIST_ROWS = ['ωx', 'ωy', 'ωz', 'vx', 'vy', 'vz'];

const cell = (v: number) => formatNumber(Math.abs(v) < 5e-4 ? 0 : v, 3);

type Kind = 'geometric' | 'space' | 'body';

/**
 * 6 × n Jacobian; sütun başlıkları sahnedeki okların rengiyle. Üç biçim: geometrik (uç noktanın
 * hızı, ω altta), uzay J_s ve gövde J_b (vida eksenleri, ω üstte, Modern Robotics düzeni).
 * Altta PoE: ev konumundaki vida eksenleri ve T = e^{[S₁]q₁}⋯e^{[Sₙ]qₙ} M denetimi.
 */
export function JacobianTable({
  rows,
  joints,
  variables,
}: {
  rows: readonly DhValues[];
  joints: readonly JointType[];
  /** Eklem değişkenlerinin değeri (hücre tek bir ad değilse null): PoE ev konumu için. */
  variables: readonly (number | null)[];
}) {
  const t = useT();
  const s = t.robot.screw;
  const [kind, setKind] = useState<Kind>('geometric');
  const geo = jacobian(rows, joints).columns;
  const columns =
    kind === 'geometric'
      ? geo.map((c) => ({ row: c.row, values: [...c.v, ...c.w] }))
      : (kind === 'space' ? spaceScrews(rows, joints) : bodyScrews(rows, joints)).map((c) => ({
          row: c.row,
          values: c.S as number[],
        }));
  const names = kind === 'geometric' ? GEO_ROWS : TWIST_ROWS;
  return (
    <div className="jacobian-panel">
      <select
        aria-label={s.kind}
        title={s.hint}
        value={kind}
        onChange={(e) => setKind(e.target.value as Kind)}
      >
        <option value="geometric">{s.geometric}</option>
        <option value="space">{s.space}</option>
        <option value="body">{s.body}</option>
      </select>
      <table className="frame-matrix jacobian-matrix" aria-label={t.robot.jacobianMatrix}>
        <thead>
          <tr>
            <td />
            {columns.map((c, i) => (
              <th
                key={c.row}
                scope="col"
                style={{ color: jointColor(i) }}
                title={t.robot.jointColumn(c.row + 1)}
              >
                q{c.row + 1}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {names.map((name, r) => (
            <tr key={name}>
              <th scope="row">{name}</th>
              {columns.map((c) => (
                <td key={c.row}>{cell(c.values[r]!)}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      {kind !== 'geometric' && <PoeSummary rows={rows} joints={joints} variables={variables} />}
    </div>
  );
}

/** Ev konumundaki vida eksenleri (hatve, eksen noktası) ve PoE'nin DH ile uyumu. */
function PoeSummary({
  rows,
  joints,
  variables,
}: {
  rows: readonly DhValues[];
  joints: readonly JointType[];
  variables: readonly (number | null)[];
}) {
  const t = useT();
  const s = t.robot.screw;
  const home = homeRows(rows, joints, variables);
  if (!home) return <p className="integral-note">{s.noHome}</p>;
  const screws = spaceScrews(home, joints);
  const M = chain(home).at(-1)!;
  const q = variables.filter((v): v is number => v !== null);
  const error = maxDifference(
    productOfExponentials(
      screws.map((c) => c.S),
      q,
      M,
    ),
    chain(rows).at(-1)!,
  );
  const v3 = (v: readonly number[]) => `(${v.map(cell).join(', ')})`;
  return (
    <div className="integral-panel" title={s.poeHint}>
      <div className="integral-row">{s.poeTitle}</div>
      {screws.map((c, i) => {
        const p = screwParameters(c.S);
        return (
          <div key={c.row} className="screw-row">
            <span className="screw-name" style={{ color: jointColor(i) }}>
              S{c.row + 1}
            </span>{' '}
            = {v3(c.S)} ·{' '}
            {p.point ? s.revolute(v3(p.axis), v3(p.point), cell(p.pitch)) : s.prismatic(v3(p.axis))}
          </div>
        );
      })}
      <div className="screw-row">
        M = {s.homeTip(v3([M[3]!, M[7]!, M[11]!]))} ·{' '}
        {error < 1e-9 ? s.matches(error.toExponential(0)) : s.mismatch(error.toExponential(1))}
      </div>
    </div>
  );
}
