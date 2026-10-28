import type { CurvatureStats } from '../geometry/curvatureMap.ts';
import { convertLatexToMarkup } from 'mathlive';
import './mathlive-static.css';
import { useCallback, useEffect } from 'react';
import { classify, type Entry } from '../core/classify.ts';
import type { Params } from '../core/compile.ts';
import { formatNumber } from '../core/format.ts';
import { ISSUE_CATEGORY, type Issue, type IssueCategory } from '../core/issues.ts';
import { issueMessage, useT, type Messages } from '../i18n/index.ts';
import { AudioTraceControls } from './AudioTraceControls.tsx';
import { DhTable } from './DhTable.tsx';
import { FramePanel } from './FramePanel.tsx';
import { RobotPanel } from './RobotPanel.tsx';
import { GeodesicControls } from './GeodesicControls.tsx';
import { useDisplay } from '../state/display.ts';
import { geodesicCapable } from '../state/geodesics.ts';
import { advancedTools } from '../state/level.ts';
import { useHighlight } from '../state/highlight.ts';
import { CURVE_EXTRAS } from '../core/curveExtras.ts';
import {
  analyze,
  entryOf,
  markerEnds,
  rangesValid,
  implicitOf,
  resolveObjects,
  sliderOf,
} from '../state/analyze.ts';
import { PLAY_MODES, SPEEDS, type PlayMode } from '../core/animate.ts';
import { isSurfaceFunction } from '../core/functions.ts';
import { CURL_ARROW_COLOR } from '../geometry/jobs.ts';
import { FLUX_COLORS } from '../state/FluxSync.ts';
import { CURVATURE_MODES, isCurvatureMode, type ShadingSettings } from '../core/shading.ts';
import type { SectionSettings } from '../core/sections.ts';
import type { Axis } from '../core/classify.ts';
import {
  viridisCss,
  type FieldScale,
  type CurlSettings,
  type FieldSettings,
  type FluxSettings,
  type Seeding,
  type SliceAxis,
  type StreamSettings,
} from '../geometry/field.ts';
import { symbolicLatex, usesVectorCalculus } from '../core/symbolic.ts';
import type { Point } from '../core/params.ts';
import { useObjects, type PlotObject } from '../state/objects.ts';
import { probeable } from '../state/probe.ts';
import { IntegralPanel } from './IntegralPanel.tsx';
import { ParticlePanel } from './ParticlePanel.tsx';
import { MathField } from './MathField.tsx';
import { Slider } from './Slider.tsx';

const GREEK =
  /^(alpha|beta|gamma|delta|epsilon|zeta|theta|iota|kappa|lambda|mu|rho|sigma|tau|upsilon|phi|chi|psi|omega|Gamma|Delta|Theta|Lambda|Sigma|Phi|Psi|Omega)/;

