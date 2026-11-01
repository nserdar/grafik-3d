import type { CSSProperties } from 'react';
import { useLang, useT } from '../i18n/index.ts';
import { useObjects } from '../state/objects.ts';
import { DisplayMenu } from './DisplayMenu.tsx';
import { ExamplesMenu } from './ExamplesMenu.tsx';
import { HistoryButtons } from './HistoryButtons.tsx';
import { ObjectRow } from './ObjectRow.tsx';
import { ShareButton } from './ShareButton.tsx';
import { useMediaQuery } from './useMediaQuery.ts';
import { useSheet } from './useSheet.ts';

/** Kapalı panelde görünen yükseklik: tutamak + başlık. */
const SHEET_PEEK = 72;

/**
 * Nesne listesi. Geniş ekranda solda sabit panel; telefonda alttan açılan, parmakla
 * sürüklenen panel (kapalı / yarı / tam).
 */
export function ObjectPanel({ onInsetChange }: { onInsetChange: (px: number) => void }) {
  const t = useT();
  const lang = useLang((s) => s.lang);
  const setLang = useLang((s) => s.setLang);
  const objects = useObjects((s) => s.objects);
  const add = useObjects((s) => s.add);
  const mobile = useMediaQuery('(max-width: 700px)');
  const sheet = useSheet({ enabled: mobile, peek: SHEET_PEEK, onInsetChange });

  const sheetStyle: CSSProperties | undefined = mobile
    ? {
        height: sheet.height,
        bottom: sheet.keyboard,
        transform: `translateY(${sheet.height - sheet.visible}px)`,
        // Yarı açıkken panelin alt kısmı ekran dışında: liste sonu da kaydırılabilsin
        ['--sheet-hidden' as string]: `${sheet.height - sheet.visible}px`,
      }
    : undefined;

  return (
    <aside
      className={`panel${mobile ? ' sheet' : ''}${sheet.dragging ? ' sheet-dragging' : ''}`}
      style={sheetStyle}
      data-snap={mobile ? sheet.snap : undefined}
      onFocus={mobile ? sheet.onFocusIn : undefined}
    >
      <div className="sheet-grab" {...(mobile ? sheet.handlers : {})}>
        {mobile && (
          <div
            className="sheet-handle"
            role="button"
            tabIndex={0}
            aria-label={t.toggleList}
            aria-expanded={sheet.snap !== 'peek'}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                sheet.toggle();
              }
            }}
          />
        )}
        <header className="panel-header">
          <h1>{t.appName}</h1>
          <div className="panel-actions">
            <HistoryButtons />
            <button
              type="button"
              className="add-button lang-button"
              onClick={() => setLang(lang === 'tr' ? 'en' : 'tr')}
              aria-label={t.language.switch}
              title={t.language.switch}
            >
              {t.language.other}
            </button>
            <DisplayMenu />
            <ExamplesMenu />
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
      </div>
      <div className="panel-scroll">
        <ol className="obj-list">
          {objects.map((obj, i) => (
            <ObjectRow key={obj.id} obj={obj} index={i} />
          ))}
        </ol>
        {/* Listenin altına tıklayınca yeni satır: Desmos'taki gibi. */}
        <button
          type="button"
          className="list-tail"
          onClick={() => add()}
          aria-label={t.addObject}
        />
      </div>
    </aside>
  );
}
