import { gpuField } from '../state/ParticleSync.ts';
import { convertLatexToMarkup } from 'mathlive';
import './mathlive-static.css';
import { Suspense, useCallback, useEffect } from 'react';
import { classify, type Entry } from '../core/classify.ts';
import { formatNumber } from '../core/format.ts';
import { locateIssue, markLatex } from '../core/issueLocation.ts';
import { type Issue } from '../core/issues.ts';
import { useT } from '../i18n/index.ts';
import { AudioTraceControls } from './AudioTraceControls.tsx';
import { FramePanel } from './FramePanel.tsx';
import { CurveNetControl } from './CurveNetControl.tsx';
import { GeodesicControls } from './GeodesicControls.tsx';
import { useDisplay } from '../state/display.ts';
import { geodesicCapable } from '../state/geodesics.ts';
import { advancedTools } from '../state/level.ts';
import { useHighlight } from '../state/highlight.ts';
import { CURVE_EXTRAS } from '../core/curveExtras.ts';
import { analyze, entryOf, implicitOf, resolveObjects, sliderOf } from '../state/analyze.ts';
import { PLAY_MODES, SPEEDS, type PlayMode } from '../core/animate.ts';
import { isSurfaceFunction } from '../core/functions.ts';
import { symbolicLatex, usesVectorCalculus } from '../core/symbolic.ts';
import { casCapable } from '../core/cas.ts';
import { useObjects, type PlotObject } from '../state/objects.ts';
import { probeable } from '../state/probe.ts';
import { FaradayPanel } from './FaradayPanel.tsx';
import { IntegralPanel } from './IntegralPanel.tsx';
import { FrenetPanel } from './FrenetPanel.tsx';
import { ParticlePanel } from './ParticlePanel.tsx';
import { MathField } from './MathField.tsx';
import { Slider } from './Slider.tsx';

import { FieldControls } from './FieldControls.tsx';
import { lazyNamed } from './lazyNamed.ts';
import { RangeRow } from './RangeRow.tsx';
import { hasColor, statusOf } from './rowStatus.ts';
import { SectionControls } from './SectionControls.tsx';
import { ShadingControls } from './ShadingControls.tsx';

// Robot satırı açılınca yüklenir: tablo editörü ve robotik paneli ilk pakette değil
const DhTable = lazyNamed(() => import('./DhTable.tsx'), 'DhTable');
const RobotPanel = lazyNamed(() => import('./RobotPanel.tsx'), 'RobotPanel');
const CasPanel = lazyNamed(() => import('./CasPanel.tsx'), 'CasPanel');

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
      cas: !issue && casCapable(entry),
    },
    advanced,
  );

  return (
    <li
      data-object-id={obj.id}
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
            distance={drawState?.distance}
            {...(entry.kind === 'surface' || entry.kind === 'explicit'
              ? {
                  flowFields: Object.values(resolution.entries).flatMap((e) =>
                    e.kind === 'field' && e.name && !e.wires ? [e.name] : [],
                  ),
                  flowRange: drawState?.flowRange,
                }
              : {})}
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
        {tools.show.lines && (
          <CurveNetControl
            value={obj.shading.lines}
            onChange={(lines) => update(obj.id, { shading: { ...obj.shading, lines } })}
          />
        )}
        {tools.show.geodesic && (
          <GeodesicControls
            id={obj.id}
            value={obj.geodesic}
            explicit={entry.kind !== 'surface'}
            fromProbe={entry.kind !== 'surface' && obj.probe.enabled}
            onChange={(patch) => update(obj.id, { geodesic: { ...obj.geodesic, ...patch } })}
          />
        )}
        {tools.show.cas && casCapable(entry) && (
          <Suspense fallback={null}>
            <CasPanel id={obj.id} entry={entry} />
          </Suspense>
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
            mapStep={drawState?.mapStep}
            charges={entry.kind === 'field' && Boolean(entry.sources)}
            gpu={gpuField(entry)}
            onChange={(patch) => update(obj.id, { field: { ...obj.field, ...patch } })}
          />
        )}

        {entry.kind === 'particle' && drawState?.particle && (
          <ParticlePanel info={drawState.particle} />
        )}
        {entry.kind === 'particle' && entry.mode === 'frenet' && drawState?.frenet && (
          <FrenetPanel info={drawState.frenet} />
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
          <Suspense fallback={null}>
            <DhTable
              id={obj.id}
              value={obj.dh}
              values={values}
              onChange={(dh) => update(obj.id, { dh })}
            />
            <RobotPanel obj={obj} objects={objects} resolution={resolution} />
          </Suspense>
        )}
        {(entry.kind === 'curve' || entry.kind === 'particle') && (
          <RangeRow
            name={entry.kind === 'particle' && entry.mode === 'frenet' ? 's' : 't'}
            label={t.range(entry.kind === 'particle' && entry.mode === 'frenet' ? 's' : 't')}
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

        {entry.kind === 'integral' && entry.op === 'faraday' && (
          <FaradayPanel
            entry={entry}
            result={drawState?.integral}
            pending={Boolean(drawState?.pending)}
            paramId={resolution.integrals[obj.id]?.paramId}
            value={resolution.values[entry.param!]}
          />
        )}

        {entry.kind === 'integral' && entry.op !== 'faraday' && (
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
        {issue && <IssueSpotView latex={obj.latex} issue={issue} />}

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

/** Boyama ayarları olan türler: yüzeyler, f(x, y) tanımı ve eğriler. */
function shadable(entry: Entry): boolean {
  if (entry.kind === 'function') return isSurfaceFunction(entry);
  return ['explicit', 'implicit', 'surface', 'curve'].includes(entry.kind);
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

/**
 * Hatanın ifadedeki yeri: satırın küçük bir kopyası, sorunlu ad ya da parantez vurgulu, eksik
 * terimin yeri kutucukla. Görsel yardım: ekran okuyucu hata metnini okur (ad hatalarında ad
 * zaten metinde).
 */
function IssueSpotView({ latex, issue }: { latex: string; issue: Issue }) {
  const t = useT();
  const spot = locateIssue(latex, issue);
  if (!spot) return null;
  let markup: string;
  try {
    markup = convertLatexToMarkup(markLatex(latex, spot));
  } catch {
    return null;
  }
  return (
    <div className="issue-spot" title={t.issueSpot}>
      <span aria-hidden dangerouslySetInnerHTML={{ __html: markup }} />
    </div>
  );
}