export function ObjectRow({ obj, index }: { obj: PlotObject; index: number }) {
  const t = useT();
  const update = useObjects((s) => s.update);
  const add = useObjects((s) => s.add);
  const remove = useObjects((s) => s.remove);
  const focused = useObjects((s) => s.focusId === obj.id);
  // Sahnede fare bu satırın nesnesinin üstünde
  const linked = useHighlight((s) => s.scene === obj.id);
  const setHighlightRow = useHighlight((s) => s.setRow);
  // Üstündeyken silinen satır vurguda kalmasın (fare ayrılma olayı gelmez)
  useEffect(
    () => () => {
      if (useHighlight.getState().row === obj.id) useHighlight.getState().setRow(null);
    },
    [obj.id],
  );
  const drawState = useObjects((s) => s.drawState[obj.id]);
  const setFocus = useObjects((s) => s.setFocus);
  const setInteracting = useObjects((s) => s.setInteracting);
  const playing = useObjects((s) => Boolean(s.playing[obj.id]));
  const setPlaying = useObjects((s) => s.setPlaying);
  const objects = useObjects((s) => s.objects);
  const resolution = resolveObjects(objects);
  const { values, points, issues, defined } = resolution;
  const clearFocus = useCallback(() => setFocus(null), [setFocus]);

  const raw = analyze(obj.latex).entry;
  // Fonksiyon çağrıları açılmış girdi; sınıflandırma hatasında ham girdi (hata mesajı için).
  const entry = raw.kind === 'error' ? raw : entryOf(obj, resolution);
  const issue = entry.kind === 'error' ? entry.issue : issues[obj.id];
  const status = statusOf(t, obj, entry, issue, values, points, Boolean(drawState?.failed));
  const slider = sliderOf(obj, entry, values);
  // grad/div/curl satırları: açılmış sonucun sadeleştirilmiş hali (ör. ∇f = (2x, 2y, 2z)).
  const symbolic = !issue && usesVectorCalculus(obj.latex) ? symbolicMarkup(entry) : null;
  const suggestions = issue?.code === 'undefined-symbol' ? sliderSuggestions(issue, defined) : [];
  const advanced = useDisplay((s) => s.advanced);
  const tools = advancedTools(
    obj,
    {
      surface: shadable(entry) && entry.kind !== 'curve',
      surfaceProbe: entry.kind !== 'curve' && probeable(entry) && obj.probe.enabled,
      curveProbe: entry.kind === 'curve' && obj.probe.enabled,
      geodesic: geodesicCapable(entry),
    },
    advanced,
  );

  return (
    <li
      className={`obj${obj.visible ? '' : ' obj-hidden'}${linked ? ' obj-linked' : ''}`}
      onMouseEnter={() => setHighlightRow(obj.id)}
      onMouseLeave={() => setHighlightRow(null)}
      onFocus={() => setHighlightRow(obj.id)}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setHighlightRow(null);
      }}
    >
      <div className="obj-gutter">
        <span className="obj-index">{index + 1}</span>
        {hasColor(entry) && (
          <>
            <button
              type="button"
              className="swatch"
              style={{ '--swatch': obj.color } as React.CSSProperties}
              aria-pressed={obj.visible}
              aria-label={obj.visible ? t.hideObject : t.showObject}
              title={obj.visible ? t.hideObject : t.showObject}
              onClick={() => update(obj.id, { visible: !obj.visible })}
            />
            <input
              type="color"
              className="color-input"
              value={obj.color}
              aria-label={t.changeColor}
              title={t.changeColor}
              onChange={(e) => update(obj.id, { color: e.target.value })}
            />
          </>
        )}
      </div>

      <div className="obj-body">
        <MathField
          className="obj-field"
          value={obj.latex}
          label={`${t.equation} ${index + 1}`}
          onChange={(latex) => update(obj.id, { latex })}
          onEnter={() => add(obj.id)}
          onDeleteEmpty={() => remove(obj.id)}
          focus={focused}
          onFocused={clearFocus}
        />

        {slider && (
          <div className="slider-row">
            <button
              type="button"
              className="play-button"
              aria-pressed={playing}
              aria-label={playing ? t.animation.pause(slider.name) : t.animation.play(slider.name)}
              title={playing ? t.animation.pause(slider.name) : t.animation.play(slider.name)}
              onClick={() => setPlaying(obj.id, !playing)}
            >
              {playing ? <PauseIcon /> : <PlayIcon />}
            </button>
            <MathField
              className="range-field"
              value={obj.slider[0]}
              label={t.sliderMin}
              onChange={(v) => update(obj.id, { slider: [v, obj.slider[1]] })}
            />
            <Slider
              value={slider.value}
              min={slider.min}
              max={slider.max}
              label={t.sliderValue(slider.name)}
              onChange={(_, text) => update(obj.id, { latex: `${slider.nameLatex}=${text}` })}
              onDragChange={(dragging) => {
                // Elle sürükleme oynatmayı durdurur.
                if (dragging) setPlaying(obj.id, false);
                setInteracting(dragging);
              }}
            />
            <MathField
              className="range-field"
              value={obj.slider[1]}
              label={t.sliderMax}
              onChange={(v) => update(obj.id, { slider: [obj.slider[0], v] })}
            />
          </div>
        )}
        {slider && (
          <div className="field-row anim-row">
            <select
              aria-label={t.animation.mode}
              title={t.animation.mode}
              value={obj.animation.mode}
              onChange={(e) =>
                update(obj.id, {
                  animation: { ...obj.animation, mode: e.target.value as PlayMode },
                })
              }
            >
              {PLAY_MODES.map((m) => (
                <option key={m} value={m}>
                  {t.animation.modes[m]}
                </option>
              ))}
            </select>
            <select
              aria-label={t.animation.speed}
              title={t.animation.speed}
              value={obj.animation.speed}
              onChange={(e) =>
                update(obj.id, { animation: { ...obj.animation, speed: Number(e.target.value) } })
              }
            >
              {SPEEDS.map((v) => (
                <option key={v} value={v}>
                  ×{formatNumber(v, 2)}
                </option>
              ))}
            </select>
          </div>
        )}

        {probeable(entry) && (
          <label className="field-check probe-toggle">
            <input
              type="checkbox"
              checked={obj.probe.enabled}
              onChange={(e) =>
                update(obj.id, { probe: { ...obj.probe, enabled: e.target.checked } })
              }
            />
            {entry.kind === 'curve' ? t.probe.curveToggle : t.probe.toggle}
          </label>
        )}
        {tools.show.shape && (
          <label className="field-check probe-toggle">
            <input
              type="checkbox"
              checked={obj.probe.shape}
              onChange={(e) => update(obj.id, { probe: { ...obj.probe, shape: e.target.checked } })}
            />
            {t.probe.shape}
          </label>
        )}
        {tools.show.gauss && (
          <label className="field-check probe-toggle">
            <input
              type="checkbox"
              checked={obj.probe.gauss}
              onChange={(e) => update(obj.id, { probe: { ...obj.probe, gauss: e.target.checked } })}
            />
            {t.gauss.toggle}
          </label>
        )}
        {entry.kind === 'curve' && obj.probe.enabled && (
          <div className="field-row frame-row">
            {tools.show.frame && (
              <select
                aria-label={t.probe.frame}
                title={t.probe.frame}
                value={obj.probe.frame}
                onChange={(e) =>
                  update(obj.id, {
                    probe: { ...obj.probe, frame: e.target.value as 'frenet' | 'bishop' },
                  })
                }
              >
                <option value="frenet">{t.probe.frenet}</option>
                <option value="bishop">{t.probe.bishop}</option>
              </select>
            )}
            {tools.show.extras && (
              <div className="extras-row" role="group" aria-label={t.curveExtras.label}>
                {CURVE_EXTRAS.map((x) => (
                  <label key={x} className="field-check" title={t.curveExtras.titles[x]}>
                    <input
                      type="checkbox"
                      checked={obj.probe.extras.includes(x)}
                      onChange={(e) =>
                        update(obj.id, {
                          probe: {
                            ...obj.probe,
                            extras: e.target.checked
                              ? [...obj.probe.extras.filter((y) => y !== x), x]
                              : obj.probe.extras.filter((y) => y !== x),
                          },
                        })
                      }
                    />
                    {t.curveExtras[x]}
                  </label>
                ))}
              </div>
            )}
            <label className="field-check">
              <input
                type="checkbox"
                checked={obj.probe.along}
                onChange={(e) =>
                  update(obj.id, { probe: { ...obj.probe, along: e.target.checked } })
                }
              />
              {t.probe.along}
            </label>
          </div>
        )}

        {shadable(entry) && (
          <ShadingControls
            value={obj.shading}
            lines={entry.kind !== 'curve'}
            curvatureModes={tools.show.curvature}
            curvature={drawState?.curvature}
            stats={drawState?.curvatureStats}
            onChange={(patch) => update(obj.id, { shading: { ...obj.shading, ...patch } })}
          />
        )}
        {shadable(entry) && (
          <SectionControls
            value={obj.sections}
            surface={entry.kind !== 'curve'}
            targets={intersectTargets(obj.id, resolution)}
            onChange={(patch) => update(obj.id, { sections: { ...obj.sections, ...patch } })}
          />
        )}

        {shadable(entry) && entry.kind !== 'curve' && <AudioTraceControls id={obj.id} />}
        {tools.show.geodesic && (
          <GeodesicControls
            id={obj.id}
            value={obj.geodesic}
            explicit={entry.kind !== 'surface'}
            fromProbe={entry.kind !== 'surface' && obj.probe.enabled}
            onChange={(patch) => update(obj.id, { geodesic: { ...obj.geodesic, ...patch } })}
          />
        )}
        {tools.hidden > 0 && (
          <button
            type="button"
            className="text-button advanced-more"
            title={t.level.hint}
            onClick={() => useDisplay.getState().set({ advanced: true })}
          >
            {t.level.more(tools.hidden)}
          </button>
        )}

        {entry.kind === 'field' && (
          <FieldControls
            value={obj.field}
            magnitude={drawState?.magnitude}
            mapRange={drawState?.mapRange}
            charges={entry.kind === 'field' && Boolean(entry.sources)}
            onChange={(patch) => update(obj.id, { field: { ...obj.field, ...patch } })}
          />
        )}

        {entry.kind === 'particle' && drawState?.particle && (
          <ParticlePanel info={drawState.particle} />
        )}
        {entry.kind === 'frame' && resolution.frameValues[obj.id] && (
          <FramePanel
            m={resolution.frameValues[obj.id]!}
            onWrite={(rhs) =>
              update(obj.id, {
                latex: entry.name ? `${obj.latex.slice(0, obj.latex.indexOf('=') + 1)}${rhs}` : rhs,
              })
            }
          />
        )}
        {entry.kind === 'robot' && (
          <DhTable
            id={obj.id}
            value={obj.dh}
            values={values}
            onChange={(dh) => update(obj.id, { dh })}
          />
        )}
        {entry.kind === 'robot' && (
          <RobotPanel obj={obj} objects={objects} resolution={resolution} />
        )}
        {(entry.kind === 'curve' || entry.kind === 'particle') && (
          <RangeRow
            name="t"
            label={t.range('t')}
            value={obj.tRange}
            onChange={(tRange) => update(obj.id, { tRange })}
          />
        )}
        {entry.kind === 'surface' && (
          <>
            <RangeRow
              name={entry.coords ? 'θ' : 'u'}
              label={t.range(entry.coords ? 'θ' : 'u')}
              value={obj.uRange}
              onChange={(uRange) => update(obj.id, { uRange })}
            />
            {/* r = f(θ, z) ve z = f(r, θ)'da ikinci değişken kutuyu doldurur */}
            {(!entry.coords || entry.coords === 'spherical') && (
              <RangeRow
                name={entry.coords ? 'φ' : 'v'}
                label={t.range(entry.coords ? 'φ' : 'v')}
                value={obj.vRange}
                onChange={(vRange) => update(obj.id, { vRange })}
              />
            )}
          </>
        )}

        {symbolic && (
          <div className="obj-symbolic" dangerouslySetInnerHTML={{ __html: symbolic }} />
        )}

        {entry.kind === 'integral' && (
          <IntegralPanel
            entry={entry}
            result={drawState?.integral}
            pending={Boolean(drawState?.pending)}
            charges={chargeFieldOf(obj.id, resolution)}
            wires={wireFieldOf(obj.id, resolution)}
          />
        )}

        {status.text && (
          <div className={`obj-status${status.error ? ' obj-error' : ''}`} role="status">
            {status.category && (
              <span className="issue-tag">{t.issueCategories[status.category]}</span>
            )}
            {status.text}
            {status.error && drawState?.stale && (
              <span className="stale-hint"> · {t.staleHint}</span>
            )}
          </div>
        )}

        {suggestions.length > 0 && (
          <div className="suggestions">
            {suggestions.map((name) => (
              <button
                key={name}
                type="button"
                className="suggestion"
                onClick={() => add(obj.id, `${nameToLatex(name)}=1`, false)}
              >
                + {t.addSlider(name)}
              </button>
            ))}
          </div>
        )}
      </div>

      <button
        type="button"
        className="obj-delete"
        aria-label={t.deleteObject}
        title={t.deleteObject}
        onClick={() => remove(obj.id)}
      >
        ×
      </button>
    </li>
  );
}

