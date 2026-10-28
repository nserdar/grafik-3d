import { compile, type Params } from '../core/compile.ts';
import {
  chain,
  convertTable,
  DH_LIMIT,
  maxDifference,
  tableConvention,
  type DhConvention,
  type DhRow,
  type DhSettings,
  type DhValues,
  type JointType,
} from '../core/dh.ts';
import { useT } from '../i18n/index.ts';
import { evaluateConstant, parseDhCell } from '../state/analyze.ts';
import { MathField } from './MathField.tsx';

const CELLS = ['theta', 'd', 'a', 'alpha'] as const;
/** T₀ₙ eşitlik eşiği (makine duyarlığı birikimi; 6 eklemde ~1e-15). */
const EQUAL_TOLERANCE = 1e-9;

const isZero = (latex: string) => evaluateConstant(latex) === 0;

/** Hücreleri hesaplanmış tablo; bir hücre hesaplanamıyorsa null. */
function numeric(rows: readonly DhRow[], values: Params): DhValues[] | null {
  try {
    const out = rows.map((r) => {
      const [theta, d, a, alpha] = CELLS.map((c) => compile(parseDhCell(r[c]), [])(values));
      return { theta: theta!, d: d!, a: a!, alpha: alpha!, convention: r.convention };
    });
    return out.every((r) => [r.theta, r.d, r.a, r.alpha].every(Number.isFinite)) ? out : null;
  } catch {
    return null;
  }
}

/**
 * DH tablo editörü: satır başına standart/modifiye (Craig) seçimi, eklem türü, satır ekleme/
 * silme, tüm tabloyu bir konvansiyona çeviren dönüştürücü ve eşdeğer tablonun aynı T₀ₙ'i
 * verdiğinin canlı denetimi.
 */
export function DhTable({
  value,
  values,
  onChange,
}: {
  value: DhSettings;
  values: Params;
  onChange: (dh: DhSettings) => void;
}) {
  const t = useT();
  const s = t.dh;
  const { rows } = value;
  const setRow = (i: number, patch: Partial<DhRow>) =>
    onChange({ rows: rows.map((r, k) => (k === i ? { ...r, ...patch } : r)) });
  const current = tableConvention(rows);
  // Denetim: diğer konvansiyondaki (karışıksa standart) eşdeğer tablo aynı T₀ₙ'i vermeli
  const other: DhConvention = current === 'std' ? 'mdh' : 'std';
  const converted = convertTable(rows, other, isZero);
  const a = numeric(rows, values);
  const b = numeric(converted, values);
  const diff = a && b ? maxDifference(chain(a).at(-1)!, chain(b).at(-1)!) : NaN;

  return (
    <div className="dh-editor">
      <table className="dh-table">
        <thead>
          <tr>
            <th scope="col">i</th>
            <th scope="col" title={s.thetaHint}>
              θ
            </th>
            <th scope="col" title={s.dHint}>
              d
            </th>
            <th scope="col" title={s.aHint}>
              a
            </th>
            <th scope="col" title={s.alphaHint}>
              α
            </th>
            <th scope="col">{s.joint}</th>
            <th scope="col" title={s.conventionHint}>
              {s.convention}
            </th>
            <th scope="col">
              <span className="sr-only">{s.remove}</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => {
            const mdh = r.convention === 'mdh';
            // Modifiyede α ve a, Craig'in α_{i−1}, a_{i−1}'i
            const names = {
              theta: `θ${i + 1}`,
              d: `d${i + 1}`,
              a: mdh ? `a${i}` : `a${i + 1}`,
              alpha: mdh ? `α${i}` : `α${i + 1}`,
            };
            const variable = r.joint === 'R' ? 'theta' : r.joint === 'P' ? 'd' : null;
            return (
              <tr key={i}>
                <th scope="row">{i + 1}</th>
                {CELLS.map((c) => (
                  <td key={c}>
                    <MathField
                      className={`range-field dh-cell${variable === c ? ' dh-var' : ''}`}
                      value={r[c]}
                      label={s.cell(names[c], i + 1)}
                      onChange={(v) => setRow(i, { [c]: v })}
                    />
                  </td>
                ))}
                <td>
                  <select
                    aria-label={s.jointOf(i + 1)}
                    value={r.joint}
                    onChange={(e) => setRow(i, { joint: e.target.value as JointType })}
                  >
                    <option value="R">{s.revolute}</option>
                    <option value="P">{s.prismatic}</option>
                    <option value="F">{s.fixed}</option>
                  </select>
                </td>
                <td>
                  <select
                    aria-label={s.conventionOf(i + 1)}
                    value={r.convention}
                    onChange={(e) => setRow(i, { convention: e.target.value as DhConvention })}
                  >
                    <option value="std">DH</option>
                    <option value="mdh">MDH</option>
                  </select>
                </td>
                <td>
                  <button
                    type="button"
                    className="dh-remove"
                    aria-label={s.removeRow(i + 1)}
                    title={s.removeRow(i + 1)}
                    disabled={rows.length <= 1}
                    onClick={() => onChange({ rows: rows.filter((_, k) => k !== i) })}
                  >
                    ×
                  </button>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <div className="dh-actions">
        <button
          type="button"
          className="text-button"
          disabled={rows.length >= DH_LIMIT}
          onClick={() => {
            const last = rows[rows.length - 1];
            onChange({
              rows: [
                ...rows,
                {
                  theta: `q_{${rows.length + 1}}`,
                  d: '0',
                  a: '1',
                  alpha: '0',
                  joint: 'R',
                  convention: last?.convention ?? 'std',
                },
              ],
            });
          }}
        >
          {s.addRow}
        </button>
        {(['std', 'mdh'] as const)
          .filter((c) => c !== current)
          .map((c) => (
            <button
              key={c}
              type="button"
              className="text-button"
              title={s.convertHint}
              onClick={() => onChange({ rows: convertTable(rows, c, isZero) })}
            >
              {c === 'std' ? s.toStd : s.toMdh}
            </button>
          ))}
      </div>
      <p className="geodesic-readout" role="status" title={s.checkHint}>
        {Number.isFinite(diff)
          ? s.check(
              other === 'std' ? 'DH' : 'MDH',
              converted.length,
              diff === 0 ? '0' : diff.toExponential(1),
              diff < EQUAL_TOLERANCE,
            )
          : s.checkUnavailable}
      </p>
    </div>
  );
}
