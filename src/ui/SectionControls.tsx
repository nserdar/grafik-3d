import { useT } from '../i18n/index.ts';
import type { SectionSettings } from '../core/sections.ts';
import type { Axis } from '../core/classify.ts';
import { MathField } from './MathField.tsx';

const AXES = ['x', 'y', 'z'] as const;
const PROJECTION_PLANES = { z: 'xy', y: 'xz', x: 'yz' } as const;

/** Kesit düzlemi, kesişim ve izdüşüm (eğride yalnızca izdüşüm). */
export function SectionControls({
  value,
  surface,
  targets,
  onChange,
}: {
  value: SectionSettings;
  surface: boolean;
  targets: { id: string; row: number }[];
  onChange: (patch: Partial<SectionSettings>) => void;
}) {
  const t = useT();
  const toggle = (axis: Axis, on: boolean) =>
    onChange({
      projection: on
        ? [...value.projection.filter((a) => a !== axis), axis]
        : value.projection.filter((a) => a !== axis),
    });
  return (
    <div className="field-row shading-row section-row">
      {surface && (
        <>
          <select
            aria-label={t.sections.slice}
            title={t.sections.slice}
            value={value.slice}
            onChange={(e) => onChange({ slice: e.target.value as SectionSettings['slice'] })}
          >
            <option value="none">{t.sections.noSlice}</option>
            {AXES.map((a) => (
              <option key={a} value={a}>
                {t.sections.slicePlane(a)}
              </option>
            ))}
          </select>
          {value.slice !== 'none' && (
            <>
              <MathField
                className="range-field"
                value={value.sliceAt}
                label={t.sections.slice}
                onChange={(sliceAt) => onChange({ sliceAt })}
              />
              <label className="field-check">
                <input
                  type="checkbox"
                  checked={value.plane}
                  onChange={(e) => onChange({ plane: e.target.checked })}
                />
                {t.sections.plane}
              </label>
            </>
          )}
          {(targets.length > 0 || value.intersect) && (
            <select
              aria-label={t.sections.intersect}
              title={t.sections.intersect}
              value={value.intersect ?? ''}
              onChange={(e) => onChange({ intersect: e.target.value || null })}
            >
              <option value="">{t.sections.noIntersect}</option>
              {targets.map((o) => (
                <option key={o.id} value={o.id}>
                  {t.sections.intersectRow(o.row)}
                </option>
              ))}
            </select>
          )}
        </>
      )}
      <span className="stream-hint">{t.sections.projection}</span>
      {(['z', 'y', 'x'] as const).map((a) => (
        <label key={a} className="field-check">
          <input
            type="checkbox"
            checked={value.projection.includes(a)}
            onChange={(e) => toggle(a, e.target.checked)}
          />
          {PROJECTION_PLANES[a]}
        </label>
      ))}
    </div>
  );
}
