import { tr } from '../i18n/tr.ts';
import { useObjects } from '../state/objects.ts';
import { ObjectRow } from './ObjectRow.tsx';
import { ShareButton } from './ShareButton.tsx';

export function ObjectPanel() {
  const objects = useObjects((s) => s.objects);
  const add = useObjects((s) => s.add);

  return (
    <aside className="panel">
      <header className="panel-header">
        <h1>{tr.appName}</h1>
        <div className="panel-actions">
          <ShareButton />
          <button
            type="button"
            className="add-button"
            onClick={() => add()}
            aria-label={tr.addObject}
            title={tr.addObject}
          >
            +
          </button>
        </div>
      </header>
      <ol className="obj-list">
        {objects.map((obj, i) => (
          <ObjectRow key={obj.id} obj={obj} index={i} />
        ))}
      </ol>
      {/* Listenin altına tıklayınca yeni satır: Desmos'taki gibi. */}
      <button type="button" className="list-tail" onClick={() => add()} aria-label={tr.addObject} />
    </aside>
  );
}
