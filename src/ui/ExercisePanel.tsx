import { convertLatexToMarkup } from 'mathlive';
import { useState } from 'react';
import type { DhRow } from '../core/dh.ts';
import { formatNumber } from '../core/format.ts';
import { useT } from '../i18n/index.ts';
import type { ObjectsResolution } from '../state/analyze.ts';
import {
  checkTable,
  checkTip,
  evaluateRows,
  removeExercise,
  useExercise,
  type TableVerdict,
} from '../state/exercise.ts';
import { useObjects, type PlotObject } from '../state/objects.ts';
import type { JointView } from '../state/robotJoints.ts';
import { NumberField } from './NumberField.tsx';

const CELLS = ['theta', 'd', 'a', 'alpha'] as const;

/**
 * "Tahmin et, sonra göster": önce öğrenci yanıtlar, denetim sayısal yapılır; cevap ancak
 * istenince açılır. Tablo bulmada ölçüt T₀ₙ'dir (çerçeveler farklı seçilebilir).
 */
export function ExercisePanel({
  obj,
  joints,
  resolution,
}: {
  obj: PlotObject;
  joints: readonly JointView[];
  resolution: ObjectsResolution;
}) {
  const t = useT();
  const s = t.exercise;
  const update = useObjects((st) => st.update);
  const revealed = useExercise((st) => Boolean(st.revealed[obj.id]));
  const setRevealed = useExercise((st) => st.setRevealed);
  const guess = useExercise((st) => st.guess[obj.id]);
  const setGuess = useExercise((st) => st.setGuess);
  const [draft, setDraft] = useState<[number, number, number]>([0, 0, 0]);
  const [verdict, setVerdict] = useState<TableVerdict | null>(null);
  const exercise = obj.dh.exercise;
  if (!exercise) return null;
  const { values } = resolution;
  const rows = evaluateRows(exercise.answer, values);
  const tip = guess && rows ? checkTip(guess, rows) : null;

  const newQuestion = () => {
    for (const j of joints) {
      if (!j.paramId || !j.nameLatex || !j.limits) continue;
      const v = j.limits[0] + Math.random() * (j.limits[1] - j.limits[0]);
      update(j.paramId, { latex: `${j.nameLatex}=${formatNumber(v, 2)}` });
    }
    setGuess(obj.id, null);
    setRevealed(obj.id, false);
  };

  return (
    <div className="exercise-panel">
      <strong>{exercise.kind === 'table' ? s.tableTitle : s.tipTitle}</strong>
      <p className="geodesic-readout">{exercise.kind === 'table' ? s.tableIntro : s.tipIntro}</p>
      {exercise.kind === 'table' ? (
        <>
          <div className="dh-actions">
            <button
              type="button"
              className="text-button"
              onClick={() => setVerdict(checkTable(obj.dh.rows, exercise.answer, values))}
            >
              {s.check}
            </button>
            <button
              type="button"
              className="text-button"
              aria-pressed={revealed}
              onClick={() => setRevealed(obj.id, !revealed)}
            >
              {revealed ? s.hideAnswer : s.showAnswer}
            </button>
          </div>
          {verdict && <Verdict verdict={verdict} />}
          {revealed && <AnswerTable rows={exercise.answer} />}
        </>
      ) : (
        <>
          <div className="rotation-fields">
            {(['x', 'y', 'z'] as const).map((axis, i) => (
              <NumberField
                key={axis}
                label={`${s.guess} ${axis}`}
                value={draft[i]!}
                onCommit={(v) => setDraft(draft.map((c, k) => (k === i ? v : c)) as typeof draft)}
              />
            ))}
            <button type="button" className="text-button" onClick={() => setGuess(obj.id, draft)}>
              {s.check}
            </button>
            <button
              type="button"
              className="text-button"
              aria-pressed={revealed}
              onClick={() => setRevealed(obj.id, !revealed)}
            >
              {revealed ? s.hide : s.reveal}
            </button>
            <button type="button" className="text-button" onClick={newQuestion}>
              {s.newQuestion}
            </button>
          </div>
          {tip && (
            <p className={`geodesic-readout${tip.ok ? '' : ' frame-warn'}`} role="status">
              {tip.ok ? '✓' : '✗'}{' '}
              {tip.ok
                ? s.tipOk(formatNumber(tip.error, 3))
                : s.tipMiss(formatNumber(tip.error, 3), formatNumber(tip.tolerance, 3))}
            </p>
          )}
          {revealed && rows && tip && (
            <p className="geodesic-readout">
              {s.tipAnswer(tip.tip.map((c) => formatNumber(c, 3)).join(', '))}
            </p>
          )}
        </>
      )}
      <button
        type="button"
        className="text-button advanced-more"
        title={s.removeHint}
        onClick={() => update(obj.id, { dh: removeExercise(obj.dh) })}
      >
        {s.remove}
      </button>
    </div>
  );
}

function Verdict({ verdict }: { verdict: TableVerdict }) {
  const s = useT().exercise;
  const text =
    verdict.status === 'match'
      ? `✓ ${s.match}`
      : verdict.status === 'position'
        ? `✗ ${s.position}`
        : verdict.status === 'wrong'
          ? `✗ ${s.wrong(formatNumber(verdict.diff, 3))}`
          : `✗ ${s.invalid}`;
  return (
    <p
      className={`geodesic-readout${verdict.status === 'match' ? '' : ' frame-warn'}`}
      role="status"
    >
      {text}
    </p>
  );
}

function AnswerTable({ rows }: { rows: readonly DhRow[] }) {
  const s = useT().exercise;
  return (
    <table className="frame-matrix exercise-answer" aria-label={s.answer}>
      <thead>
        <tr>
          <th scope="col">θ</th>
          <th scope="col">d</th>
          <th scope="col">a</th>
          <th scope="col">α</th>
          <th scope="col" />
        </tr>
      </thead>
      <tbody>
        {rows.map((r, i) => (
          <tr key={i}>
            {CELLS.map((c) => (
              <td key={c} dangerouslySetInnerHTML={{ __html: convertLatexToMarkup(r[c]) }} />
            ))}
            <td>{r.convention === 'mdh' ? 'MDH' : 'DH'}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
