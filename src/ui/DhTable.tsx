import { compile, type Params } from '../core/compile.ts';
import {
  chain,
  convertTable,
  DH_LIMIT,
  dhSteps,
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
import { useDhStep } from '../state/dhStep.ts';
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
  id,
  value,
  values,
  onChange,
}: {
  id: string;
  value: DhSettings;
  values: Params;
  onChange: (dh: DhSettings) => void;
}) {
  const t = useT();
  const s = t.dh;
  const { rows } = value;
  const step = useDhStep();
  const stepping = step.id === id;
  const steps = dhSteps(rows.map((r) => r.convention));
  const current = stepping ? steps[Math.min(Math.floor(step.t), steps.length - 1)] : undefined;
  const sceneRow = stepping && step.sceneFrame !== null ? step.sceneFrame - 1 : null;
  const setRow = (i: number, patch: Partial<DhRow>) =>
    onChange({ ...value, rows: rows.map((r, k) => (k === i ? { ...r, ...patch } : r)) });
  const convention = tableConvention(rows);
  // Denetim: diğer konvansiyondaki (karışıksa standart) eşdeğer tablo aynı T₀ₙ'i vermeli
  const other: DhConvention = convention === 'std' ? 'mdh' : 'std';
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
              <tr
                key={i}
                className={sceneRow === i ? 'dh-hover' : undefined}
                onPointerEnter={() => stepping && step.setTableRow(i)}
                onPointerLeave={() => stepping && step.setTableRow(null)}
              >
                <th scope="row">{i + 1}</th>
                {CELLS.map((c) => (
                  <td key={c}>
                    <MathField
                      className={`range-field dh-cell${variable === c ? ' dh-var' : ''}${
                        current?.row === i && current.cell === c ? ' dh-active' : ''
                      }`}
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
                    onClick={() => onChange({ ...value, rows: rows.filter((_, k) => k !== i) })}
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
              ...value,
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
        <button
          type="button"
          className="text-button"
          aria-pressed={stepping}
          title={s.stepHint}
          onClick={() => (stepping ? step.stop() : step.start(id))}
        >
          {stepping ? s.stepStop : s.stepStart}
        </button>
        {(['std', 'mdh'] as const)
          .filter((c) => c !== convention)
          .map((c) => (
            <button
              key={c}
              type="button"
              className="text-button"
              title={s.convertHint}
              onClick={() => onChange({ ...value, rows: convertTable(rows, c, isZero) })}
            >
              {c === 'std' ? s.toStd : s.toMdh}
            </button>
          ))}
      </div>
      {stepping && (
        <StepControls
          total={steps.length}
          label={
            current
              ? s.stepLabel(
                  Math.min(Math.floor(step.t), steps.length - 1) + 1,
                  steps.length,
                  current.row + 1,
                  PRIMITIVE_LABEL[current.kind],
                  `${CELL_SYMBOL[current.cell]}${current.row + 1}`,
                  rows[current.row]![current.cell],
                )
              : ''
          }
        />
      )}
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

const CELL_SYMBOL = { theta: 'θ', d: 'd', a: 'a', alpha: 'α' } as const;
const PRIMITIVE_LABEL = { Rz: 'Rz', Tz: 'Tz', Tx: 'Tx', Rx: 'Rx' } as const;

/** Adım adım oynatıcı: başa, önceki adım, oynat/duraklat, sonraki adım, sona ve sürgü. */
function StepControls({ total, label }: { total: number; label: string }) {
  const t = useT();
  const s = t.dh;
  const step = useDhStep();
  const go = (v: number) => {
    step.setPlaying(false);
    step.setT(Math.min(total, Math.max(0, v)));
  };
  return (
    <div className="dh-step">
      <div className="dh-step-buttons" role="group" aria-label={s.stepGroup}>
        <button
          type="button"
          className="text-button"
          aria-label={s.first}
          title={s.first}
          onClick={() => go(0)}
        >
          ⏮
        </button>
        <button
          type="button"
          className="text-button"
          aria-label={s.prev}
          title={s.prev}
          onClick={() => go(Math.ceil(step.t) - 1)}
        >
          ◀
        </button>
        <button
          type="button"
          className="text-button"
          aria-label={step.playing ? s.pause : s.play}
          title={step.playing ? s.pause : s.play}
          onClick={() => step.setPlaying(!step.playing)}
        >
          {step.playing ? '⏸' : '▶'}
        </button>
        <button
          type="button"
          className="text-button"
          aria-label={s.next}
          title={s.next}
          onClick={() => go(Math.floor(step.t) + 1)}
        >
          ▶|
        </button>
        <button
          type="button"
          className="text-button"
          aria-label={s.last}
          title={s.last}
          onClick={() => go(total)}
        >
          ⏭
        </button>
        <input
          type="range"
          className="dh-step-range"
          min={0}
          max={total}
          step={0.01}
          value={step.t}
          aria-label={s.progress}
          aria-valuetext={label}
          onChange={(e) => go(Number(e.target.value))}
        />
      </div>
      <div className="geodesic-readout" aria-live="polite">
        {label}
      </div>
    </div>
  );
}
