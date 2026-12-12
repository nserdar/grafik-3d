import { formatNumber } from '../core/format.ts';
import { VIRIDIS_GRADIENT } from './gradients.ts';
import { useT } from '../i18n/index.ts';
import { fitBounds } from '../state/fitBounds.ts';
import { useWorkspaces } from '../state/RobotWorkspaceSync.ts';
import { useSettings } from '../state/settings.ts';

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
              <span className="field-gradient" style={{ background: VIRIDIS_GRADIENT }} />
              {formatNumber(stats.wMax, 3)}
            </span>
          </div>
          <div className="integral-row">
            <button
              type="button"
              className="text-button"
              title={s.fitBoundsHint}
              onClick={() => {
                const { equalScale, load } = useSettings.getState();
                load(fitBounds(stats.min, stats.max), equalScale);
              }}
            >
              {s.fitBounds}
            </button>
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
