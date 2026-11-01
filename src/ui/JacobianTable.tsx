import type { DhValues, JointType } from '../core/dh.ts';
import { formatNumber } from '../core/format.ts';
import { jacobian } from '../core/jacobian.ts';
import { useT } from '../i18n/index.ts';
import { JOINT_COLORS } from '../state/RobotJacobianSync.ts';

const ROWS = ['vx', 'vy', 'vz', 'ωx', 'ωy', 'ωz'];

const cell = (v: number) => formatNumber(Math.abs(v) < 5e-4 ? 0 : v, 3);

/** 6 × n geometrik Jacobian; sütun başlıkları sahnedeki okların rengiyle. */
export function JacobianTable({
  rows,
  joints,
}: {
  rows: readonly DhValues[];
  joints: readonly JointType[];
}) {
  const t = useT();
  const { columns } = jacobian(rows, joints);
  return (
    <table className="frame-matrix jacobian-matrix" aria-label={t.robot.jacobianMatrix}>
      <thead>
        <tr>
          <td />
          {columns.map((c, i) => (
            <th
              key={c.row}
              scope="col"
              style={{ color: JOINT_COLORS[i % JOINT_COLORS.length] }}
              title={t.robot.jointColumn(c.row + 1)}
            >
              q{c.row + 1}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {ROWS.map((name, r) => (
          <tr key={name}>
            <th scope="row">{name}</th>
            {columns.map((c) => (
              <td key={c.row}>{cell(r < 3 ? c.v[r]! : c.w[r - 3]!)}</td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
