import { useEffect, useRef, useState } from 'react';
import { useT } from '../i18n/index.ts';
import { collectParts, writeGlb } from '../export/collect.ts';
import { DEFAULT_STL, writeObj, writeStl, type StlOptions } from '../export/formats.ts';
import { PNG_SCALES, renderPng, type PngScale } from '../export/png.ts';
import { sceneSvg } from '../export/svgScene.ts';
import { videoFileName } from '../record/plan.ts';
import type { SceneView } from '../scene/SceneView.ts';
import { useObjects } from '../state/objects.ts';
import { usePanels } from '../state/panels.ts';
import { Segmented } from './Segmented.tsx';

type ModelFormat = 'stl' | 'obj' | 'glb';

interface ExportSettings {
  pngScale: PngScale;
  transparent: boolean;
  format: ModelFormat;
  stl: StlOptions;
}

const DEFAULTS: ExportSettings = {
  pngScale: 2,
  transparent: false,
  format: 'stl',
  stl: DEFAULT_STL,
};
const STORAGE_KEY = 'grafik3d.export';

function load(): ExportSettings {
  try {
    const s = JSON.parse(
      localStorage.getItem(STORAGE_KEY) ?? 'null',
    ) as Partial<ExportSettings> | null;
    if (s && typeof s === 'object') {
      return {
        pngScale: PNG_SCALES.includes(s.pngScale as PngScale) ? (s.pngScale as PngScale) : 2,
        transparent: Boolean(s.transparent),
        format: ['stl', 'obj', 'glb'].includes(s.format as string)
          ? (s.format as ModelFormat)
          : 'stl',
        stl: { ...DEFAULT_STL, ...s.stl },
      };
    }
  } catch {
    // gizli pencere ya da bozuk kayıt
  }
  return DEFAULTS;
}