const PlayIcon = () => (
  <svg viewBox="0 0 16 16" width="12" height="12" aria-hidden>
    <path d="M4 2.5v11l9-5.5z" fill="currentColor" />
  </svg>
);

const PauseIcon = () => (
  <svg viewBox="0 0 16 16" width="12" height="12" aria-hidden>
    <path d="M3.5 2.5h3v11h-3zM9.5 2.5h3v11h-3z" fill="currentColor" />
  </svg>
);

/** Integral satırının alanı nokta yüklerinden mi kurulmuş (charges)? */
function chargeFieldOf(id: string, resolution: ReturnType<typeof resolveObjects>): boolean {
  const refs = resolution.integrals[id];
  const field = refs && resolution.entries[refs.fieldId];
  return field?.kind === 'field' && Boolean(field.sources);
}

/** Integral satırının alanı akım tellerinden mi (biotsavart)? */
function wireFieldOf(id: string, resolution: ReturnType<typeof resolveObjects>): boolean {
  const refs = resolution.integrals[id];
  const field = refs && resolution.entries[refs.fieldId];
  return field?.kind === 'field' && Boolean(field.wires);
}

/** Kesişim için seçilebilen satırlar: örtük biçimi olan (açık, örtük, f(x, y)) diğer yüzeyler. */
function intersectTargets(
  id: string,
  resolution: ReturnType<typeof resolveObjects>,
): { id: string; row: number }[] {
  const objects = useObjects.getState().objects;
  return objects
    .map((o, i) => ({ id: o.id, row: i + 1 }))
    .filter((o) => o.id !== id && !resolution.issues[o.id] && implicitOf(resolution.entries[o.id]));
}

