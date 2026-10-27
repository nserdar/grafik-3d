import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useT } from '../i18n/index.ts';
import {
  ASPECTS,
  clampSettings,
  DEFAULT_RECORD,
  DURATION_LIMITS,
  outputSpec,
  RECORD_CAMERAS,
  type RecordSettings,
} from '../record/plan.ts';
import {
  record,
  RecordCancelled,
  RecordControl,
  RecordUnsupported,
  type RecordProgress,
  type RecordResult,
} from '../record/recorder.ts';
import type { SceneView } from '../scene/SceneView.ts';
import { useObjects } from '../state/objects.ts';
import { usePresentation } from '../state/presentation.ts';

const STORAGE_KEY = 'grafik3d.record';

function loadSettings(): RecordSettings {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null') as unknown;
    if (saved && typeof saved === 'object') {
      return clampSettings({ ...DEFAULT_RECORD, ...(saved as Partial<RecordSettings>) });
    }
  } catch {
    // gizli pencere ya da bozuk kayıt
  }
  return DEFAULT_RECORD;
}

function saveSettings(s: RecordSettings) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(s));
  } catch {
    // depolama kapalı
  }
}

type Status =
  | { kind: 'setup'; error?: string }
  | { kind: 'running'; progress: RecordProgress | null; control: RecordControl }
  | { kind: 'done'; result: RecordResult; url: string };

/**
 * Video kaydı paneli: ayarlar → ilerleme → önizleme, paylaş / indir. Kayıt sürerken dışarı
 * tıklamak paneli kapatmaz; canlı kayıtta geri sayım sahnenin ortasında gösterilir.
 */