/** Dosyayı indirir (bağlantı tıklaması). */
function download(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

const yieldFrame = () => new Promise((r) => setTimeout(r, 30));

/** Yüksek çözünürlüklü PNG ve 3B model (STL / OBJ / GLB) dışa aktarımı. */
export function ExportPanel({ view, onClose }: { view: SceneView; onClose: () => void }) {
  const t = useT();
  const [settings, setSettings] = useState(load);
  const [busy, setBusy] = useState<'png' | 'svg' | 'model' | null>(null);
  const [message, setMessage] = useState<{ text: string; error?: boolean } | null>(null);
  const ref = useRef<HTMLDivElement>(null);

  const update = (patch: Partial<ExportSettings>) =>
    setSettings((prev) => {
      const next = { ...prev, ...patch };
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      } catch {
        // depolama kapalı
      }
      return next;
    });

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    const onPointer = (e: PointerEvent) => {
      const target = e.target as Element;
      if (ref.current?.contains(target) || target.closest?.('.export-toggle')) return;
      onClose();
    };
    document.addEventListener('keydown', onKey);
    document.addEventListener('pointerdown', onPointer);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('pointerdown', onPointer);
    };
  }, [onClose]);

  const run = async (kind: 'png' | 'svg' | 'model', job: () => Promise<string>) => {
    setBusy(kind);
    setMessage(null);
    await yieldFrame(); // "Hazırlanıyor" görünsün
    try {
      setMessage({ text: await job() });
    } catch (e) {
      setMessage({
        text: t.export.failed(e instanceof Error ? e.message : String(e)),
        error: true,
      });
    } finally {
      setBusy(null);
    }
  };

  const exportPng = () =>
    run('png', async () => {
      const { blob, width, height } = await renderPng(
        view,
        settings.pngScale,
        settings.transparent,
      );
      download(blob, videoFileName(new Date(), 'png'));
      return `${width}×${height} · ${(blob.size / 1e6).toFixed(1)} MB`;
    });

  const exportSvg = () =>
    run('svg', () => {
      const objects = useObjects.getState().objects;
      const names = new Map(objects.map((o, i) => [o.id, t.export.rowName(i + 1)]));
      const { svg, triangles } = sceneSvg(view, names, settings.transparent);
      const blob = new Blob([svg], { type: 'image/svg+xml' });
      download(blob, videoFileName(new Date(), 'svg'));
      const size =
        blob.size >= 1e6
          ? `${(blob.size / 1e6).toFixed(1)} MB`
          : `${Math.round(blob.size / 1e3)} KB`;
      return Promise.resolve(
        `${t.export.svgSummary(new Intl.NumberFormat().format(triangles))} · ${size}`,
      );
    });

  const exportModel = () =>
    run('model', async () => {
      const objects = useObjects.getState().objects;
      const names = new Map(objects.map((o, i) => [o.id, t.export.rowName(i + 1)]));
      const parts = collectParts(view, names);
      if (parts.length === 0) throw new Error(t.export.empty);
      const { format } = settings;
      let blob: Blob;
      if (format === 'stl') blob = new Blob([writeStl(parts, settings.stl)], { type: 'model/stl' });
      else if (format === 'obj') blob = new Blob([writeObj(parts)], { type: 'model/obj' });
      else blob = new Blob([await writeGlb(parts)], { type: 'model/gltf-binary' });
      download(blob, videoFileName(new Date(), format));
      // STL'de dosyadaki sayı (kalınlaştırma üçgen ekler): başlıktan sonra üçgen başına 50 bayt
      const triangles =
        format === 'stl'
          ? (blob.size - 84) / 50
          : parts.reduce((n, p) => n + p.tris.positions.length / 9, 0);
      const size =
        blob.size >= 1e6
          ? `${(blob.size / 1e6).toFixed(1)} MB`
          : `${Math.round(blob.size / 1e3)} KB`;
      return `${t.export.summary(parts.length, new Intl.NumberFormat().format(triangles))} · ${size}`;
    });

  const number = (value: number, onChange: (v: number) => void, min: number, label: string) => (
    <label className="record-row">
      <span>{label}</span>
      <input
        className="bounds-input record-duration"
        type="number"
        inputMode="decimal"
        min={min}
        step="any"
        defaultValue={value}
        onChange={(e) => {
          const v = Number(e.target.value);
          if (e.target.value !== '' && Number.isFinite(v) && v >= min) onChange(v);
        }}
      />
    </label>
  );

  return (
    <div className="bounds-panel record-panel" ref={ref} role="dialog" aria-label={t.export.title}>
      <div className="bounds-title">{t.export.image}</div>
      <Segmented
        label={t.export.scale}
        value={String(settings.pngScale)}
        options={PNG_SCALES.map((s) => [String(s), `${s}×`] as const)}
        onChange={(v) => update({ pngScale: Number(v) as PngScale })}
      />
      <label className="bounds-check">
        <input
          type="checkbox"
          checked={settings.transparent}
          onChange={(e) => update({ transparent: e.target.checked })}
        />
        {t.export.transparent}
      </label>
      <button
        type="button"
        className="record-start"
        disabled={busy !== null}
        onClick={() => void exportPng()}
      >
        {busy === 'png' ? t.export.working : t.export.downloadPng}
      </button>
      <button
        type="button"
        className="record-start"
        title={t.export.svgHint}
        disabled={busy !== null}
        onClick={() => void exportSvg()}
      >
        {busy === 'svg' ? t.export.working : t.export.downloadSvg}
      </button>

      <div className="bounds-title export-section">{t.export.model}</div>
      <Segmented
        label={t.export.format}
        value={settings.format}
        options={[
          ['stl', 'STL'],
          ['obj', 'OBJ'],
          ['glb', 'GLB'],
        ]}
        onChange={(format) => update({ format })}
      />
      {settings.format === 'stl' && (
        <>
          {number(
            settings.stl.sizeMm,
            (sizeMm) => update({ stl: { ...settings.stl, sizeMm } }),
            1,
            t.export.sizeMm,
          )}
          {number(
            settings.stl.thicknessMm,
            (thicknessMm) => update({ stl: { ...settings.stl, thicknessMm } }),
            0,
            t.export.thicknessMm,
          )}
          <p className="record-hint">{t.export.thicknessHint}</p>
        </>
      )}
      <p className="record-hint">{t.export.modelHint}</p>
      <button
        type="button"
        className="record-start"
        disabled={busy !== null}
        onClick={() => void exportModel()}
      >
        {busy === 'model' ? t.export.working : t.export.downloadModel}
      </button>
      <button
        type="button"
        className="record-link"
        onClick={() => usePanels.getState().setAr(true)}
      >
        {t.ar.button}
      </button>
      {message && (
        <p className={message.error ? 'record-error' : 'record-hint'} role="status">
          {message.text}
        </p>
      )}
    </div>
  );
}