const AXES = ['x', 'y', 'z'] as const;
const PROJECTION_PLANES = { z: 'xy', y: 'xz', x: 'yz' } as const;

/** Kesit düzlemi, kesişim ve izdüşüm (eğride yalnızca izdüşüm). */
function SectionControls({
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

/** Boyama ayarları olan türler: yüzeyler, f(x, y) tanımı ve eğriler. */
function shadable(entry: Entry): boolean {
  if (entry.kind === 'function') return isSurfaceFunction(entry);
  return ['explicit', 'implicit', 'surface', 'curve'].includes(entry.kind);
}

/** Yükseklik rengi, kontur ve ızgara çizgileri (eğride yalnızca renk). */
function ShadingControls({
  value,
  lines,
  curvatureModes,
  curvature,
  stats,
  onChange,
}: {
  value: ShadingSettings;
  /** Yüzey (eğri değil): kontur/ızgara. */
  lines: boolean;
  /** Eğrilik kipleri seçilebilir (İleri düzey ya da kip zaten açık). */
  curvatureModes: boolean;
  /** Eğriliğe göre boyamada ölçeğin aralığı (worker'dan). */
  curvature: readonly [number, number] | undefined;
  /** Sayısal öz-denetim (∫∫K dA, max |H|, χ). */
  stats: CurvatureStats | undefined;
  onChange: (patch: Partial<ShadingSettings>) => void;
}) {
  const t = useT();
  return (
    <>
      <div className="field-row shading-row">
        <select
          aria-label={t.shading.color}
          title={t.shading.color}
          value={value.colorMode}
          onChange={(e) => onChange({ colorMode: e.target.value as ShadingSettings['colorMode'] })}
        >
          <option value="solid">{t.shading.solid}</option>
          <option value="height">{t.shading.height}</option>
          {curvatureModes && (
            <optgroup label={t.shading.curvatureGroup}>
              {CURVATURE_MODES.map((m) => (
                <option key={m} value={m}>
                  {t.shading.curvature[m]}
                </option>
              ))}
            </optgroup>
          )}
        </select>
        {value.colorMode === 'height' && (
          <span className="field-gradient" style={{ background: GRADIENT }} aria-hidden />
        )}
        {isCurvatureMode(value.colorMode) && curvature && (
          <span
            className="field-legend"
            aria-label={t.shading.curvature[value.colorMode]}
            title={t.shading.curvatureHint}
          >
            {formatNumber(curvature[0], 3)}
            <span className="field-gradient" style={{ background: DIVERGING_GRADIENT }} />
            {formatNumber(curvature[1], 3)}
          </span>
        )}
        {lines && (
          <>
            <label className="field-check">
              <input
                type="checkbox"
                checked={value.contours}
                onChange={(e) => onChange({ contours: e.target.checked })}
              />
              {t.shading.contours}
            </label>
            <label className="field-check">
              <input
                type="checkbox"
                checked={value.grid}
                onChange={(e) => onChange({ grid: e.target.checked })}
              />
              {t.shading.grid}
            </label>
            <label className="field-check">
              {t.shading.opacity}
              <input
                type="range"
                className="flux-size"
                min={0.1}
                max={1}
                step={0.05}
                value={value.opacity}
                aria-label={t.shading.opacity}
                onChange={(e) => onChange({ opacity: Number(e.target.value) })}
              />
            </label>
          </>
        )}
      </div>
      {isCurvatureMode(value.colorMode) && stats && <CurvatureCheck stats={stats} />}
    </>
  );
}

/**
 * Gauss–Bonnet ve minimal yüzey öz-denetimi: kapalı yüzeyde ∫∫K dA = 2πχ (χ ağın
 * kaynaklanmış topolojisinden, K dual türevlerden — iki bağımsız hesap), açıkta yalnızca ∫∫K dA.
 */
function CurvatureCheck({ stats }: { stats: CurvatureStats }) {
  const t = useT();
  const { totalK, maxH, chi } = stats;
  const target = chi === null ? null : 2 * Math.PI * chi;
  const ok = target !== null && Math.abs(totalK - target) <= GAUSS_BONNET_TOLERANCE * 4 * Math.PI;
  return (
    <p className="geodesic-readout curvature-check" title={t.shading.checkHint}>
      ∫∫K dA = {formatSmall(totalK)} = {formatNumber(totalK / Math.PI, 3)}π
      {target !== null && (
        <>
          {' · '}χ = {chi} → 2πχ = {formatSmall(target)} {ok ? '✓' : '✗'}
        </>
      )}
      {' · '}max|H| = {formatSmall(maxH)}
      {maxH < MINIMAL_H && ` (${t.shading.minimal})`}
    </p>
  );
}

/** Gauss–Bonnet kabulü: 4π'nin %1'i (ağ çözünürlüğü kaynaklı yamuk kuralı hatası). */
const GAUSS_BONNET_TOLERANCE = 0.01;
/** Bunun altında max |H| sayısal sıfır sayılır (dual türevler kesin; kalan yuvarlama). */
const MINIMAL_H = 1e-8;

function formatSmall(v: number) {
  return v !== 0 && Math.abs(v) < 1e-3 ? v.toExponential(1) : formatNumber(v, 3);
}

const DENSITIES = [4, 6, 8, 10, 12, 16, 20];
const SCALES: readonly FieldScale[] = ['linear', 'normalize', 'log'];
const GRADIENT = `linear-gradient(to right, ${[0, 0.25, 0.5, 0.75, 1].map(viridisCss).join(', ')})`;
/** Eğrilik ölçeği: mavi (negatif) – beyaz (sıfır) – kırmızı (pozitif), geometry/sliceMap.ts ile aynı. */
const DIVERGING_GRADIENT =
  'linear-gradient(to right, rgb(33 102 172), rgb(237 237 237), rgb(178 24 43))';

/** Vektör alanı: ok boyu, yoğunluk, renk, dilim düzlemi ve |F| renk ölçeği. */
function FieldControls({
  value,
  magnitude,
  mapRange,
  charges,
  onChange,
}: {
  value: FieldSettings;
  magnitude: readonly [number, number] | undefined;
  mapRange: readonly [number, number] | undefined;
  /** Alan nokta yüklerinden kurulmuş: yük tohumlaması ve eşpotansiyeller sunulur. */
  charges: boolean;
  onChange: (patch: Partial<FieldSettings>) => void;
}) {
  const t = useT();
  const densities = DENSITIES.includes(value.density) ? DENSITIES : [...DENSITIES, value.density];
  return (
    <div className="field-controls">
      <div className="field-row">
        <select
          aria-label={t.field.length}
          title={t.field.length}
          value={value.scale}
          onChange={(e) => onChange({ scale: e.target.value as FieldScale })}
        >
          {SCALES.map((s) => (
            <option key={s} value={s}>
              {t.field[s]}
            </option>
          ))}
        </select>
        <select
          aria-label={t.field.density}
          title={t.field.density}
          value={value.density}
          onChange={(e) => onChange({ density: Number(e.target.value) })}
        >
          {densities.map((n) => (
            <option key={n} value={n}>
              {n}
            </option>
          ))}
        </select>
        <select
          aria-label={t.field.slice}
          title={t.field.slice}
          value={value.slice}
          onChange={(e) => onChange({ slice: e.target.value as SliceAxis })}
        >
          <option value="none">{t.field.sliceNone}</option>
          {(['x', 'y', 'z'] as const).map((a) => (
            <option key={a} value={a}>
              {t.field.slicePlane(a)}
            </option>
          ))}
        </select>
        {value.slice !== 'none' && (
          <MathField
            className="range-field"
            value={value.sliceAt}
            label={t.field.sliceAt(value.slice)}
            onChange={(sliceAt) => onChange({ sliceAt })}
          />
        )}
      </div>
      <div className="field-row">
        <label className="field-check">
          <input
            type="checkbox"
            checked={value.colorByMagnitude}
            onChange={(e) => onChange({ colorByMagnitude: e.target.checked })}
          />
          {t.field.colorByMagnitude}
        </label>
        {value.colorByMagnitude && magnitude && (
          <span className="field-legend" aria-label={t.field.magnitude} title={t.field.magnitude}>
            {formatNumber(magnitude[0], 3)}
            <span className="field-gradient" style={{ background: GRADIENT }} />
            {formatNumber(magnitude[1], 3)}
          </span>
        )}
      </div>
      <div className="field-row">
        <label className="field-check">
          <input
            type="checkbox"
            checked={value.arrows}
            onChange={(e) => onChange({ arrows: e.target.checked })}
          />
          {t.field.arrows}
        </label>
        <label className="field-check">
          <input
            type="checkbox"
            checked={value.stream.enabled}
            onChange={(e) => onChange({ stream: { ...value.stream, enabled: e.target.checked } })}
          />
          {t.field.streamlines}
        </label>
        <label className="field-check">
          <input
            type="checkbox"
            checked={value.flux.enabled}
            onChange={(e) => onChange({ flux: { ...value.flux, enabled: e.target.checked } })}
          />
          {t.flux.toggle}
        </label>
        <label className="field-check">
          <input
            type="checkbox"
            checked={value.curl.enabled}
            onChange={(e) => onChange({ curl: { ...value.curl, enabled: e.target.checked } })}
          />
          {t.curl.toggle}
        </label>
        <label className="field-check">
          <input
            type="checkbox"
            checked={value.curlArrows}
            onChange={(e) => onChange({ curlArrows: e.target.checked })}
          />
          <span className="probe-chip" style={{ background: CURL_ARROW_COLOR }} aria-hidden />
          {t.field.curlArrows}
        </label>
      </div>
      <div className="field-row">
        <select
          aria-label={t.field.map}
          title={t.field.map}
          value={value.map.quantity}
          onChange={(e) =>
            onChange({
              map: { ...value.map, quantity: e.target.value as FieldSettings['map']['quantity'] },
            })
          }
        >
          {(['none', 'div', 'curl', 'magnitude'] as const).map((q) => (
            <option key={q} value={q}>
              {t.field.maps[q]}
            </option>
          ))}
        </select>
        {value.map.quantity !== 'none' && (
          <>
            <select
              aria-label={t.field.mapPlane}
              title={t.field.mapPlane}
              value={value.map.axis}
              onChange={(e) =>
                onChange({ map: { ...value.map, axis: e.target.value as 'x' | 'y' | 'z' } })
              }
            >
              {(['x', 'y', 'z'] as const).map((a) => (
                <option key={a} value={a}>
                  {t.field.slicePlane(a)}
                </option>
              ))}
            </select>
            <MathField
              className="range-field"
              value={value.map.at}
              label={t.field.mapPlane}
              onChange={(at) => onChange({ map: { ...value.map, at } })}
            />
            {mapRange && (
              <span className="field-legend" aria-label={t.field.map} title={t.field.map}>
                {formatNumber(mapRange[0], 3)}
                <span
                  className="field-gradient"
                  style={{
                    background:
                      value.map.quantity === 'div'
                        ? `linear-gradient(to right, ${FLUX_COLORS.negative}, ${FLUX_COLORS.neutral}, ${FLUX_COLORS.positive})`
                        : GRADIENT,
                  }}
                />
                {formatNumber(mapRange[1], 3)}
              </span>
            )}
          </>
        )}
      </div>
      {value.stream.enabled && (
        <StreamControls
          value={value.stream}
          charges={charges}
          onChange={(patch) => onChange({ stream: { ...value.stream, ...patch } })}
        />
      )}
      {charges && (
        <div className="field-row">
          <label className="field-check">
            <input
              type="checkbox"
              checked={value.equipotential.enabled}
              onChange={(e) =>
                onChange({ equipotential: { ...value.equipotential, enabled: e.target.checked } })
              }
            />
            {t.field.equipotential}
          </label>
          {value.equipotential.enabled && (
            <select
              aria-label={t.field.equipotentialCount}
              title={t.field.equipotentialCount}
              value={value.equipotential.count}
              onChange={(e) =>
                onChange({
                  equipotential: { ...value.equipotential, count: Number(e.target.value) },
                })
              }
            >
              {[1, 2, 3, 4, 5, 6].map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
          )}
        </div>
      )}
      {value.flux.enabled && (
        <FluxControls
          value={value.flux}
          onChange={(patch) => onChange({ flux: { ...value.flux, ...patch } })}
        />
      )}
      {value.curl.enabled && (
        <CurlControls
          value={value.curl}
          onChange={(patch) => onChange({ curl: { ...value.curl, ...patch } })}
        />
      )}
    </div>
  );
}

/** Diverjans probu: şekil, boyut (küçültünce Φ/V → div F) ve yüzey rengi. */
function FluxControls({
  value,
  onChange,
}: {
  value: FluxSettings;
  onChange: (patch: Partial<FluxSettings>) => void;
}) {
  const t = useT();
  return (
    <div className="field-row stream-row">
      <select
        aria-label={t.flux.shape}
        title={t.flux.shape}
        value={value.shape}
        onChange={(e) => onChange({ shape: e.target.value as FluxSettings['shape'] })}
      >
        <option value="cube">{t.flux.cube}</option>
        <option value="sphere">{t.flux.sphere}</option>
      </select>
      <input
        type="range"
        className="flux-size"
        min={0.05}
        max={3}
        step={0.05}
        value={value.size}
        aria-label={t.flux.size}
        title={t.flux.size}
        onChange={(e) => onChange({ size: Number(e.target.value) })}
      />
      <span className="flux-size-value">{formatNumber(value.size, 2)}</span>
      <select
        aria-label={t.flux.view}
        title={t.flux.view}
        value={value.view}
        onChange={(e) => onChange({ view: e.target.value as FluxSettings['view'] })}
      >
        {(['total', 'x', 'y', 'z'] as const).map((v) => (
          <option key={v} value={v}>
            {t.flux.views[v]}
          </option>
        ))}
      </select>
    </div>
  );
}

/** Curl probu: eksen, halka yarıçapı, döndürme. */
function CurlControls({
  value,
  onChange,
}: {
  value: CurlSettings;
  onChange: (patch: Partial<CurlSettings>) => void;
}) {
  const t = useT();
  const axis = Array.isArray(value.axis) ? 'custom' : value.axis;
  return (
    <div className="field-row stream-row">
      <select
        aria-label={t.curl.axis}
        title={t.curl.axis}
        value={axis}
        onChange={(e) => {
          const v = e.target.value;
          if (v !== 'custom') onChange({ axis: v as 'x' | 'y' | 'z' | 'curl' });
        }}
      >
        {(['x', 'y', 'z', 'curl'] as const).map((a) => (
          <option key={a} value={a}>
            {t.curl.axes[a]}
          </option>
        ))}
        {axis === 'custom' && <option value="custom">{t.curl.axes.custom}</option>}
      </select>
      <input
        type="range"
        className="flux-size"
        min={0.05}
        max={3}
        step={0.05}
        value={value.radius}
        aria-label={t.curl.radius}
        title={t.curl.radius}
        onChange={(e) => onChange({ radius: Number(e.target.value) })}
      />
      <span className="flux-size-value">{formatNumber(value.radius, 2)}</span>
      <label className="field-check">
        <input
          type="checkbox"
          checked={value.spin}
          onChange={(e) => onChange({ spin: e.target.checked })}
        />
        {t.curl.spin}
      </label>
    </div>
  );
}

const SEED_COUNTS = [1, 2, 3, 4, 5, 6, 8, 10, 12, 16];

/** Akım çizgisi tohumlama: kip, düzlem, sayı; tıklama kipinde tohum sayısı ve temizle. */
function StreamControls({
  value,
  charges,
  onChange,
}: {
  value: StreamSettings;
  charges: boolean;
  onChange: (patch: Partial<StreamSettings>) => void;
}) {
  const t = useT();
  const counts = SEED_COUNTS.includes(value.count) ? SEED_COUNTS : [...SEED_COUNTS, value.count];
  return (
    <>
      <div className="field-row stream-row">
        <select
          aria-label={t.field.seeding}
          title={t.field.seeding}
          value={value.seeding}
          onChange={(e) => onChange({ seeding: e.target.value as Seeding })}
        >
          {(charges
            ? (['charges', 'plane', 'rake', 'click'] as const)
            : (['plane', 'rake', 'click'] as const)
          ).map((m) => (
            <option key={m} value={m}>
              {t.field.seedings[m]}
            </option>
          ))}
        </select>
        {value.seeding !== 'charges' && (
          <>
            <select
              aria-label={t.field.seedPlane}
              title={t.field.seedPlane}
              value={value.axis}
              onChange={(e) => onChange({ axis: e.target.value as 'x' | 'y' | 'z' })}
            >
              {(['x', 'y', 'z'] as const).map((a) => (
                <option key={a} value={a}>
                  {t.field.slicePlane(a)}
                </option>
              ))}
            </select>
            <MathField
              className="range-field"
              value={value.at}
              label={t.field.seedPlane}
              onChange={(at) => onChange({ at })}
            />
          </>
        )}
        {value.seeding !== 'click' && (
          <select
            aria-label={t.field.seedCount}
            title={t.field.seedCount}
            value={value.count}
            onChange={(e) => onChange({ count: Number(e.target.value) })}
          >
            {counts.map((n) => (
              <option key={n} value={n}>
                {value.seeding === 'plane' ? `${n}×${n}` : n}
              </option>
            ))}
          </select>
        )}
      </div>
      {value.seeding !== 'plane' && (
        <div className="field-row stream-row">
          {value.seeding === 'charges' && (
            <span className="stream-hint">{t.field.chargesHint}</span>
          )}
          {value.seeding !== 'charges' && (
            <span className="stream-hint">
              {value.seeding === 'rake' ? t.field.rakeHint : t.field.clickHint(value.points.length)}
            </span>
          )}
          {value.seeding === 'click' && value.points.length > 0 && (
            <button type="button" className="text-button" onClick={() => onChange({ points: [] })}>
              {t.field.clearSeeds}
            </button>
          )}
        </div>
      )}
    </>
  );
}

/** "a ≤ t ≤ b" biçiminde iki küçük matematik alanı (eğride t, yüzeyde u ve v). */
function RangeRow({
  name,
  label,
  value,
  onChange,
}: {
  name: string;
  label: string;
  value: [string, string];
  onChange: (value: [string, string]) => void;
}) {
  return (
    <div className="t-range">
      <MathField
        className="range-field"
        value={value[0]}
        label={`${label} (min)`}
        onChange={(v) => onChange([v, value[1]])}
      />
      <span className="t-sep">≤ {name} ≤</span>
      <MathField
        className="range-field"
        value={value[1]}
        label={`${label} (max)`}
        onChange={(v) => onChange([value[0], v])}
      />
    </div>
  );
}

const markupCache = new WeakMap<Entry, string | null>();

/** Sembolik sonucun MathLive işaretlemesi; sadeleştirme pahalı, girdi başına bir kez. */
function symbolicMarkup(entry: Entry): string | null {
  let markup = markupCache.get(entry);
  if (markup === undefined) {
    const latex = symbolicLatex(entry);
    markup = latex && convertLatexToMarkup(latex);
    markupCache.set(entry, markup);
  }
  return markup;
}

/** Satırın durum satırı (tür, değer ya da hata); sahne özetinde de kullanılır. */
export function statusOf(
  t: Messages,
  obj: PlotObject,
  entry: Entry,
  issue: Issue | undefined,
  values: Params,
  points: Readonly<Record<string, Point>>,
  failed: boolean,
): { text: string; error: boolean; category?: IssueCategory | 'compute' } {
  if (issue) {
    return { text: issueMessage(issue, t), error: true, category: ISSUE_CATEGORY[issue.code] };
  }
  // Integral satırının sonucu kendi panelinde gösterilir.
  if (entry.kind === 'empty' || entry.kind === 'integral') return { text: '', error: false };
  if (failed) return { text: t.computeFailed, error: true, category: 'compute' };
  if (entry.kind === 'parameter') {
    // Kaydırıcısı olan sabit parametrede değer zaten görünüyor; türetilmişte değeri göster.
    if (entry.deps.length === 0) return { text: '', error: false };
    return { text: `= ${formatNumber(values[entry.name]!, 6)}`, error: false };
  }
  if (!rangesValid(obj, entry, values)) {
    const text = entry.kind === 'field' ? t.invalidSlice : t.invalidRange;
    return { text, error: true, category: 'value' };
  }
  if (entry.kind === 'point' || entry.kind === 'vector' || entry.kind === 'segment') {
    return { text: markerReadout(t, entry, values, points), error: false };
  }
  if (entry.kind === 'function') {
    const label = t.kinds.function;
    return {
      text: isSurfaceFunction(entry) ? `${label} · z = ${entry.name}(x, y)` : label,
      error: false,
    };
  }
  if (entry.kind === 'robot') {
    const joints = obj.dh.rows.filter((r) => r.joint !== 'F').length;
    return { text: `${t.kinds.robot} · ${t.dh.joints(joints)}`, error: false };
  }
  if (entry.kind === 'particle' && entry.mode === 'flow')
    return { text: t.flowLabel, error: false };
  if (entry.kind === 'surface' && entry.coords) {
    return { text: t.polarLabels[entry.coords], error: false };
  }
  const drawn = ['explicit', 'implicit', 'surface', 'curve', 'field', 'particle', 'frame'].includes(
    entry.kind,
  );
  const label = t.kinds[entry.kind];
  return { text: drawn ? label : `${label} · ${t.notDrawnYet}`, error: false };
}

/** Parametreler ve çizilmeyen fonksiyonlar sahnede görünmez: renk ve göster/gizle yok. */
function hasColor(entry: Entry): boolean {
  // Çerçevenin eksen renkleri sabit (x kırmızı, y yeşil, z mavi)
  if (
    entry.kind === 'parameter' ||
    entry.kind === 'integral' ||
    entry.kind === 'frame' ||
    entry.kind === 'robot'
  )
    return false;
  if (entry.kind === 'function') return isSurfaceFunction(entry);
  return true;
}

/** Nokta: koordinatlar; vektör: bileşenler ve uzunluk; doğru parçası: uzunluk. */
function markerReadout(
  t: Messages,
  entry: Extract<Entry, { kind: 'point' | 'vector' | 'segment' }>,
  values: Params,
  points: Readonly<Record<string, Point>>,
): string {
  const label = t.kinds[entry.kind];
  const ends = markerEnds(entry, values, points);
  if (!ends) return label;
  const [a, b] = ends;
  const n = (v: number) => formatNumber(v, 4);
  if (entry.kind === 'point') return `${label} (${a.map(n).join(', ')})`;
  const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const length = n(Math.hypot(d[0]!, d[1]!, d[2]!));
  if (entry.kind === 'segment') return `${label} · ${t.length} ${length}`;
  const name = entry.name ?? 'v';
  return `${label} ⟨${d.map(n).join(', ')}⟩ · |${name}| = ${length}`;
}

/** Yalnızca sayı olan parametre (a = 1.5, a = -2) kaydırıcı alır. */
/**
 * Tanımsız adlardan parametre olarak tanımlanabilecek olanlar. Listede zaten tanımı olan
 * (ör. hesaplanamayan bir nokta) ve ayrılmış adlar (i) önerilmez: çift tanım yaratırlar.
 */
function sliderSuggestions(issue: Issue, defined: ReadonlySet<string>): string[] {
  return (issue.detail ?? '')
    .split(',')
    .filter((name) => name && !defined.has(name) && classify(`${name} = 1`).kind === 'parameter');
}

/** theta → \theta, a_1 → a_1 */
function nameToLatex(name: string): string {
  return GREEK.test(name) ? `\\${name}` : name;
}