export function RecordPanel({ view, onClose }: { view: SceneView; onClose: () => void }) {
  const t = useT();
  const [settings, setSettings] = useState(loadSettings);
  const [durationText, setDurationText] = useState(String(settings.duration));
  const [status, setStatus] = useState<Status>({ kind: 'setup' });
  const playingCount = useObjects((s) => Object.keys(s.playing).length);
  // Anahtar kare yolu için en az iki kameralı adım gerekir
  const stepCameras = usePresentation((s) => s.steps.filter((x) => x.camera).length);
  const ref = useRef<HTMLDivElement>(null);
  const running = status.kind === 'running';

  // Arka arkaya iki değişiklik (aynı karede) birbirini ezmesin: önceki değer üzerinden.
  const update = (patch: Partial<RecordSettings>) =>
    setSettings((prev) => {
      const next = clampSettings({ ...prev, ...patch });
      saveSettings(next);
      return next;
    });

  // Önizleme adresi panel kapanınca bırakılır.
  const doneUrl = status.kind === 'done' ? status.url : null;
  useEffect(() => () => void (doneUrl && URL.revokeObjectURL(doneUrl)), [doneUrl]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && !running && onClose();
    const onPointer = (e: PointerEvent) => {
      if (running) return;
      const target = e.target as Element;
      if (ref.current?.contains(target) || target.closest?.('.record-toggle')) return;
      onClose();
    };
    document.addEventListener('keydown', onKey);
    document.addEventListener('pointerdown', onPointer);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('pointerdown', onPointer);
    };
  }, [onClose, running]);

  // Kayıt sürerken panel kapanırsa (bileşen sökülürse) kayıt iptal edilir.
  const controlRef = useRef<RecordControl | null>(null);
  useEffect(() => () => controlRef.current?.cancel(), []);

  const start = async () => {
    const control = new RecordControl();
    controlRef.current = control;
    setStatus({ kind: 'running', progress: null, control });
    try {
      const result = await record(view, settings, control, (progress) =>
        setStatus({ kind: 'running', progress, control }),
      );
      setStatus({ kind: 'done', result, url: URL.createObjectURL(result.blob) });
    } catch (e) {
      if (e instanceof RecordCancelled) setStatus({ kind: 'setup' });
      else if (e instanceof RecordUnsupported)
        setStatus({ kind: 'setup', error: t.record.unsupported });
      else
        setStatus({
          kind: 'setup',
          error: t.record.failed(e instanceof Error ? e.message : String(e)),
        });
    } finally {
      controlRef.current = null;
    }
  };

  const size = outputSpec(settings);
  const progress = status.kind === 'running' ? status.progress : null;

  return (
    <>
      <div
        className="bounds-panel record-panel"
        ref={ref}
        role="dialog"
        aria-label={t.record.title}
      >
        <div className="bounds-title">{t.record.title}</div>

        {status.kind === 'setup' && (
          <>
            <Segmented
              label={t.record.mode}
              value={settings.mode}
              options={[
                ['render', t.record.render],
                ['live', t.record.live],
              ]}
              onChange={(mode) => update({ mode })}
            />
            <p className="record-hint">
              {settings.mode === 'render' ? t.record.renderHint : t.record.liveHint}
            </p>
            <Segmented
              label={t.record.aspect}
              value={settings.aspect}
              options={ASPECTS.map((a) => [a, a] as const)}
              onChange={(aspect) => update({ aspect })}
            />
            <Segmented
              label={t.record.format}
              value={settings.format}
              options={[
                ['mp4', 'MP4'],
                ['gif', 'GIF'],
              ]}
              onChange={(format) => update({ format })}
            />
            {settings.format === 'mp4' && (
              <Segmented
                label={t.record.quality}
                value={String(settings.quality)}
                options={[
                  ['720', '720p'],
                  ['1080', '1080p'],
                ]}
                onChange={(q) => update({ quality: Number(q) as 720 | 1080 })}
              />
            )}
            <label className="record-row">
              <span>{t.record.duration}</span>
              <input
                className="bounds-input record-duration"
                type="number"
                inputMode="decimal"
                min={DURATION_LIMITS[0]}
                max={DURATION_LIMITS[1]}
                value={durationText}
                onChange={(e) => {
                  setDurationText(e.target.value);
                  const v = Number(e.target.value);
                  if (e.target.value !== '' && Number.isFinite(v)) update({ duration: v });
                }}
                onBlur={() => setDurationText(String(settings.duration))}
              />
            </label>
            {settings.mode === 'render' && (
              <Segmented
                label={t.record.camera}
                value={settings.camera}
                options={RECORD_CAMERAS.filter((c) => c !== 'steps' || stepCameras >= 2).map(
                  (c) => [c, t.record.cameras[c]] as const,
                )}
                onChange={(camera) => update({ camera })}
              />
            )}
            {settings.mode === 'render' && settings.camera === 'steps' && stepCameras < 2 && (
              <p className="record-hint">{t.record.needSteps}</p>
            )}
            <label className="bounds-check">
              <input
                type="checkbox"
                checked={settings.watermark}
                onChange={(e) => update({ watermark: e.target.checked })}
              />
              {t.record.watermark}
            </label>
            <p className="record-hint">
              {size.width}×{size.height} ·{' '}
              {playingCount > 0 ? t.record.playing(playingCount) : t.record.nothingPlaying}
            </p>
            {status.error && (
              <p className="record-error" role="alert">
                {status.error}
              </p>
            )}
            <button type="button" className="record-start" onClick={() => void start()}>
              <span className="record-dot" aria-hidden="true" />
              {t.record.start}
            </button>
          </>
        )}

        {status.kind === 'running' && (
          <>
            <div className="record-status" role="status">
              {progress?.phase === 'finishing'
                ? t.record.finishing
                : progress?.phase === 'countdown'
                  ? `${progress.seconds}…`
                  : t.record.recording}
            </div>
            <progress
              className="record-progress"
              max={1}
              value={progress?.phase === 'recording' ? progress.fraction : undefined}
            />
            <div className="record-actions">
              <button type="button" onClick={() => status.control.stop()}>
                {t.record.stop}
              </button>
              <button type="button" onClick={() => status.control.cancel()}>
                {t.record.cancel}
              </button>
            </div>
          </>
        )}

        {status.kind === 'done' && (
          <DoneView
            result={status.result}
            url={status.url}
            onAgain={() => setStatus({ kind: 'setup' })}
            onClose={onClose}
          />
        )}
      </div>
      {/* Araç çubuğu backdrop-filter kullanır (konum ona göre olur): sahnenin ortasına taşınır. */}
      {progress?.phase === 'countdown' &&
        createPortal(
          <div className="record-countdown" aria-hidden="true">
            {progress.seconds}
          </div>,
          view.renderer.domElement.closest('.stage') ?? document.body,
        )}
      {running && progress?.phase === 'recording' && settings.mode === 'live' && (
        <div className="record-live" aria-hidden="true">
          <span className="record-dot" /> REC
        </div>
      )}
    </>
  );
}

