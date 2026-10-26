import { useLang, useT } from '../i18n/index.ts';
import { useObjects } from '../state/objects.ts';
import { ObjectRow } from './ObjectRow.tsx';
import { ShareButton } from './ShareButton.tsx';

export function ObjectPanel() {
  const t = useT();
  const lang = useLang((s) => s.lang);
  const setLang = useLang((s) => s.setLang);
  const objects = useObjects((s) => s.objects);
  const add = useObjects((s) => s.add);

  return (
    <aside className="panel">
      <header className="panel-header">
        <h1>{t.appName}</h1>
        <div className="panel-actions">
          <button
            type="button"
            className="add-button lang-button"
            onClick={() => setLang(lang === 'tr' ? 'en' : 'tr')}
            aria-label={t.language.switch}
            title={t.language.switch}
          >
            {t.language.other}
          </button>
          <ShareButton />
          <button
            type="button"
            className="add-button"
            onClick={() => add()}
            aria-label={t.addObject}
            title={t.addObject}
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
      <button type="button" className="list-tail" onClick={() => add()} aria-label={t.addObject} />
    </aside>
  );
}
