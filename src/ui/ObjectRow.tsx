import { useCallback } from 'react';
import { issueMessage, tr } from '../i18n/tr.ts';
import { analyze, tRangeOf } from '../state/analyze.ts';
import { useObjects, type PlotObject } from '../state/objects.ts';
import { MathField } from './MathField.tsx';

export function ObjectRow({ obj, index }: { obj: PlotObject; index: number }) {
  const update = useObjects((s) => s.update);
  const add = useObjects((s) => s.add);
  const remove = useObjects((s) => s.remove);
  const focused = useObjects((s) => s.focusId === obj.id);
  const failed = useObjects((s) => Boolean(s.failed[obj.id]));
  const setFocus = useObjects((s) => s.setFocus);
  const clearFocus = useCallback(() => setFocus(null), [setFocus]);

  const { entry } = analyze(obj.latex);
  const status = statusOf(obj, entry, failed);

  return (
    <li className={`obj${obj.visible ? '' : ' obj-hidden'}`}>
      <div className="obj-gutter">
        <span className="obj-index">{index + 1}</span>
        <button
          type="button"
          className="swatch"
          style={{ '--swatch': obj.color } as React.CSSProperties}
          aria-pressed={obj.visible}
          aria-label={obj.visible ? tr.hideObject : tr.showObject}
          title={obj.visible ? tr.hideObject : tr.showObject}
          onClick={() => update(obj.id, { visible: !obj.visible })}
        />
        <input
          type="color"
          className="color-input"
          value={obj.color}
          aria-label={tr.changeColor}
          title={tr.changeColor}
          onChange={(e) => update(obj.id, { color: e.target.value })}
        />
      </div>

      <div className="obj-body">
        <MathField
          className="obj-field"
          value={obj.latex}
          label={`${tr.equation} ${index + 1}`}
          onChange={(latex) => update(obj.id, { latex })}
          onEnter={() => add(obj.id)}
          onDeleteEmpty={() => remove(obj.id)}
          focus={focused}
          onFocused={clearFocus}
        />
        {entry.kind === 'curve' && (
          <div className="t-range">
            <MathField
              className="t-field"
              value={obj.tRange[0]}
              label={`${tr.tRange} (min)`}
              onChange={(v) => update(obj.id, { tRange: [v, obj.tRange[1]] })}
            />
            <span className="t-sep">≤ t ≤</span>
            <MathField
              className="t-field"
              value={obj.tRange[1]}
              label={`${tr.tRange} (max)`}
              onChange={(v) => update(obj.id, { tRange: [obj.tRange[0], v] })}
            />
          </div>
        )}
        {status.text && (
          <div className={`obj-status${status.error ? ' obj-error' : ''}`} role="status">
            {status.text}
          </div>
        )}
      </div>

      <button
        type="button"
        className="obj-delete"
        aria-label={tr.deleteObject}
        title={tr.deleteObject}
        onClick={() => remove(obj.id)}
      >
        ×
      </button>
    </li>
  );
}

function statusOf(
  obj: PlotObject,
  entry: ReturnType<typeof analyze>['entry'],
  failed: boolean,
): { text: string; error: boolean } {
  if (entry.kind === 'error') return { text: issueMessage(entry.issue), error: true };
  if (entry.kind === 'empty') return { text: '', error: false };
  if (failed) return { text: tr.computeFailed, error: true };
  if ('deps' in entry && entry.deps.length > 0) {
    return { text: tr.needsParameters(entry.deps), error: true };
  }
  if (entry.kind === 'curve' && !tRangeOf(obj)) return { text: tr.invalidRange, error: true };
  const drawn = ['explicit', 'implicit', 'curve'].includes(entry.kind);
  const label = tr.kinds[entry.kind];
  return { text: drawn ? label : `${label} · ${tr.notDrawnYet}`, error: false };
}
