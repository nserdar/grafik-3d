import { useEffect } from 'react';
import { useLang, useT } from '../i18n/index.ts';
import { EXAMPLES } from '../state/examples.ts';
import { applySharedScene } from '../state/sceneUrl.ts';
import { useWelcome, WELCOME_EXAMPLES } from '../state/welcome.ts';
import { MOD } from './commands.ts';

/**
 * İlk ziyarette sahnenin sol üstünde: uygulama ne, bir örnekle başla, nasıl dolaşılır,
 * veriler nerede. Kapatınca bir daha açılmaz (komut paletinden yeniden açılabilir).
 */
export function WelcomeCard() {
  const t = useT();
  const lang = useLang((s) => s.lang);
  const { open, dismiss } = useWelcome();

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') dismiss();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, dismiss]);

  if (!open) return null;
  const examples = WELCOME_EXAMPLES.map((id) => EXAMPLES.find((e) => e.id === id)).filter(
    (e) => e !== undefined,
  );

  return (
    <section className="task-card welcome-card" aria-labelledby="welcome-title">
      <h2 id="welcome-title" className="welcome-title">
        {t.welcome.title}
      </h2>
      <p className="welcome-lead">{t.welcome.lead}</p>
      <p className="task-hint">{t.welcome.tryLabel}</p>
      <div className="welcome-examples">
        {examples.map((ex) => (
          <button
            key={ex.id}
            type="button"
            className="text-button"
            onClick={() => {
              applySharedScene(ex.scene);
              dismiss();
            }}
          >
            {ex.title[lang]}
          </button>
        ))}
      </div>
      <p className="task-hint">{t.welcome.tips(MOD)}</p>
      <p className="task-hint">{t.welcome.privacy}</p>
      <div className="task-actions">
        <button type="button" className="text-button task-save" onClick={dismiss}>
          {t.welcome.start}
        </button>
      </div>
    </section>
  );
}
