import { formatNumber } from '../core/format.ts';
import { viridisCss } from '../geometry/field.ts';
import { useT } from '../i18n/index.ts';
import { useWorkspaces } from '../state/RobotWorkspaceSync.ts';

const GRADIENT = `linear-gradient(to right, ${[0, 0.25, 0.5, 0.75, 1].map(viridisCss).join(', ')})`;

/** Çalışma alanı özeti: renk ölçeği (w), erişim, tekilliğe yakın oran ve yoğunluk uyarısı. */
export function WorkspacePanel({ id }: { id: string }) {
  const s = useT().robot;
  const state = useWorkspaces((st) => st[id]);
  if (!state) return null;
  const { stats, pending, failed } = state;
  return (
    <div className="integral-panel">
      {failed && <div className="integral-row frame-warn">{s.workspaceFailed}</div>}
      {stats && (
        <>
          <div className="integral-row">
            <span className="field-legend" aria-label={s.workspaceScale}>
              w: 0
              <span className="field-gradient" style={{ background: GRADIENT }} />
              {formatNumber(stats.wMax, 3)}
            </span>
          </div>
          <div className="integral-row">
            {s.workspaceStats(
              stats.count,
              formatNumber(stats.reach, 3),
              formatNumber(stats.wMean, 3),
              formatNumber(100 * stats.nearShare, 1),
            )}
          </div>
        </>
      )}
      {pending && <div className="integral-note">{s.workspacePending}</div>}
      <div className="integral-note">{s.workspaceWarning}</div>
    </div>
  );
}