function DoneView({
  result,
  url,
  onAgain,
  onClose,
}: {
  result: RecordResult;
  url: string;
  onAgain: () => void;
  onClose: () => void;
}) {
  const t = useT();
  const file = useMemo(
    () => new File([result.blob], result.fileName, { type: result.blob.type }),
    [result],
  );
  const canShare =
    typeof navigator.canShare === 'function' && navigator.canShare({ files: [file] });
  const gif = result.blob.type === 'image/gif';
  const [w, h] = useMediaSize(url, gif);
  const bytes = result.blob.size;
  const sizeText =
    bytes >= 1e6 ? `${(bytes / 1e6).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1e3))} KB`;

  const share = async () => {
    try {
      await navigator.share({ files: [file], title: 'Grafik 3D' });
    } catch {
      // kullanıcı vazgeçti
    }
  };

  return (
    <>
      {gif ? (
        <img className="record-preview" src={url} alt={result.fileName} />
      ) : (
        <video className="record-preview" src={url} controls muted loop playsInline autoPlay />
      )}
      <p className="record-hint">
        {result.fileName}
        <br />
        {w ? t.record.size(w, h, sizeText) : sizeText}
      </p>
      {result.encoder === 'mediarecorder' && <p className="record-hint">{t.record.fallback}</p>}
      <div className="record-actions">
        {canShare && (
          <button type="button" className="record-start" onClick={() => void share()}>
            {t.record.share}
          </button>
        )}
        <a
          className={canShare ? 'record-link' : 'record-start record-link'}
          href={url}
          download={result.fileName}
        >
          {t.record.download}
        </a>
      </div>
      <div className="record-actions">
        <button type="button" onClick={onAgain}>
          {t.record.again}
        </button>
        <button type="button" onClick={onClose}>
          {t.record.close}
        </button>
      </div>
    </>
  );
}

/** Videonun ya da GIF'in gerçek piksel boyutu (yüklenince). */
function useMediaSize(url: string, image: boolean): [number, number] {
  const [size, setSize] = useState<[number, number]>([0, 0]);
  useEffect(() => {
    if (image) {
      const img = new Image();
      img.onload = () => setSize([img.naturalWidth, img.naturalHeight]);
      img.src = url;
      return () => void (img.onload = null);
    }
    const v = document.createElement('video');
    v.onloadedmetadata = () => setSize([v.videoWidth, v.videoHeight]);
    v.src = url;
    return () => {
      v.onloadedmetadata = null;
      v.removeAttribute('src');
    };
  }, [url, image]);
  return size;
}

/** Bölmeli seçici (düğme grubu, tek seçim). */
export function Segmented<V extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: V;
  options: readonly (readonly [V, string])[];
  onChange: (v: V) => void;
}) {
  return (
    <div className="record-row" role="radiogroup" aria-label={label}>
      <span>{label}</span>
      <div className="record-segmented">
        {options.map(([v, text]) => (
          <button
            key={v}
            type="button"
            role="radio"
            aria-checked={v === value}
            className={v === value ? 'active' : ''}
            onClick={() => onChange(v)}
          >
            {text}
          </button>
        ))}
      </div>
    </div>
  );
}
