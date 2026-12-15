import { convertLatexToMarkup } from 'mathlive';
import { useEffect, useRef, useState } from 'react';
import { useT } from '../i18n/index.ts';
import { flushUrl } from '../state/sceneUrl.ts';
import { TASK_LIMIT, taskParts, useTask } from '../state/task.ts';

/** `$…$` arası LaTeX, gerisi düz yazı (HTML olarak yorumlanmaz). */
function TaskText({ text }: { text: string }) {
  return (
    <p className="task-text">
      {taskParts(text).map((p, i) =>
        p.kind === 'math' ? (
          <span
            key={i}
            className="task-math"
            dangerouslySetInnerHTML={{ __html: convertLatexToMarkup(p.value) }}
          />
        ) : (
          <span key={i}>{p.value}</span>
        ),
      )}
    </p>
  );
}

/** Görev düzenleyici: açıldığı anda taslak o anki metinle başlar. */
function TaskEditor() {
  const t = useT();
  const { text, setText, setEditing } = useTask();
  const [draft, setDraft] = useState(text);
  const area = useRef<HTMLTextAreaElement>(null);

  useEffect(() => area.current?.focus(), []);

  const save = () => {
    setText(draft.trim());
    setEditing(false);
    flushUrl();
  };

  return (
    <form
      className="task-card task-editing"
      aria-label={t.task.title}
      onSubmit={(e) => {
        e.preventDefault();
        save();
      }}
      onKeyDown={(e) => {
        if (e.key === 'Escape') setEditing(false);
        if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) save();
      }}
    >
      <h2>{t.task.title}</h2>
      <textarea
        ref={area}
        value={draft}
        maxLength={TASK_LIMIT}
        rows={5}
        placeholder={t.task.placeholder}
        aria-label={t.task.title}
        onChange={(e) => setDraft(e.target.value)}
      />
      <p className="task-hint">{t.task.hint}</p>
      <div className="task-actions">
        {text && (
          <button
            type="button"
            className="text-button"
            onClick={() => {
              setText('');
              setEditing(false);
              flushUrl();
            }}
          >
            {t.task.remove}
          </button>
        )}
        <button type="button" className="text-button" onClick={() => setEditing(false)}>
          {t.task.cancel}
        </button>
        <button type="submit" className="text-button task-save">
          {t.task.save}
        </button>
      </div>
    </form>
  );
}

/**
 * Ödev bağlantısının görev kartı: sahnenin sol üstünde. Öğretmen metni yazar ve bağlantıyı
 * paylaşır; öğrenci kartı okur, sahnede çalışır, kendi bağlantısını geri gönderir.
 * Gömülü sahnede (`readOnly`) yalnızca okunur.
 */
export function TaskCard({ readOnly = false }: { readOnly?: boolean }) {
  const t = useT();
  const { text, editing, collapsed, setEditing, setCollapsed } = useTask();

  if (editing && !readOnly) return <TaskEditor />;
  if (!text.trim()) return null;

  return (
    <section className="task-card" aria-label={t.task.title}>
      <div className="task-head">
        <h2>{t.task.title}</h2>
        {!readOnly && (
          <button
            type="button"
            className="task-icon"
            aria-label={t.task.edit}
            title={t.task.edit}
            onClick={() => setEditing(true)}
          >
            ✎
          </button>
        )}
        <button
          type="button"
          className="task-icon"
          aria-expanded={!collapsed}
          aria-label={collapsed ? t.task.expand : t.task.collapse}
          title={collapsed ? t.task.expand : t.task.collapse}
          onClick={() => setCollapsed(!collapsed)}
        >
          {collapsed ? '▸' : '▾'}
        </button>
      </div>
      {!collapsed && (
        <>
          <TaskText text={text} />
          {!readOnly && <p className="task-hint">{t.task.reply}</p>}
        </>
      )}
    </section>
  );
}
