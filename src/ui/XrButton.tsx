import { useEffect, useState } from 'react';
import { useT } from '../i18n/index.ts';
import type { SceneView } from '../scene/SceneView.ts';
import { webXrVrSupported } from '../scene/xrRig.ts';
import { togglePlayback } from '../state/playback.ts';

/**
 * "VR'de aç": yalnızca sürükleyici VR destekleyen tarayıcıda (Quest, Vision Pro, PC VR)
 * görünür. Telefonda AR için dışa aktar panelindeki "AR'da görüntüle" kullanılır.
 */
export function XrButton({ view }: { view: SceneView }) {
  const t = useT();
  const [supported, setSupported] = useState(false);
  const [active, setActive] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    const check = () => void webXrVrSupported().then((ok) => alive && setSupported(ok));
    check();
    // Gözlük sonradan bağlanabilir (PC VR)
    navigator.xr?.addEventListener('devicechange', check);
    return () => {
      alive = false;
      navigator.xr?.removeEventListener('devicechange', check);
    };
  }, []);

  if (!supported) return null;

  const toggle = async () => {
    setError(null);
    if (active) {
      view.exitXr();
      return;
    }
    try {
      setActive(true);
      await view.enterXr(() => setActive(false), { onPrimary: togglePlayback });
    } catch (e) {
      setActive(false);
      setError(t.views.vrFailed(e instanceof Error ? e.message : String(e)));
    }
  };

  return (
    <>
      <button
        type="button"
        className="view-button xr-toggle"
        aria-pressed={active}
        aria-label={active ? t.views.vrExit : t.views.vr}
        title={active ? t.views.vrExit : t.views.vr}
        onClick={() => void toggle()}
      >
        VR
      </button>
      {error && (
        <span className="xr-error" role="alert">
          {error}
        </span>
      )}
    </>
  );
}
