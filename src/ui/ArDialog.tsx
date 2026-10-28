import qrcode from 'qrcode-generator';
import { useEffect, useMemo, useRef, useState } from 'react';
import { AR_SIZES, arParts, DEFAULT_AR, type ArOptions } from '../export/ar.ts';
import { collectParts, exportScene, writeGlb, writeUsdz } from '../export/collect.ts';
import type { ExportPart } from '../export/formats.ts';
import { renderPng } from '../export/png.ts';
import { useT } from '../i18n/index.ts';
import { quickLookSupported, startArSession, webXrArSupported } from '../scene/arSession.ts';
import type { SceneView } from '../scene/SceneView.ts';
import { useObjects } from '../state/objects.ts';
import { currentScene } from '../state/sceneUrl.ts';
import { hashForScene } from '../state/share.ts';
import { Segmented } from './RecordPanel.tsx';

interface Model {
  parts: ExportPart[];
  glbUrl: string;
  usdzUrl: string;
  previewUrl: string;
}

/** Sahneyi telefonda AR penceresiyle açan bağlantı (QR kodu için). */
export function arLink(view: SceneView): string {
  return `${location.origin}${location.pathname}?ar=1${hashForScene(currentScene(view))}`;
}

/** QR kodu SVG yolu olarak (koyu modüller); sığmazsa null. */
function qrPath(text: string): { d: string; size: number } | null {
  try {
    const qr = qrcode(0, 'L');
    qr.addData(text);
    qr.make();
    const n = qr.getModuleCount();
    let d = '';
    for (let y = 0; y < n; y++) {
      for (let x = 0; x < n; x++) if (qr.isDark(y, x)) d += `M${x} ${y}h1v1h-1z`;
    }
    return { d, size: n };
  } catch {
    return null;
  }
}

/**
 * "AR'da görüntüle": görünen satırlar gerçek boyutta bir model olarak (statik anlık görüntü).
 * iPhone/iPad'de Quick Look (USDZ), WebXR destekli Android'de uygulamanın kendi AR görüntüleyicisi;
 * AR'sız cihazda sahneyi telefonda açan QR kodu. Her durumda GLB / USDZ indirilebilir.
 */
export function ArDialog({ view, onClose }: { view: SceneView; onClose: () => void }) {
  const t = useT();
  const [opts, setOpts] = useState<ArOptions>(DEFAULT_AR);
  // Hazırlanan model ve hangi seçeneklerle kurulduğu: seçenek değişince "hazırlanıyor" türetilir
  const [built, setBuilt] = useState<{ opts: ArOptions; model: Model | null } | null>(null);
  const current = built?.opts === opts ? built : null;
  const model = current?.model ?? null;
  const status = !current ? 'preparing' : model ? 'ready' : 'empty';
  const [error, setError] = useState<string | null>(null);
  const [xr, setXr] = useState(false);
  const quickLook = useMemo(() => quickLookSupported(), []);
  const close = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    close.current?.focus();
    void webXrArSupported().then(setXr);
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  // Model: seçenekler değişince yeniden
  useEffect(() => {
    let cancelled = false;
    let made: Model | null = null;
    void (async () => {
      const names = new Map(
        useObjects.getState().objects.map((o, i) => [o.id, t.export.rowName(i + 1)]),
      );
      const visible = collectParts(view, names);
      if (visible.length === 0) {
        if (!cancelled) setBuilt({ opts, model: null });
        return;
      }
      const parts = arParts(visible, view.worldBounds(), opts);
      const [glb, usdz, preview] = await Promise.all([
        writeGlb(parts),
        writeUsdz(parts),
        renderPng(view, 1, false),
      ]);
      made = {
        parts,
        glbUrl: URL.createObjectURL(new Blob([glb], { type: 'model/gltf-binary' })),
        usdzUrl: URL.createObjectURL(
          new Blob([usdz as Uint8Array<ArrayBuffer>], { type: 'model/vnd.usdz+zip' }),
        ),
        previewUrl: URL.createObjectURL(preview.blob),
      };
      if (cancelled) return;
      setBuilt({ opts, model: made });
    })();
    return () => {
      cancelled = true;
      if (made) [made.glbUrl, made.usdzUrl, made.previewUrl].forEach((u) => URL.revokeObjectURL(u));
    };
  }, [view, opts, t]);

  const qr = useMemo(() => (quickLook || xr ? null : qrPath(arLink(view))), [quickLook, xr, view]);

  const startXr = async () => {
    if (!model) return;
    setError(null);
    try {
      await startArSession(
        exportScene(model.parts),
        { hint: t.ar.hint, placed: t.ar.placed, exit: t.ar.exit },
        () => {},
      );
    } catch (e) {
      setError(t.ar.failed(e instanceof Error ? e.message : String(e)));
    }
  };

  return (
    <div
      className="palette-backdrop"
      onPointerDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <div
        className="palette shortcuts ar-dialog"
        role="dialog"
        aria-modal="true"
        aria-label={t.ar.title}
      >
        <div className="shortcuts-head">
          <h2>{t.ar.title}</h2>
          <button
            ref={close}
            type="button"
            className="present-icon"
            aria-label={t.ar.close}
            onClick={onClose}
          >
            ✕
          </button>
        </div>
        <p className="record-hint">{t.ar.intro}</p>
        <Segmented
          label={t.ar.size}
          value={String(opts.sizeM)}
          options={AR_SIZES.map((s) => [String(s), s < 1 ? t.ar.table : t.ar.room] as const)}
          onChange={(v) => setOpts((o) => ({ ...o, sizeM: Number(v) }))}
        />
        <label className="bounds-check">
          <input
            type="checkbox"
            checked={opts.axes}
            onChange={(e) => setOpts((o) => ({ ...o, axes: e.target.checked }))}
          />
          {t.ar.axes}
        </label>

        {status === 'preparing' && <p className="record-hint">{t.ar.preparing}</p>}
        {status === 'empty' && <p className="record-error">{t.ar.empty}</p>}
        {status === 'ready' && model && (
          <div className="ar-actions">
            {quickLook && (
              <>
                {/* Quick Look: bağlantının ilk çocuğu bir görsel olmalı */}
                <a className="ar-quicklook" rel="ar" href={model.usdzUrl}>
                  <img src={model.previewUrl} alt={t.ar.quickLook} />
                  <span>{t.ar.quickLook}</span>
                </a>
                <p className="record-hint">{t.ar.iosColors}</p>
              </>
            )}
            {xr && (
              <button type="button" className="record-start" onClick={() => void startXr()}>
                {t.ar.start}
              </button>
            )}
            {!quickLook && !xr && (
              <>
                <p className="record-hint">{t.ar.noAr}</p>
                {qr ? (
                  <svg
                    className="ar-qr"
                    viewBox={`-2 -2 ${qr.size + 4} ${qr.size + 4}`}
                    role="img"
                    aria-label={arLink(view)}
                  >
                    <rect x="-2" y="-2" width={qr.size + 4} height={qr.size + 4} fill="#fff" />
                    <path d={qr.d} fill="#000" />
                  </svg>
                ) : (
                  <p className="record-error">{t.ar.qrTooLong}</p>
                )}
              </>
            )}
            <div className="record-actions">
              <a className="record-link" href={model.glbUrl} download="grafik-3d-ar.glb">
                GLB
              </a>
              <a className="record-link" href={model.usdzUrl} download="grafik-3d-ar.usdz">
                USDZ
              </a>
            </div>
          </div>
        )}
        {error && (
          <p className="record-error" role="alert">
            {error}
          </p>
        )}
      </div>
    </div>
  );
}
